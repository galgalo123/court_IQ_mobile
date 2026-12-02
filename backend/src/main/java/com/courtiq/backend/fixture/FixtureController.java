package com.courtiq.backend.fixture;

import com.courtiq.backend.footage.Footage;
import com.courtiq.backend.footage.FootageRepository;
import com.courtiq.backend.footage.FootageStore;
import com.courtiq.backend.game.GameEventRepository;
import com.courtiq.backend.roster.GameLineupRepository;
import com.courtiq.backend.roster.OpponentPlayerRepository;
import com.courtiq.backend.team.Team;
import com.courtiq.backend.team.TeamAccess;
import com.courtiq.backend.team.TeamRepository;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// The team's schedule. Everyone on the team can read it; only the manager can change it.
@RestController
public class FixtureController {

    private static final int MAX_SCORE = 300;

    private final FixtureRepository fixtures;
    private final TeamRepository teams;
    private final TeamAccess access;
    private final GameEventRepository events;
    private final GameLineupRepository lineups;
    private final OpponentPlayerRepository opponents;
    private final FootageRepository footage;
    private final FootageStore footageStore;

    public FixtureController(FixtureRepository fixtures, TeamRepository teams, TeamAccess access,
                             GameEventRepository events, GameLineupRepository lineups,
                             OpponentPlayerRepository opponents, FootageRepository footage, FootageStore footageStore) {
        this.fixtures = fixtures;
        this.teams = teams;
        this.access = access;
        this.events = events;
        this.lineups = lineups;
        this.opponents = opponents;
        this.footage = footage;
        this.footageStore = footageStore;
    }

    // startsAt is an ISO-8601 instant, for example "2026-12-12T15:30:00Z".
    public record FixtureRequest(Long userId, String leagueId, String opponent, String location,
                                 String homeAway, Instant startsAt) {}

    // Records a result for a game that wasn't tracked live, or changes its status.
    public record ResultRequest(Long userId, String status, Integer teamScore, Integer opponentScore) {}

    public record FixtureResponse(Long id, Long teamId, String leagueId, String opponent, String location,
                                  String homeAway, Instant startsAt, String status,
                                  Integer teamScore, Integer opponentScore) {}

    @GetMapping("/api/teams/{teamId}/fixtures")
    public ResponseEntity<?> list(@PathVariable Long teamId, @RequestParam Long userId) {
        if (!access.isMember(userId, teamId)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("you are not on this team");
        }
        List<FixtureResponse> list = fixtures.findByTeamIdOrderByStartsAtAsc(teamId).stream()
                .map(FixtureController::toResponse)
                .toList();
        return ResponseEntity.ok(list);
    }

    @PostMapping("/api/teams/{teamId}/fixtures")
    @Transactional
    public ResponseEntity<?> create(@PathVariable Long teamId, @RequestBody FixtureRequest r) {
        Team team = teams.findById(teamId).orElse(null);
        if (team == null) return notFound("team not found");
        if (!access.isManager(r.userId(), teamId)) return forbidden();

        String problem = fixtureProblem(r, team);
        if (problem != null) return ResponseEntity.badRequest().body(problem);

        Fixture saved = fixtures.save(new Fixture(teamId, r.leagueId(), r.opponent().trim(),
                blankToNull(r.location()), Fixture.Venue.valueOf(r.homeAway()), r.startsAt()));
        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(saved));
    }

    @PutMapping("/api/fixtures/{id}")
    @Transactional
    public ResponseEntity<?> update(@PathVariable Long id, @RequestBody FixtureRequest r) {
        Fixture fixture = fixtures.findById(id).orElse(null);
        if (fixture == null) return notFound("game not found");
        if (!access.isManager(r.userId(), fixture.getTeamId())) return forbidden();
        Team team = teams.findById(fixture.getTeamId()).orElseThrow();

        String problem = fixtureProblem(r, team);
        if (problem != null) return ResponseEntity.badRequest().body(problem);

        fixture.setLeagueId(r.leagueId());
        fixture.setOpponent(r.opponent().trim());
        fixture.setLocation(blankToNull(r.location()));
        fixture.setHomeAway(Fixture.Venue.valueOf(r.homeAway()));
        fixture.setStartsAt(r.startsAt());
        return ResponseEntity.ok(toResponse(fixtures.save(fixture)));
    }

    @PostMapping("/api/fixtures/{id}/result")
    @Transactional
    public ResponseEntity<?> result(@PathVariable Long id, @RequestBody ResultRequest r) {
        Fixture fixture = fixtures.findById(id).orElse(null);
        if (fixture == null) return notFound("game not found");
        if (!access.isManager(r.userId(), fixture.getTeamId())) return forbidden();

        Fixture.Status status = parse(Fixture.Status.class, r.status());
        if (status == null) return ResponseEntity.badRequest().body("status must be SCHEDULED, LIVE, FINAL, POSTPONED or CANCELLED");

        if (status == Fixture.Status.FINAL) {
            if (!validScore(r.teamScore()) || !validScore(r.opponentScore())) {
                return ResponseEntity.badRequest().body("enter both scores for a finished game");
            }
            fixture.setScore(r.teamScore(), r.opponentScore());
        } else if (status == Fixture.Status.SCHEDULED || status == Fixture.Status.POSTPONED
                || status == Fixture.Status.CANCELLED) {
            fixture.setScore(null, null);
        }
        fixture.setStatus(status);
        return ResponseEntity.ok(toResponse(fixtures.save(fixture)));
    }

    @DeleteMapping("/api/fixtures/{id}")
    @Transactional
    public ResponseEntity<?> delete(@PathVariable Long id, @RequestParam Long userId) {
        Fixture fixture = fixtures.findById(id).orElse(null);
        if (fixture == null) return notFound("game not found");
        if (!access.isManager(userId, fixture.getTeamId())) return forbidden();
        // The game's recorded events and line-up go with it, so they can't turn up in season stats.
        events.deleteByFixtureId(id);
        lineups.deleteByFixtureId(id);
        opponents.deleteByFixtureId(id);
        List<Footage> film = footage.findByFixtureIdOrderByAddedAtAsc(id);
        footageStore.deleteAll(film);
        footage.deleteAll(film);
        fixtures.delete(fixture);
        return ResponseEntity.noContent().build();
    }

    private static String fixtureProblem(FixtureRequest r, Team team) {
        if (r.opponent() == null || r.opponent().isBlank()) return "enter the opponent's name";
        if (r.leagueId() == null || !team.getLeagueIds().contains(r.leagueId())) {
            return "choose one of the team's leagues";
        }
        if (parse(Fixture.Venue.class, r.homeAway()) == null) return "choose home, away or neutral";
        if (r.startsAt() == null) return "enter the date and time of the game";
        return null;
    }

    private static boolean validScore(Integer score) {
        return score != null && score >= 0 && score <= MAX_SCORE;
    }

    private static <E extends Enum<E>> E parse(Class<E> type, String raw) {
        if (raw == null) return null;
        try {
            return Enum.valueOf(type, raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static FixtureResponse toResponse(Fixture f) {
        return new FixtureResponse(f.getId(), f.getTeamId(), f.getLeagueId(), f.getOpponent(), f.getLocation(),
                f.getHomeAway().name(), f.getStartsAt(), f.getStatus().name(), f.getTeamScore(), f.getOpponentScore());
    }

    private static ResponseEntity<String> forbidden() {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body("only the team manager can change the schedule");
    }

    private static ResponseEntity<String> notFound(String message) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(message);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
