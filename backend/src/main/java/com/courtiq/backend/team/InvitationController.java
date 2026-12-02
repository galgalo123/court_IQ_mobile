package com.courtiq.backend.team;

import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// The team code. One code per team, shared with everyone who should join. It keeps working until
// the manager makes a new one, which switches the old one off (for example after it leaks).
@RestController
@RequestMapping("/api/teams/{teamId}/invitation")
public class InvitationController {

    private final InvitationRepository invitations;
    private final TeamAccess access;

    public InvitationController(InvitationRepository invitations, TeamAccess access) {
        this.invitations = invitations;
        this.access = access;
    }

    public record InvitationResponse(String code, Long teamId, Instant createdAt) {}

    // The current code, so the manager can share it again at any time.
    @GetMapping
    @Transactional
    public ResponseEntity<?> current(@PathVariable Long teamId, @RequestParam Long userId) {
        if (!access.isManager(userId, teamId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("only the team manager can see the team code");
        }
        Invitation invitation = invitations.findByTeamIdAndRevokedAtIsNull(teamId).stream().findFirst()
                .orElseGet(() -> invitations.save(new Invitation(InvitationCodes.create(), teamId)));
        return ResponseEntity.ok(toResponse(invitation));
    }

    // Replaces the code. The old one stops working straight away; people already on the team stay.
    @PostMapping("/reset")
    @Transactional
    public ResponseEntity<?> reset(@PathVariable Long teamId, @RequestParam Long userId) {
        if (!access.isManager(userId, teamId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("only the team manager can change the team code");
        }
        invitations.findByTeamIdAndRevokedAtIsNull(teamId).forEach(Invitation::revoke);
        Invitation invitation = invitations.save(new Invitation(InvitationCodes.create(), teamId));
        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(invitation));
    }

    private static InvitationResponse toResponse(Invitation invitation) {
        return new InvitationResponse(invitation.getCode(), invitation.getTeamId(), invitation.getCreatedAt());
    }
}
