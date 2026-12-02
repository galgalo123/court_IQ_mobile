package com.courtiq.backend.user;

import com.courtiq.backend.auth.CurrentUser;
import com.courtiq.backend.auth.Sessions;
import com.courtiq.backend.team.TeamMember;
import com.courtiq.backend.team.TeamMemberRepository;
import com.courtiq.backend.team.TeamRepository;
import com.courtiq.backend.team.TeamView;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TeamMemberRepository memberships;
    private final Sessions sessions;
    private final TeamRepository teams;

    public AuthController(UserRepository users, PasswordEncoder passwordEncoder, TeamMemberRepository memberships,
                          Sessions sessions, TeamRepository teams) {
        this.teams = teams;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.memberships = memberships;
        this.sessions = sessions;
    }

    // identifier is either an email address or a phone number.
    public record SignInRequest(String identifier, String password) {}

    // token is only filled in by sign-in; /me leaves it null because the app already has one.
    public record SignInResponse(Long id, String name, String email, Role role, boolean approved,
                                 Long teamId, boolean manager, String gender, Position position,
                                 Integer heightInches, String height, TeamView team, String token) {}

    @PostMapping("/sign-in")
    public ResponseEntity<?> signIn(@RequestBody SignInRequest request) {
        if (isBlank(request.identifier()) || isBlank(request.password())) {
            return ResponseEntity.badRequest().body("email or phone number and password are required");
        }

        String identifier = request.identifier().trim();
        User user = identifier.contains("@")
                ? users.findByEmail(identifier.toLowerCase()).orElse(null)
                : users.findByPhone(PhoneNumbers.normalize(identifier)).orElse(null);

        if (user == null || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("wrong email or phone number, or password");
        }

        TeamMember membership = memberships.findByUserId(user.getId()).stream().findFirst().orElse(null);
        if (membership == null) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("this account is not linked to a team yet");
        }
        return ResponseEntity.ok(view(user, membership, sessions.issue(user.getId())));
    }

    // Who the app's saved token belongs to. The app calls this when it opens, so a change made since
    // the last visit (the manager approving a coach, or removing someone) takes effect straight away.
    @GetMapping("/me")
    public ResponseEntity<?> me() {
        User user = users.findById(CurrentUser.id()).orElse(null);
        TeamMember membership = user == null ? null : memberships.findByUserId(user.getId()).stream().findFirst().orElse(null);
        if (membership == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("you are no longer on a team. Please sign in again");
        }
        return ResponseEntity.ok(view(user, membership, null));
    }

    // Ends this device's session. Other devices stay signed in.
    @PostMapping("/sign-out")
    public ResponseEntity<Void> signOut(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header != null && header.length() > 7) sessions.revoke(header.substring(7).trim());
        return ResponseEntity.noContent().build();
    }

    private SignInResponse view(User user, TeamMember membership, String token) {
        Integer inches = user.getHeightInches();
        String height = inches == null ? null : (inches / 12) + "'" + (inches % 12);
        return new SignInResponse(
                user.getId(), user.getName(), user.getEmail(), user.getRole(), user.isApproved(),
                membership.getTeamId(), membership.isManager(),
                user.getGender(), user.getPosition(), inches, height,
                teams.findById(membership.getTeamId()).map(TeamView::of).orElse(null), token);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
