package com.courtiq.backend.roster;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.Instant;

// A private staff note about a player, for example what to work on in practice. Only the manager and
// the head coach can read or write these; players never see them.
@Entity
@Table(name = "player_notes", indexes = @Index(name = "idx_player_notes_player", columnList = "roster_player_id"))
public class PlayerNote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "team_id", nullable = false)
    private Long teamId;

    @Column(name = "roster_player_id", nullable = false)
    private Long rosterPlayerId;

    @Column(name = "author_id", nullable = false)
    private Long authorId;

    @Column(nullable = false, length = 1000)
    private String body;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected PlayerNote() {}

    public PlayerNote(Long teamId, Long rosterPlayerId, Long authorId, String body, Instant createdAt) {
        this.teamId = teamId;
        this.rosterPlayerId = rosterPlayerId;
        this.authorId = authorId;
        this.body = body;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Long getTeamId() { return teamId; }
    public Long getRosterPlayerId() { return rosterPlayerId; }
    public Long getAuthorId() { return authorId; }
    public String getBody() { return body; }
    public Instant getCreatedAt() { return createdAt; }
}
