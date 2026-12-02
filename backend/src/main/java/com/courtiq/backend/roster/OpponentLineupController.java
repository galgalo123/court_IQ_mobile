package com.courtiq.backend.roster;

import com.courtiq.backend.fixture.Fixture;
import com.courtiq.backend.fixture.FixtureRepository;
import com.courtiq.backend.team.TeamAccess;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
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

// The opponent's players for a game, by jersey number. The app also gets the jerseys and names seen in
// earlier games against the same opponent, so the manager doesn't have to type them again.
@RestController
public class OpponentLineupController {

    private static final int STARTERS = 5;
    private static final int MAX_PLAYERS = 30;

    private final OpponentPlayerRepository opponents;
    private final FixtureRepository fixtures;
    private final TeamAccess access;

    public OpponentLineupController(OpponentPlayerRepository opponents, FixtureRepository fixtures, TeamAccess access) {
        this.opponents = opponents;
        this.fixtures = fixtures;
        this.access = access;
    }

    public record OpponentEntry(Integer jersey, String name, boolean starter) {}

    public record OpponentRequest(Long userId, List<OpponentEntry> players) {}

    public record Known(int jersey, String name) {}

    public record OpponentLineup(List<OpponentEntry> players, List<Known> remembered) {}

    @GetMapping("/api/fixtures/{id}/opponent-lineup")
    public ResponseEntity<?> get(@PathVariable Long id, @RequestParam Long userId) {
        Fixture fixture = fixtures.findById(id).orElse(null);
        if (fixture == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("game not found");
        if (!access.isMember(userId, fixture.getTeamId())) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("you are not on this team");
        return ResponseEntity.ok(new OpponentLineup(view(id), remembered(fixture)));
    }

    // Replaces the opponent's players for the game. The phone sends it again whenever a player is added
    // during the game.
    @PutMapping("/api/fixtures/{id}/opponent-lineup")
    @Transactional
    public ResponseEntity<?> save(@PathVariable Long id, @RequestBody OpponentRequest r) {
        Fixture fixture = fixtures.findById(id).orElse(null);
        if (fixture == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("game not found");
        if (!access.isManager(r.userId(), fixture.getTeamId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("only the team manager can set the opponent's players");
        }
        List<OpponentEntry> players = r.players() == null ? List.of() : r.players();
        if (players.size() > MAX_PLAYERS) return ResponseEntity.badRequest().body("at most " + MAX_PLAYERS + " opponent players");
        Set<Integer> seen = new HashSet<>();
        int starters = 0;
        for (OpponentEntry p : players) {
            if (p.jersey() == null || p.jersey() < 0 || p.jersey() > 99) return ResponseEntity.badRequest().body("jersey numbers go from 0 to 99");
            if (!seen.add(p.jersey())) return ResponseEntity.badRequest().body("two opponent players are wearing #" + p.jersey());
            if (p.name() != null && p.name().trim().length() > 60) return ResponseEntity.badRequest().body("names can be at most 60 characters");
            if (p.starter()) starters++;
        }
        if (starters > STARTERS) return ResponseEntity.badRequest().body("pick at most five opponent starters");

        opponents.deleteByFixtureId(id);
        opponents.flush();
        for (OpponentEntry p : players) {
            String name = p.name() == null || p.name().isBlank() ? null : p.name().trim();
            opponents.save(new OpponentPlayer(id, p.jersey(), name, p.starter()));
        }
        return ResponseEntity.ok(new OpponentLineup(view(id), remembered(fixture)));
    }

    private List<OpponentEntry> view(Long fixtureId) {
        return opponents.findByFixtureIdOrderByJerseyAsc(fixtureId).stream()
                .map(p -> new OpponentEntry(p.getJersey(), p.getName(), p.isStarter())).toList();
    }

    // Jerseys from the team's earlier games against the same opponent (matched by name). The newest name
    // seen for each jersey wins.
    private List<Known> remembered(Fixture fixture) {
        String key = key(fixture.getOpponent());
        List<Fixture> earlier = fixtures.findByTeamIdOrderByStartsAtAsc(fixture.getTeamId()).stream()
                .filter(f -> !f.getId().equals(fixture.getId()) && key(f.getOpponent()).equals(key))
                .sorted(Comparator.comparing(Fixture::getStartsAt).reversed())
                .toList();
        if (earlier.isEmpty()) return List.of();
        Map<Long, List<OpponentPlayer>> byGame = opponents.findByFixtureIdIn(earlier.stream().map(Fixture::getId).toList())
                .stream().collect(Collectors.groupingBy(OpponentPlayer::getFixtureId));
        Map<Integer, String> names = new LinkedHashMap<>();
        for (Fixture f : earlier) {
            for (OpponentPlayer p : byGame.getOrDefault(f.getId(), List.of())) {
                if (!names.containsKey(p.getJersey()) || (names.get(p.getJersey()) == null && p.getName() != null)) {
                    names.put(p.getJersey(), p.getName());
                }
            }
        }
        List<Known> list = new ArrayList<>();
        names.forEach((jersey, name) -> list.add(new Known(jersey, name)));
        list.sort(Comparator.comparingInt(Known::jersey));
        return list;
    }

    private static String key(String opponent) {
        return opponent == null ? "" : opponent.trim().toLowerCase().replaceAll("\\s+", " ");
    }
}
