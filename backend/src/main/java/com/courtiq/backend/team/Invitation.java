package com.courtiq.backend.team;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

// A team code. Anyone with the code can join the team until the manager replaces it with a new one.
@Entity
@Table(name = "invitations")
public class Invitation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 12)
    private String code;

    @Column(name = "team_id", nullable = false)
    private Long teamId;

    @Column(name = "created_at")
    private Instant createdAt;

    // When the manager replaced this code. A revoked code can't be used to join.
    @Column(name = "revoked_at")
    private Instant revokedAt;

    public Invitation() {
    }

    public Invitation(String code, Long teamId) {
        this.code = code;
        this.teamId = teamId;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }

    public String getCode() { return code; }

    public Long getTeamId() { return teamId; }

    public Instant getCreatedAt() { return createdAt; }

    public boolean isActive() { return revokedAt == null; }

    public void revoke() { this.revokedAt = Instant.now(); }
}
