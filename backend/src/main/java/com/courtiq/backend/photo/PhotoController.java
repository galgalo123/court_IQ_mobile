package com.courtiq.backend.photo;

import com.courtiq.backend.roster.RosterPlayer;
import com.courtiq.backend.roster.RosterPlayerRepository;
import com.courtiq.backend.team.TeamAccess;
import com.courtiq.backend.team.TeamMember;
import com.courtiq.backend.team.TeamMemberRepository;
import java.time.Duration;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// Profile photos and team logos. Everyone sets their own photo; the manager sets the team logo and photos
// for roster players who haven't joined the app yet (a player who has joined can also set their roster photo).
@RestController
public class PhotoController {

    private static final Set<String> TYPES = Set.of("image/jpeg", "image/png", "image/webp");
    private static final int MAX_BYTES = 3 * 1024 * 1024;

    private final PhotoRepository photos;
    private final TeamMemberRepository memberships;
    private final RosterPlayerRepository roster;
    private final TeamAccess access;

    public PhotoController(PhotoRepository photos, TeamMemberRepository memberships, RosterPlayerRepository roster,
                           TeamAccess access) {
        this.photos = photos;
        this.memberships = memberships;
        this.roster = roster;
        this.access = access;
    }

    public record PhotoUpload(Long userId, String contentType, String base64) {}

    // Where to find a photo: which owner it is stored under and its version, for cache-busting.
    public record Source(String type, Long id, long v) {}

    public record PhotoIndex(Source team, Map<Long, Source> users, Map<Long, Source> roster) {}

    // Every photo on a team in one small response. A roster player without their own photo shows the photo
    // of the account linked to them.
    @GetMapping("/api/teams/{teamId}/photos")
    public ResponseEntity<?> index(@PathVariable Long teamId, @RequestParam Long userId) {
        if (!access.isMember(userId, teamId)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("you are not on this team");
        Source team = null;
        Map<Long, Source> users = new HashMap<>();
        Map<Long, Source> rosterPhotos = new HashMap<>();
        for (PhotoRepository.PhotoStamp s : photos.stampsForTeam(teamId)) {
            Source src = new Source(s.getOwnerType().name(), s.getOwnerId(), s.getUpdatedAt().toEpochMilli());
            switch (s.getOwnerType()) {
                case TEAM -> team = src;
                case USER -> users.put(s.getOwnerId(), src);
                case ROSTER -> rosterPhotos.put(s.getOwnerId(), src);
            }
        }
        for (RosterPlayer p : roster.findByTeamId(teamId)) {
            if (!rosterPhotos.containsKey(p.getId()) && p.getUserId() != null && users.containsKey(p.getUserId())) {
                rosterPhotos.put(p.getId(), users.get(p.getUserId()));
            }
        }
        return ResponseEntity.ok(new PhotoIndex(team, users, rosterPhotos));
    }

    // The image itself. The app adds the version to the address, so the response can be cached for a long time.
    @GetMapping("/api/photos/{type}/{id}")
    public ResponseEntity<byte[]> get(@PathVariable String type, @PathVariable Long id) {
        Photo.Owner owner = owner(type);
        if (owner == null) return ResponseEntity.badRequest().build();
        return photos.findByOwnerTypeAndOwnerId(owner, id)
                .filter(p -> access.callerIsMember(p.getTeamId()))
                .map(p -> ResponseEntity.ok()
                        .contentType(MediaType.parseMediaType(p.getContentType()))
                        .cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePrivate())
                        .body(p.getData()))
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/api/photos/{type}/{id}")
    @Transactional
    public ResponseEntity<?> upload(@PathVariable String type, @PathVariable Long id, @RequestBody PhotoUpload r) {
        Photo.Owner owner = owner(type);
        if (owner == null) return ResponseEntity.badRequest().body("photos are for a user, a roster player or a team");
        Long teamId = teamFor(owner, id);
        if (teamId == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("not found");
        if (!mayChange(owner, id, teamId, r.userId())) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("you can't change this photo");
        if (r.contentType() == null || !TYPES.contains(r.contentType())) return ResponseEntity.badRequest().body("use a JPEG, PNG or WebP image");
        byte[] data;
        try {
            data = Base64.getDecoder().decode(r.base64() == null ? "" : r.base64().replaceAll("\\s", ""));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body("the image could not be read");
        }
        if (data.length == 0) return ResponseEntity.badRequest().body("the image is empty");
        if (data.length > MAX_BYTES) return ResponseEntity.badRequest().body("the image is too large (3 MB at most)");

        Photo photo = photos.findByOwnerTypeAndOwnerId(owner, id).orElseGet(() -> new Photo(owner, id, teamId));
        photo.replace(r.contentType(), data, r.userId());
        Photo saved = photos.save(photo);
        return ResponseEntity.ok(new Source(owner.name(), id, saved.version()));
    }

    @DeleteMapping("/api/photos/{type}/{id}")
    @Transactional
    public ResponseEntity<?> remove(@PathVariable String type, @PathVariable Long id, @RequestParam Long userId) {
        Photo.Owner owner = owner(type);
        if (owner == null) return ResponseEntity.badRequest().body("photos are for a user, a roster player or a team");
        Long teamId = teamFor(owner, id);
        if (teamId == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("not found");
        if (!mayChange(owner, id, teamId, userId)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("you can't change this photo");
        photos.findByOwnerTypeAndOwnerId(owner, id).ifPresent(photos::delete);
        return ResponseEntity.noContent().build();
    }

    private boolean mayChange(Photo.Owner owner, Long id, Long teamId, Long userId) {
        if (userId == null || !access.isMember(userId, teamId)) return false;
        return switch (owner) {
            case USER -> userId.equals(id);
            case TEAM -> access.isManager(userId, teamId);
            case ROSTER -> access.isManager(userId, teamId)
                    || roster.findById(id).map(p -> userId.equals(p.getUserId())).orElse(false);
        };
    }

    private Long teamFor(Photo.Owner owner, Long id) {
        return switch (owner) {
            case TEAM -> id;
            case ROSTER -> roster.findById(id).map(RosterPlayer::getTeamId).orElse(null);
            case USER -> {
                List<TeamMember> teams = memberships.findByUserId(id);
                yield teams.isEmpty() ? null : teams.get(0).getTeamId();
            }
        };
    }

    private static Photo.Owner owner(String type) {
        if (type == null) return null;
        return switch (type.toLowerCase()) {
            case "user" -> Photo.Owner.USER;
            case "roster" -> Photo.Owner.ROSTER;
            case "team" -> Photo.Owner.TEAM;
            default -> null;
        };
    }
}
