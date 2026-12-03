package com.courtiq.backend.roster;

import com.courtiq.backend.team.TeamAccess;
import com.courtiq.backend.user.PhoneNumbers;
import com.courtiq.backend.user.Position;
import java.util.Comparator;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// The team's playing roster. Everyone on the team can see it; only the manager can change it.
@RestController
public class RosterController {

    private final RosterPlayerRepository roster;
    private final RosterService service;
    private final TeamAccess access;

    public RosterController(RosterPlayerRepository roster, RosterService service, TeamAccess access) {
        this.roster = roster;
        this.service = service;
        this.access = access;
    }

    // phone is optional. It links the player's account automatically when they join with the same number.
    public record RosterRequest(Long userId, String name, String position, Integer jersey, String phone) {}

    public record RosterResponse(Long id, Long teamId, String name, String position, Integer jersey,
                                 boolean hasAccount, boolean hasPhone, Long userId) {}

    @GetMapping("/api/teams/{teamId}/roster")
    @Transactional
    public ResponseEntity<?> list(@PathVariable Long teamId, @RequestParam Long userId) {
        if (!access.isMember(userId, teamId)) return forbidden("you are not on this team");
        service.syncMembers(teamId);
        List<RosterResponse> list = roster.findByTeamIdAndActiveTrue(teamId).stream()
                .sorted(Comparator.comparing((RosterPlayer r) -> r.getDefaultJersey() == null ? 1000 : r.getDefaultJersey())
                        .thenComparing(RosterPlayer::getName))
                .map(RosterController::toResponse)
                .toList();
        return ResponseEntity.ok(list);
    }

    @PostMapping("/api/teams/{teamId}/roster")
    @Transactional
    public ResponseEntity<?> add(@PathVariable Long teamId, @RequestBody RosterRequest r) {
        if (!access.isManager(r.userId(), teamId)) return forbidden("only the team manager can change the roster");
        String problem = problem(r);
        if (problem != null) return ResponseEntity.badRequest().body(problem);

        RosterPlayer saved = roster.save(new RosterPlayer(teamId, r.name().trim(), parsePosition(r.position()),
                r.jersey(), phoneOrNull(r.phone()), null));
        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(saved));
    }

    @PutMapping("/api/roster/{id}")
    @Transactional
    public ResponseEntity<?> update(@PathVariable Long id, @RequestBody RosterRequest r) {
        RosterPlayer player = roster.findById(id).orElse(null);
        if (player == null || !player.isActive()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("player not found");
        if (!access.isManager(r.userId(), player.getTeamId())) return forbidden("only the team manager can change the roster");
        String problem = problem(r);
        if (problem != null) return ResponseEntity.badRequest().body(problem);

        player.setName(r.name().trim());
        player.setPosition(parsePosition(r.position()));
        player.setDefaultJersey(r.jersey());
        // A blank phone keeps the saved one; phones can't change once the player's account is linked.
        if (player.getUserId() == null && r.phone() != null && !r.phone().isBlank()) player.setPhone(phoneOrNull(r.phone()));
        return ResponseEntity.ok(toResponse(roster.save(player)));
    }

    // Removes the player from the roster. Their past game stats stay.
    @DeleteMapping("/api/roster/{id}")
    @Transactional
    public ResponseEntity<?> remove(@PathVariable Long id, @RequestParam Long userId) {
        RosterPlayer player = roster.findById(id).orElse(null);
        if (player == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("player not found");
        if (!access.isManager(userId, player.getTeamId())) return forbidden("only the team manager can change the roster");
        player.setActive(false);
        roster.save(player);
        return ResponseEntity.noContent().build();
    }

    private static String problem(RosterRequest r) {
        if (r.name() == null || r.name().isBlank()) return "enter the player's name";
        if (r.jersey() != null && (r.jersey() < 0 || r.jersey() > 99)) return "jersey numbers go from 0 to 99";
        if (r.position() != null && !r.position().isBlank() && parsePosition(r.position()) == null) return "choose a valid position";
        if (r.phone() != null && !r.phone().isBlank() && !PhoneNumbers.isValid(PhoneNumbers.normalize(r.phone()))) {
            return "enter a valid phone number, for example 0712 345 678 or +44 7911 123456";
        }
        return null;
    }

    private static Position parsePosition(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return Position.valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static String phoneOrNull(String raw) {
        return raw == null || raw.isBlank() ? null : PhoneNumbers.normalize(raw);
    }

    static RosterResponse toResponse(RosterPlayer p) {
        return new RosterResponse(p.getId(), p.getTeamId(), p.getName(),
                p.getPosition() == null ? null : p.getPosition().name(), p.getDefaultJersey(),
                p.getUserId() != null, p.getPhone() != null, p.getUserId());
    }

    private static ResponseEntity<String> forbidden(String message) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(message);
    }
}
