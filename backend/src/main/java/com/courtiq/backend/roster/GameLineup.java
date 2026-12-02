package com.courtiq.backend.roster;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

// One player dressed for one game: the jersey they wear in that game and whether they start.
@Entity
@Table(name = "game_lineups",
        uniqueConstraints = @UniqueConstraint(columnNames = {"fixture_id", "roster_player_id"}))
public class GameLineup {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "fixture_id", nullable = false)
    private Long fixtureId;

    @Column(name = "roster_player_id", nullable = false)
    private Long rosterPlayerId;

    @Column(nullable = false)
    private int jersey;

    @Column(nullable = false)
    private boolean starter;

    public GameLineup() {
    }

    public GameLineup(Long fixtureId, Long rosterPlayerId, int jersey, boolean starter) {
        this.fixtureId = fixtureId;
        this.rosterPlayerId = rosterPlayerId;
        this.jersey = jersey;
        this.starter = starter;
    }

    public Long getId() { return id; }

    public Long getFixtureId() { return fixtureId; }

    public Long getRosterPlayerId() { return rosterPlayerId; }

    public int getJersey() { return jersey; }

    public boolean isStarter() { return starter; }
}
