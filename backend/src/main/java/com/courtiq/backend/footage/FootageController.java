package com.courtiq.backend.footage;

import com.courtiq.backend.fixture.Fixture;
import com.courtiq.backend.fixture.FixtureRepository;
import com.courtiq.backend.team.TeamAccess;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.Map;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

// Game film for film study. The manager (who records the stats) and the head coach can attach a link or
// upload the video; everyone on the team can watch it.
@RestController
public class FootageController {

    private static final Map<String, String> VIDEO_TYPES = Map.of(
            "video/mp4", ".mp4", "video/quicktime", ".mov", "video/x-m4v", ".m4v", "video/webm", ".webm");
    private static final int MAX_PER_GAME = 20;

    private final FootageRepository footage;
    private final FixtureRepository fixtures;
    private final FootageStore store;
    private final TeamAccess access;

    public FootageController(FootageRepository footage, FixtureRepository fixtures, FootageStore store, TeamAccess access) {
        this.footage = footage;
        this.fixtures = fixtures;
        this.store = store;
        this.access = access;
    }

    public record LinkRequest(Long userId, String title, String url) {}

    // `videoPath` is where to stream an uploaded video from; links open their own address.
    public record FootageView(Long id, Long fixtureId, String kind, String title, String url, String videoPath,
                              Long sizeBytes, Long addedBy, Instant addedAt) {}

    @GetMapping("/api/fixtures/{id}/footage")
    public ResponseEntity<?> list(@PathVariable Long id, @RequestParam Long userId) {
        Fixture fixture = fixtures.findById(id).orElse(null);
        if (fixture == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("game not found");
        if (!access.isMember(userId, fixture.getTeamId())) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("you are not on this team");
        return ResponseEntity.ok(footage.findByFixtureIdOrderByAddedAtAsc(id).stream().map(FootageController::view).toList());
    }

    @PostMapping("/api/fixtures/{id}/footage/link")
    @Transactional
    public ResponseEntity<?> addLink(@PathVariable Long id, @RequestBody LinkRequest r) {
        Fixture fixture = fixtures.findById(id).orElse(null);
        if (fixture == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("game not found");
        if (!mayAdd(r.userId(), fixture)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("only the manager or head coach can add game film");
        String problem = titleProblem(r.title());
        if (problem == null) problem = urlProblem(r.url());
        if (problem == null) problem = fullProblem(id);
        if (problem != null) return ResponseEntity.badRequest().body(problem);
        Footage saved = footage.save(Footage.link(id, r.title().trim(), r.url().trim(), r.userId()));
        return ResponseEntity.status(HttpStatus.CREATED).body(view(saved));
    }

    @PostMapping(path = "/api/fixtures/{id}/footage/video", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public ResponseEntity<?> upload(@PathVariable Long id, @RequestParam Long userId, @RequestParam String title,
                                    @RequestPart("file") MultipartFile file) {
        Fixture fixture = fixtures.findById(id).orElse(null);
        if (fixture == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("game not found");
        if (!mayAdd(userId, fixture)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("only the manager or head coach can add game film");
        String problem = titleProblem(title);
        if (problem == null) problem = fullProblem(id);
        if (problem != null) return ResponseEntity.badRequest().body(problem);
        if (file.isEmpty()) return ResponseEntity.badRequest().body("the video is empty");
        String type = file.getContentType() == null ? "" : file.getContentType().toLowerCase();
        String extension = VIDEO_TYPES.get(type);
        if (extension == null) return ResponseEntity.badRequest().body("upload an MP4, MOV, M4V or WebM video");
        String stored;
        try (InputStream in = file.getInputStream()) {
            stored = store.save(in, extension);
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body("the video could not be saved on the server");
        }
        Footage saved = footage.save(Footage.video(id, title.trim(), stored, type, file.getSize(), userId));
        return ResponseEntity.status(HttpStatus.CREATED).body(view(saved));
    }

    // Streams an uploaded video. Spring answers Range requests here, so players can seek without
    // downloading the whole game first.
    @GetMapping("/api/footage/{id}/video")
    public ResponseEntity<Resource> stream(@PathVariable Long id) {
        Footage f = footage.findById(id).orElse(null);
        if (f == null || f.getKind() != Footage.Kind.VIDEO) return ResponseEntity.notFound().build();
        Long teamId = fixtures.findById(f.getFixtureId()).map(Fixture::getTeamId).orElse(null);
        if (!access.callerIsMember(teamId)) return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        Path path = store.path(f.getStoredName());
        if (!Files.exists(path)) return ResponseEntity.notFound().build();
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(f.getContentType())).body(new FileSystemResource(path));
    }

    @DeleteMapping("/api/footage/{id}")
    @Transactional
    public ResponseEntity<?> remove(@PathVariable Long id, @RequestParam Long userId) {
        Footage f = footage.findById(id).orElse(null);
        if (f == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("not found");
        Fixture fixture = fixtures.findById(f.getFixtureId()).orElse(null);
        if (fixture == null || !mayAdd(userId, fixture)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("only the manager or head coach can remove game film");
        footage.delete(f);
        store.delete(f.getStoredName());
        return ResponseEntity.noContent().build();
    }

    private boolean mayAdd(Long userId, Fixture fixture) {
        return access.isManager(userId, fixture.getTeamId()) || access.isCoach(userId, fixture.getTeamId());
    }

    private String fullProblem(Long fixtureId) {
        return footage.findByFixtureIdOrderByAddedAtAsc(fixtureId).size() >= MAX_PER_GAME ? "this game already has " + MAX_PER_GAME + " videos" : null;
    }

    private static String titleProblem(String title) {
        if (title == null || title.isBlank()) return "give the video a title, like Full game or Highlights";
        if (title.trim().length() > 80) return "keep the title under 80 characters";
        return null;
    }

    private static String urlProblem(String url) {
        if (url == null || url.isBlank()) return "paste the link to the video";
        try {
            URI uri = new URI(url.trim());
            String scheme = uri.getScheme();
            if (scheme == null || !(scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https")) || uri.getHost() == null) {
                return "paste a full web link starting with https://";
            }
        } catch (Exception e) {
            return "that doesn't look like a web link";
        }
        return url.length() > 1000 ? "that link is too long" : null;
    }

    static FootageView view(Footage f) {
        return new FootageView(f.getId(), f.getFixtureId(), f.getKind().name(), f.getTitle(), f.getUrl(),
                f.getKind() == Footage.Kind.VIDEO ? "/api/footage/" + f.getId() + "/video" : null,
                f.getSizeBytes(), f.getAddedBy(), f.getAddedAt());
    }
}
