package com.courtiq.backend.team;

import java.util.List;

// The team as the app sees it.
public record TeamView(Long id, String name, String gender, List<String> leagueIds,
                       String country, String city, String homeVenue) {

    public static TeamView of(Team team) {
        return new TeamView(team.getId(), team.getName(), team.getGender(), List.copyOf(team.getLeagueIds()),
                team.getCountry(), team.getCity(), team.getHomeVenue());
    }
}
