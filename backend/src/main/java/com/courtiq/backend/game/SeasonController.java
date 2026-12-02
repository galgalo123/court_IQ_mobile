package com.courtiq.backend.game;

import com.courtiq.backend.fixture.Fixture;
import com.courtiq.backend.fixture.FixtureRepository;
import com.courtiq.backend.roster.RosterPlayer;
import com.courtiq.backend.roster.RosterPlayerRepository;
import com.courtiq.backend.team.TeamAccess;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// Every finished game the team recorded live, with its event log, so the app can build season averages,
// game logs and trends in one request.
@RestController
public class SeasonController {

    private final FixtureRepository fixtures;
    private final GameEventRepository events;
    private final RosterPlayerRepository roster;
    private final TeamAccess access;

    public SeasonController(FixtureRepository fixtures, GameEventRepository events, RosterPlayerRepository roster,
                            TeamAccess access) {
        this.fixtures = fixtures;
        this.events = events;
        this.roster = roster;
        this.access = access;
    }

    public record SeasonPlayer(Long id, String name, String position, Integer jersey, boolean active) {}

    public record SeasonGame(Long fixtureId, String opponent, String leagueId, String homeAway, Instant startsAt,
                             int teamScore, int opponentScore, List<GameEventController.EventView> events) {}

    public record Season(Long myRosterPlayerId, List<SeasonPlayer> players, List<SeasonGame> games) {}

    @GetMapping("/api/teams/{teamId}/season")
    public ResponseEntity<?> season(@PathVariable Long teamId, @RequestParam Long userId) {
        if (!access.isMember(userId, teamId)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("you are not on this team");

        List<RosterPlayer> players = roster.findByTeamId(teamId);
        Long me = players.stream().filter(p -> userId.equals(p.getUserId())).map(RosterPlayer::getId).findFirst().orElse(null);

        List<Fixture> finished = fixtures.findByTeamIdOrderByStartsAtAsc(teamId).stream()
                .filter(f -> f.getStatus() == Fixture.Status.FINAL).toList();
        Map<Long, List<GameEvent>> byGame = finished.isEmpty() ? Map.of()
                : events.findByFixtureIdInOrderBySeqAscIdAsc(finished.stream().map(Fixture::getId).toList()).stream()
                        .collect(Collectors.groupingBy(GameEvent::getFixtureId));

        // Only games with a live record have player stats; results typed in afterwards are skipped here.
        List<SeasonGame> games = finished.stream().filter(f -> byGame.containsKey(f.getId())).map(f -> {
            List<GameEvent> log = byGame.get(f.getId());
            int[] score = GameEventController.score(log);
            return new SeasonGame(f.getId(), f.getOpponent(), f.getLeagueId(),
                    f.getHomeAway() == null ? null : f.getHomeAway().name(), f.getStartsAt(), score[0], score[1],
                    log.stream().map(GameEventController::view).toList());
        }).toList();

        List<SeasonPlayer> list = players.stream().map(p -> new SeasonPlayer(p.getId(), p.getName(),
                p.getPosition() == null ? null : p.getPosition().name(), p.getDefaultJersey(), p.isActive())).toList();
        return ResponseEntity.ok(new Season(me, list, games));
    }
}
