package com.courtiq.backend.team;

import com.courtiq.backend.league.Leagues;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

// Teams are created during manager onboarding (OnboardingController). This controller reads and edits them.
@RestController
@RequestMapping("/api/teams")
public class TeamController {

    private final TeamRepository teams;
    private final TeamAccess access;

    public TeamController(TeamRepository teams, TeamAccess access) {
        this.teams = teams;
        this.access = access;
    }

    public record UpdateTeamRequest(Long userId, String name, List<String> leagueIds,
                                    String country, String city, String homeVenue) {}

    @GetMapping("/{id}")
    public ResponseEntity<?> get(@PathVariable Long id) {
        if (!access.callerIsMember(id)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("you are not on this team");
        return teams.findById(id)
                .map(team -> ResponseEntity.ok(TeamView.of(team)))
                .orElse(ResponseEntity.notFound().build());
    }

    // The manager edits the team, for example to add a second league after a promotion.
    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<?> update(@PathVariable Long id, @RequestBody UpdateTeamRequest r) {
        Team team = teams.findById(id).orElse(null);
        if (team == null) return ResponseEntity.notFound().build();
        if (!access.isManager(r.userId(), id)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("only the team manager can edit the team");
        }

        if (r.name() != null) {
            if (r.name().isBlank()) return ResponseEntity.badRequest().body("team name is required");
            team.setName(r.name().trim());
        }
        if (r.leagueIds() != null) {
            Set<String> leagues = new LinkedHashSet<>(r.leagueIds());
            String problem = Leagues.problem(leagues, team.getGender());
            if (problem != null) return ResponseEntity.badRequest().body(problem);
            team.setLeagueIds(leagues);
        }
        if (r.country() != null) team.setCountry(blankToNull(r.country()));
        if (r.city() != null) team.setCity(blankToNull(r.city()));
        if (r.homeVenue() != null) team.setHomeVenue(blankToNull(r.homeVenue()));

        return ResponseEntity.ok(TeamView.of(teams.save(team)));
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
