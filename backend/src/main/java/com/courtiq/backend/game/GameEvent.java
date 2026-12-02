package com.courtiq.backend.game;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.Instant;

// One thing that happened in a live game, recorded on the manager's phone. Events are never edited:
// an undo is a VOID event and an assist is an ASSIST event pointing at the basket, so the log is a full
// record of what was entered and corrected. clientId is made on the phone, so a retried upload of the
// same event is recognised and stored only once.
@Entity
@Table(name = "game_events", indexes = @Index(name = "idx_game_events_fixture", columnList = "fixture_id, seq"))
public class GameEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "client_id", nullable = false, unique = true, length = 40)
    private String clientId;

    @Column(name = "fixture_id", nullable = false)
    private Long fixtureId;

    // Order of the event on the recording phone.
    @Column(nullable = false)
    private int seq;

    @Column(nullable = false, length = 16)
    private String type;

    // "US" or "OPP".
    @Column(nullable = false, length = 3)
    private String team;

    // Roster player the event is about: the shooter, the rebounder, the player coming on in a SUB.
    @Column(name = "player_id")
    private Long playerId;

    // The player going off in a SUB.
    @Column(name = "other_player_id")
    private Long otherPlayerId;

    // The event this one refers to: the basket for an ASSIST, the event being undone for a VOID.
    @Column(name = "ref_client_id", length = 40)
    private String refClientId;

    @Column(nullable = false)
    private int period;

    // Game clock remaining in the period when the event happened.
    @Column(name = "clock_seconds", nullable = false)
    private int clockSeconds;

    // When it was tapped on the phone, and when the server received it.
    @Column(name = "recorded_at")
    private Instant recordedAt;

    @Column(name = "received_at", nullable = false)
    private Instant receivedAt;

    @Column(name = "recorded_by", nullable = false)
    private Long recordedBy;

    public GameEvent() {
    }

    public GameEvent(String clientId, Long fixtureId, int seq, String type, String team, Long playerId,
                     Long otherPlayerId, String refClientId, int period, int clockSeconds, Instant recordedAt,
                     Long recordedBy) {
        this.clientId = clientId;
        this.fixtureId = fixtureId;
        this.seq = seq;
        this.type = type;
        this.team = team;
        this.playerId = playerId;
        this.otherPlayerId = otherPlayerId;
        this.refClientId = refClientId;
        this.period = period;
        this.clockSeconds = clockSeconds;
        this.recordedAt = recordedAt;
        this.receivedAt = Instant.now();
        this.recordedBy = recordedBy;
    }

    public Long getId() { return id; }
    public String getClientId() { return clientId; }
    public Long getFixtureId() { return fixtureId; }
    public int getSeq() { return seq; }
    public String getType() { return type; }
    public String getTeam() { return team; }
    public Long getPlayerId() { return playerId; }
    public Long getOtherPlayerId() { return otherPlayerId; }
    public String getRefClientId() { return refClientId; }
    public int getPeriod() { return period; }
    public int getClockSeconds() { return clockSeconds; }
    public Instant getRecordedAt() { return recordedAt; }
    public Instant getReceivedAt() { return receivedAt; }
    public Long getRecordedBy() { return recordedBy; }
}
