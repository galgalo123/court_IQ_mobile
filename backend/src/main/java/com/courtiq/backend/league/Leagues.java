package com.courtiq.backend.league;

import java.util.Map;
import java.util.Set;

// The leagues a team can play in. Keep in step with frontend/src/features/league.ts.
public final class Leagues {

    // League code -> who can play in it: "men", "women" or "both".
    private static final Map<String, String> GENDER = Map.ofEntries(
            Map.entry("kbf-premier-men", "men"),
            Map.entry("kbf-div1-men", "men"),
            Map.entry("kbf-div2-men", "men"),
            Map.entry("kbf-premier-women", "women"),
            Map.entry("kbf-div1-women", "women"),
            Map.entry("kusa", "both"),
            Map.entry("regional", "both"),
            Map.entry("other", "both"));

    private Leagues() {
    }

    public static boolean exists(String leagueId) {
        return leagueId != null && GENDER.containsKey(leagueId);
    }

    // Returns what's wrong with a team's league choice, or null if it's fine.
    public static String problem(Set<String> leagueIds, String teamGender) {
        if (leagueIds == null || leagueIds.isEmpty()) return "choose at least one league";
        for (String id : leagueIds) {
            String gender = GENDER.get(id);
            if (gender == null) return "unknown league: " + id;
            if (!gender.equals("both") && !gender.equals(teamGender)) {
                return "that league is only for " + gender + " teams";
            }
        }
        return null;
    }
}
