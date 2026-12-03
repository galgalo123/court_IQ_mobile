package com.courtiq.backend.auth;

import com.courtiq.backend.team.TeamAccess;
import com.courtiq.backend.team.TeamMemberRepository;
import com.courtiq.backend.user.PhoneNumbers;
import com.courtiq.backend.user.User;
import com.courtiq.backend.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

// Changing and resetting passwords. There is no email or SMS service, so a forgotten password is reset
// with a 6-digit code that the manager makes in the app and gives to the person. The manager's own code
// comes from the head coach. Codes last 30 minutes, work once, and stop working after 5 wrong tries.
@RestController
public class PasswordController {

    static final Duration CODE_LIFETIME = Duration.ofMinutes(30);
    static final int MIN_LENGTH = 8;

    private final UserRepository users;
    private final TeamMemberRepository memberships;
    private final TeamAccess access;
    private final PasswordResetRepository resets;
    private final PasswordEncoder encoder;
    private final Sessions sessions;
    private final SecureRandom random = new SecureRandom();

    public PasswordController(UserRepository users, TeamMemberRepository memberships, TeamAccess access,
                              PasswordResetRepository resets, PasswordEncoder encoder, Sessions sessions) {
        this.users = users;
        this.memberships = memberships;
        this.access = access;
        this.resets = resets;
        this.encoder = encoder;
        this.sessions = sessions;
    }

    public record ResetCode(Long userId, String name, String code, Instant expiresAt) {}

    public record ResetRequest(String identifier, String code, String newPassword) {}

    public record ChangeRequest(String currentPassword, String newPassword) {}

    // The manager makes a code for someone on the team; the head coach can make one for the manager.
    @PostMapping("/api/teams/{teamId}/members/{userId}/reset-code")
    @Transactional
    public ResponseEntity<?> makeCode(@PathVariable Long teamId, @PathVariable Long userId) {
        Long me = CurrentUser.id();
        if (me == null || me.equals(userId)) {
            return ResponseEntity.badRequest().body("to change your own password, use Change password on your profile");
        }
        if (!memberships.existsByUserIdAndTeamId(userId, teamId)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("that person is not on this team");
        }
        boolean targetIsManager = memberships.existsByUserIdAndTeamIdAndManagerTrue(userId, teamId);
        boolean allowed = targetIsManager ? access.isCoach(me, teamId) : access.isManager(me, teamId);
        if (!allowed) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(targetIsManager ? "only the head coach can reset the manager's password" : "only the team manager can reset passwords");
        }
        User user = users.findById(userId).orElse(null);
        if (user == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("that person is not on this team");

        String code = String.format("%06d", random.nextInt(1_000_000));
        Instant now = Instant.now();
        PasswordReset reset = resets.save(new PasswordReset(userId, Sessions.hash(code), me, now, now.plus(CODE_LIFETIME)));
        return ResponseEntity.status(HttpStatus.CREATED).body(new ResetCode(userId, user.getName(), code, reset.getExpiresAt()));
    }

    // Anyone with a valid code sets a new password. Every device they were signed in on is signed out.
    @PostMapping("/api/auth/reset-password")
    @Transactional
    public ResponseEntity<?> reset(@RequestBody ResetRequest r) {
        if (isBlank(r.identifier()) || isBlank(r.code())) return ResponseEntity.badRequest().body("enter your phone number or email and the reset code");
        String problem = passwordProblem(r.newPassword());
        if (problem != null) return ResponseEntity.badRequest().body(problem);

        String id = r.identifier().trim();
        User user = id.contains("@")
                ? users.findByEmail(id.toLowerCase()).orElse(null)
                : users.findByPhone(PhoneNumbers.normalize(id)).orElse(null);
        String wrong = "that code is wrong or has expired. Ask your manager for a new one";
        if (user == null) return ResponseEntity.badRequest().body(wrong);

        Instant now = Instant.now();
        PasswordReset reset = resets.findFirstByUserIdOrderByCreatedAtDescIdDesc(user.getId()).orElse(null);
        if (reset == null || !reset.isUsable(now)) return ResponseEntity.badRequest().body(wrong);
        if (!reset.getCodeHash().equals(Sessions.hash(r.code().trim()))) {
            reset.failedAttempt();
            resets.save(reset);
            return ResponseEntity.badRequest().body(wrong);
        }

        reset.markUsed(now);
        resets.save(reset);
        user.setPasswordHash(encoder.encode(r.newPassword()));
        users.save(user);
        sessions.revokeAll(user.getId());
        return ResponseEntity.noContent().build();
    }

    // A signed-in person changes their password. Their other devices are signed out; this one stays in.
    @PostMapping("/api/auth/change-password")
    @Transactional
    public ResponseEntity<?> change(@RequestBody ChangeRequest r, HttpServletRequest request) {
        User user = users.findById(CurrentUser.id()).orElse(null);
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("please sign in again");
        if (isBlank(r.currentPassword()) || !encoder.matches(r.currentPassword(), user.getPasswordHash())) {
            return ResponseEntity.badRequest().body("your current password is wrong");
        }
        String problem = passwordProblem(r.newPassword());
        if (problem != null) return ResponseEntity.badRequest().body(problem);
        user.setPasswordHash(encoder.encode(r.newPassword()));
        users.save(user);
        sessions.revokeOthers(user.getId(), TokenFilter.token(request));
        return ResponseEntity.noContent().build();
    }

    static String passwordProblem(String password) {
        if (password == null || password.length() < MIN_LENGTH) return "the new password must be at least " + MIN_LENGTH + " characters";
        if (password.length() > 100) return "the new password is too long";
        return null;
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
