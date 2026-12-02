package com.courtiq.backend.team;

import com.courtiq.backend.auth.CurrentUser;
import com.courtiq.backend.auth.Sessions;
import com.courtiq.backend.roster.RosterPlayerRepository;
import com.courtiq.backend.user.Position;
import com.courtiq.backend.user.Role;
import com.courtiq.backend.user.User;
import com.courtiq.backend.user.UserRepository;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/teams/{teamId}/members")
public class TeamMembersController {

    private final TeamMemberRepository memberships;
    private final UserRepository users;
    private final RosterPlayerRepository roster;
    private final TeamAccess access;
    private final Sessions sessions;

    public TeamMembersController(TeamMemberRepository memberships, UserRepository users, RosterPlayerRepository roster,
                                 TeamAccess access, Sessions sessions) {
        this.memberships = memberships;
        this.users = users;
        this.roster = roster;
        this.access = access;
        this.sessions = sessions;
    }

    public record MemberResponse(Long userId, String name, Role role, boolean manager, boolean approved, String gender,
                                 Position position, Integer heightInches, String height) {}

    // Everyone on the team. The manager is listed first, then members by name. Coaches and doctors
    // waiting for approval are included with approved=false so the manager can act on them.
    @GetMapping
    public ResponseEntity<?> list(@PathVariable Long teamId) {
        if (!access.callerIsMember(teamId)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("you are not on this team");
        List<MemberResponse> members = memberships.findByTeamId(teamId).stream()
                .map(row -> users.findById(row.getUserId())
                        .map(user -> toResponse(user, row.isManager()))
                        .orElse(null))
                .filter(Objects::nonNull)
                .sorted(Comparator.comparing(MemberResponse::manager, Comparator.reverseOrder())
                        .thenComparing(MemberResponse::name))
                .toList();
        return ResponseEntity.ok(members);
    }

    // The manager lets a coach or team doctor in.
    @PostMapping("/{userId}/approve")
    @Transactional
    public ResponseEntity<?> approve(@PathVariable Long teamId, @PathVariable Long userId) {
        if (!access.isManager(CurrentUser.id(), teamId)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("only the team manager can approve staff");
        if (!memberships.existsByUserIdAndTeamId(userId, teamId)) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("that person is not on this team");
        User user = users.findById(userId).orElse(null);
        if (user == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("that person is not on this team");
        user.setApproved(true);
        return ResponseEntity.ok(toResponse(users.save(user), false));
    }

    // The manager removes someone from the team, or turns down a coach or doctor who asked to join.
    // They're signed out everywhere; a player's roster entry and stats stay, unlinked from the account.
    @DeleteMapping("/{userId}")
    @Transactional
    public ResponseEntity<?> remove(@PathVariable Long teamId, @PathVariable Long userId) {
        if (!access.isManager(CurrentUser.id(), teamId)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("only the team manager can remove people");
        if (CurrentUser.is(userId)) return ResponseEntity.badRequest().body("you can't remove yourself as manager");
        TeamMember row = memberships.findByTeamId(teamId).stream()
                .filter(m -> m.getUserId().equals(userId)).findFirst().orElse(null);
        if (row == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("that person is not on this team");
        memberships.delete(row);
        roster.findByTeamId(teamId).stream()
                .filter(p -> userId.equals(p.getUserId()))
                .forEach(p -> { p.setUserId(null); roster.save(p); });
        sessions.revokeAll(userId);
        return ResponseEntity.noContent().build();
    }

    private static MemberResponse toResponse(User user, boolean manager) {
        Integer inches = user.getHeightInches();
        String height = inches == null ? null : (inches / 12) + "'" + (inches % 12);
        return new MemberResponse(user.getId(), user.getName(), user.getRole(), manager, user.isApproved(),
                user.getGender(), user.getPosition(), inches, height);
    }
}
