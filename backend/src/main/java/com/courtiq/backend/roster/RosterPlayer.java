package com.courtiq.backend.roster;

import com.courtiq.backend.user.Position;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

// A player on a team's roster. The manager can add players before they have an account, so stats can be
// recorded for everyone. When a player joins with the same phone number, their account is linked here.
@Entity
@Table(name = "roster_players")
public class RosterPlayer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "team_id", nullable = false)
    private Long teamId;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private Position position;

    // The number the player usually wears. Each game's line-up can override it.
    @Column(name = "default_jersey")
    private Integer defaultJersey;

    // Kenyan mobile number in the form 254712345678, used to link the player's account when they join.
    @Column(length = 20)
    private String phone;

    // The player's account, once they have one.
    @Column(name = "user_id")
    private Long userId;

    // False once the manager removes the player. Kept so past game stats still have a name.
    @Column(nullable = false)
    private boolean active = true;

    public RosterPlayer() {
    }

    public RosterPlayer(Long teamId, String name, Position position, Integer defaultJersey, String phone, Long userId) {
        this.teamId = teamId;
        this.name = name;
        this.position = position;
        this.defaultJersey = defaultJersey;
        this.phone = phone;
        this.userId = userId;
    }

    public Long getId() { return id; }

    public Long getTeamId() { return teamId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public Position getPosition() { return position; }
    public void setPosition(Position position) { this.position = position; }

    public Integer getDefaultJersey() { return defaultJersey; }
    public void setDefaultJersey(Integer defaultJersey) { this.defaultJersey = defaultJersey; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
