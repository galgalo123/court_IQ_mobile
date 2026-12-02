package com.courtiq.backend.roster;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

// An opponent player in one game. Opponents are known by jersey number (the name is optional), and their
// stats in the event log use the jersey number, so new players can be added during a game while offline.
@Entity
@Table(name = "opponent_lineups",
        uniqueConstraints = @UniqueConstraint(columnNames = {"fixture_id", "jersey"}))
public class OpponentPlayer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "fixture_id", nullable = false)
    private Long fixtureId;

    @Column(nullable = false)
    private int jersey;

    @Column(length = 60)
    private String name;

    @Column(nullable = false)
    private boolean starter;

    public OpponentPlayer() {
    }

    public OpponentPlayer(Long fixtureId, int jersey, String name, boolean starter) {
        this.fixtureId = fixtureId;
        this.jersey = jersey;
        this.name = name;
        this.starter = starter;
    }

    public Long getId() { return id; }

    public Long getFixtureId() { return fixtureId; }

    public int getJersey() { return jersey; }

    public String getName() { return name; }

    public boolean isStarter() { return starter; }
}
