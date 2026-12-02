package com.courtiq.backend.team;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import java.util.LinkedHashSet;
import java.util.Set;

@Entity
@Table(name = "teams")
public class Team {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    // "men" or "women"
    @Column(nullable = false, length = 10)
    private String gender;

    // League codes from the app, for example "kbf-premier-men" and "kusa-men".
    // A team can play in more than one league at the same time.
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "team_leagues", joinColumns = @JoinColumn(name = "team_id"))
    @Column(name = "league_id", nullable = false)
    private Set<String> leagueIds = new LinkedHashSet<>();

    private String country;

    private String city;

    private String homeVenue;

    // JPA needs a constructor with no arguments.
    public Team() {
    }

    public Team(String name, String gender, Set<String> leagueIds, String country, String city, String homeVenue) {
        this.name = name;
        this.gender = gender;
        this.leagueIds = new LinkedHashSet<>(leagueIds);
        this.country = country;
        this.city = city;
        this.homeVenue = homeVenue;
    }

    public Long getId() { return id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getGender() { return gender; }
    public void setGender(String gender) { this.gender = gender; }

    public Set<String> getLeagueIds() { return leagueIds; }
    public void setLeagueIds(Set<String> leagueIds) {
        this.leagueIds.clear();
        this.leagueIds.addAll(leagueIds);
    }

    public String getCountry() { return country; }
    public void setCountry(String country) { this.country = country; }

    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }

    public String getHomeVenue() { return homeVenue; }
    public void setHomeVenue(String homeVenue) { this.homeVenue = homeVenue; }
}
