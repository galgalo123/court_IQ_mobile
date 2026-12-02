package com.courtiq.backend.roster;

import com.courtiq.backend.fixture.Fixture;
import com.courtiq.backend.fixture.FixtureRepository;
import com.courtiq.backend.medical.Injury;
import com.courtiq.backend.medical.InjuryRepository;
import com.courtiq.backend.team.TeamAccess;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// Who is dressed for a game, the jersey each wears and the starting five.
@RestController
public class LineupController {

    private static final int STARTERS = 5;

    private final GameLineupRepository lineups;
    private final RosterPlayerRepository roster;
    private final FixtureRepository fixtures;
    private final TeamAccess access;
    private final InjuryRepository injuries;

    public LineupController(GameLineupRepository lineups, RosterPlayerRepository roster, FixtureRepository fixtures,
                            TeamAccess access, InjuryRepository injuries) {
        this.lineups = lineups;
        this.roster = roster;
        this.fixtures = fixtures;
        this.access = access;
        this.injuries = injuries;
    }

    public record LineupEntry(Long rosterPlayerId, Integer jersey, boolean starter) {}

    public record LineupRequest(Long userId, List<LineupEntry> players) {}

    // userId is the player's account, if they have one, so the app can highlight "you" in a box score.
    public record LineupPlayer(Long rosterPlayerId, String name, String position, int jersey, boolean starter, Long userId) {}

    @GetMapping("/api/fixtures/{id}/lineup")
    public ResponseEntity<?> get(@PathVariable Long id, @RequestParam Long userId) {
        Fixture fixture = fixtures.findById(id).orElse(null);
        if (fixture == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("game not found");
        if (!access.isMember(userId, fixture.getTeamId())) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("you are not on this team");
        return ResponseEntity.ok(view(id));
    }

    // Replaces the whole line-up for the game.
    @PutMapping("/api/fixtures/{id}/lineup")
    @Transactional
    public ResponseEntity<?> save(@PathVariable Long id, @RequestBody LineupRequest r) {
        Fixture fixture = fixtures.findById(id).orElse(null);
        if (fixture == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("game not found");
        if (!access.isManager(r.userId(), fixture.getTeamId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("only the team manager can set the line-up");
        }
        List<LineupEntry> players = r.players() == null ? List.of() : r.players();
        if (players.isEmpty()) return ResponseEntity.badRequest().body("pick at least one player");

        Map<Long, RosterPlayer> teamRoster = roster.findByTeamIdAndActiveTrue(fixture.getTeamId()).stream()
                .collect(Collectors.toMap(RosterPlayer::getId, Function.identity()));
        // Players the doctor has ruled out (out or recovering) can't be dressed until they are cleared.
        Set<Long> ruledOut = injuries.findByTeamIdAndStatusNot(fixture.getTeamId(), Injury.Status.CLEARED).stream()
                .filter(i -> i.getStatus() == Injury.Status.OUT || i.getStatus() == Injury.Status.RECOVERING)
                .map(Injury::getRosterPlayerId)
                .collect(Collectors.toSet());
        Set<Long> seenPlayers = new HashSet<>();
        Set<Integer> seenJerseys = new HashSet<>();
        long starters = 0;
        for (LineupEntry e : players) {
            RosterPlayer p = e.rosterPlayerId() == null ? null : teamRoster.get(e.rosterPlayerId());
            if (p == null) return ResponseEntity.badRequest().body("every player must be on the team's roster");
            if (!seenPlayers.add(p.getId())) return ResponseEntity.badRequest().body(p.getName() + " is listed twice");
            if (ruledOut.contains(p.getId())) {
                return ResponseEntity.badRequest().body(p.getName() + " is injured and hasn't been cleared by the team doctor");
            }
            if (e.jersey() == null || e.jersey() < 0 || e.jersey() > 99) {
                return ResponseEntity.badRequest().body("give " + p.getName() + " a jersey number from 0 to 99");
            }
            if (!seenJerseys.add(e.jersey())) return ResponseEntity.badRequest().body("two players can't both wear #" + e.jersey());
            if (e.starter()) starters++;
        }
        if (starters > STARTERS) return ResponseEntity.badRequest().body("pick no more than five starters");

        lineups.deleteByFixtureId(id);
        lineups.flush();
        for (LineupEntry e : players) {
            lineups.save(new GameLineup(id, e.rosterPlayerId(), e.jersey(), e.starter()));
        }
        return ResponseEntity.ok(view(id));
    }

    private List<LineupPlayer> view(Long fixtureId) {
        return lineups.findByFixtureId(fixtureId).stream()
                .map(l -> roster.findById(l.getRosterPlayerId())
                        .map(p -> new LineupPlayer(p.getId(), p.getName(),
                                p.getPosition() == null ? null : p.getPosition().name(), l.getJersey(), l.isStarter(), p.getUserId()))
                        .orElse(null))
                .filter(java.util.Objects::nonNull)
                .sorted((a, b) -> a.starter() == b.starter() ? Integer.compare(a.jersey(), b.jersey()) : a.starter() ? -1 : 1)
                .toList();
    }
}
