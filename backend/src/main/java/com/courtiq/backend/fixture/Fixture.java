package com.courtiq.backend.fixture;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

// One game on the team's schedule: upcoming, being played, or finished.
@Entity
@Table(name = "fixtures")
public class Fixture {

    public enum Venue { HOME, AWAY, NEUTRAL }

    public enum Status { SCHEDULED, LIVE, FINAL, POSTPONED, CANCELLED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "team_id", nullable = false)
    private Long teamId;

    // Which of the team's leagues this game counts for.
    @Column(name = "league_id", nullable = false)
    private String leagueId;

    @Column(nullable = false)
    private String opponent;

    // Where the game is played, for example "Nyayo National Stadium Gymnasium".
    private String location;

    @Enumerated(EnumType.STRING)
    @Column(name = "home_away", nullable = false, length = 10)
    private Venue homeAway;

    // Tip-off time.
    @Column(name = "starts_at", nullable = false)
    private Instant startsAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private Status status;

    // Final or running score. Empty until the game starts.
    @Column(name = "team_score")
    private Integer teamScore;

    @Column(name = "opponent_score")
    private Integer opponentScore;

    public Fixture() {
    }

    public Fixture(Long teamId, String leagueId, String opponent, String location, Venue homeAway, Instant startsAt) {
        this.teamId = teamId;
        this.leagueId = leagueId;
        this.opponent = opponent;
        this.location = location;
        this.homeAway = homeAway;
        this.startsAt = startsAt;
        this.status = Status.SCHEDULED;
    }

    public Long getId() { return id; }

    public Long getTeamId() { return teamId; }

    public String getLeagueId() { return leagueId; }
    public void setLeagueId(String leagueId) { this.leagueId = leagueId; }

    public String getOpponent() { return opponent; }
    public void setOpponent(String opponent) { this.opponent = opponent; }

    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }

    public Venue getHomeAway() { return homeAway; }
    public void setHomeAway(Venue homeAway) { this.homeAway = homeAway; }

    public Instant getStartsAt() { return startsAt; }
    public void setStartsAt(Instant startsAt) { this.startsAt = startsAt; }

    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }

    public Integer getTeamScore() { return teamScore; }

    public Integer getOpponentScore() { return opponentScore; }

    public void setScore(Integer teamScore, Integer opponentScore) {
        this.teamScore = teamScore;
        this.opponentScore = opponentScore;
    }
}
