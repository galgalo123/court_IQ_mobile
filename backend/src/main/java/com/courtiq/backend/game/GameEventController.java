package com.courtiq.backend.game;

import com.courtiq.backend.fixture.Fixture;
import com.courtiq.backend.fixture.FixtureRepository;
import com.courtiq.backend.roster.RosterPlayer;
import com.courtiq.backend.roster.RosterPlayerRepository;
import com.courtiq.backend.team.TeamAccess;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// Live game events. The manager's phone uploads them in batches whenever it has a connection; anyone on
// the team can read them to follow the game.
@RestController
public class GameEventController {

    static final Map<String, Integer> POINTS = Map.of("FG2_MADE", 2, "FG3_MADE", 3, "FT_MADE", 1);
    private static final Set<String> STATS = Set.of(
            "FG2_MADE", "FG2_MISS", "FG3_MADE", "FG3_MISS", "FT_MADE", "FT_MISS",
            "OREB", "DREB", "STL", "BLK", "TO", "FOUL", "FOUL_T", "FOUL_U", "FOUL_D");
    private static final Set<String> TYPES;
    static {
        Set<String> all = new HashSet<>(STATS);
        all.addAll(Set.of("ASSIST", "SUB", "CLOCK_START", "CLOCK_STOP", "PERIOD", "VOID", "END"));
        TYPES = Set.copyOf(all);
    }
    private static final int MAX_BATCH = 500;

    private final GameEventRepository events;
    private final FixtureRepository fixtures;
    private final RosterPlayerRepository roster;
    private final TeamAccess access;

    public GameEventController(GameEventRepository events, FixtureRepository fixtures, RosterPlayerRepository roster,
                               TeamAccess access) {
        this.events = events;
        this.fixtures = fixtures;
        this.roster = roster;
        this.access = access;
    }

    public record EventInput(String clientId, Integer seq, String type, String team, Long playerId,
                             Long otherPlayerId, String refClientId, Integer period, Integer clockSeconds,
                             Instant recordedAt) {}

    public record UploadRequest(Long userId, List<EventInput> events) {}

    public record Rejected(String clientId, String reason) {}

    public record UploadResponse(List<String> accepted, List<Rejected> rejected, int teamScore, int opponentScore,
                                 String status) {}

    public record EventView(String clientId, int seq, String type, String team, Long playerId, Long otherPlayerId,
                            String refClientId, int period, int clockSeconds, Instant recordedAt) {}

    public record GameLog(Long fixtureId, String status, int teamScore, int opponentScore, List<EventView> events) {}

    // Stores new events and ignores ones already stored, so the phone can safely retry after a lost connection.
    @PostMapping("/api/fixtures/{id}/events")
    @Transactional
    public ResponseEntity<?> upload(@PathVariable Long id, @RequestBody UploadRequest r) {
        Fixture fixture = fixtures.findById(id).orElse(null);
        if (fixture == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("game not found");
        if (!access.isManager(r.userId(), fixture.getTeamId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("only the team manager can record games");
        }
        List<EventInput> incoming = r.events() == null ? List.of() : r.events();
        if (incoming.size() > MAX_BATCH) return ResponseEntity.badRequest().body("send at most " + MAX_BATCH + " events at a time");

        Set<Long> teamPlayers = roster.findByTeamId(fixture.getTeamId()).stream()
                .map(RosterPlayer::getId).collect(Collectors.toSet());
        Set<String> known = events.findByClientIdIn(incoming.stream().map(EventInput::clientId)
                .filter(c -> c != null).toList()).stream().map(GameEvent::getClientId).collect(Collectors.toSet());

        List<String> accepted = new ArrayList<>();
        List<Rejected> rejected = new ArrayList<>();
        for (EventInput e : incoming) {
            if (e.clientId() != null && known.contains(e.clientId())) {
                accepted.add(e.clientId()); // already stored: a retry
                continue;
            }
            String problem = problem(e, teamPlayers);
            if (problem != null) {
                rejected.add(new Rejected(e.clientId(), problem));
                continue;
            }
            events.save(new GameEvent(e.clientId(), id, e.seq() == null ? 0 : e.seq(), e.type(), team(e),
                    e.playerId(), e.otherPlayerId(), e.refClientId(), e.period(), e.clockSeconds(),
                    e.recordedAt(), r.userId()));
            known.add(e.clientId());
            accepted.add(e.clientId());
        }

        GameLog log = refresh(fixture);
        return ResponseEntity.ok(new UploadResponse(accepted, rejected, log.teamScore(), log.opponentScore(), log.status()));
    }

    // The full event log with the current score, for following a game or building its box score.
    @GetMapping("/api/fixtures/{id}/events")
    public ResponseEntity<?> list(@PathVariable Long id, @RequestParam Long userId) {
        Fixture fixture = fixtures.findById(id).orElse(null);
        if (fixture == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("game not found");
        if (!access.isMember(userId, fixture.getTeamId())) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("you are not on this team");
        List<EventView> list = events.findByFixtureIdOrderBySeqAscIdAsc(id).stream().map(GameEventController::view).toList();
        int[] score = score(events.findByFixtureIdOrderBySeqAscIdAsc(id));
        return ResponseEntity.ok(new GameLog(id, fixture.getStatus().name(), score[0], score[1], list));
    }

    // Recalculates the score from the log and moves the game to LIVE, or FINAL once it has ended.
    private GameLog refresh(Fixture fixture) {
        List<GameEvent> all = events.findByFixtureIdOrderBySeqAscIdAsc(fixture.getId());
        if (all.isEmpty()) return new GameLog(fixture.getId(), fixture.getStatus().name(), 0, 0, List.of());
        Set<String> voided = voided(all);
        boolean ended = all.stream().anyMatch(e -> e.getType().equals("END") && !voided.contains(e.getClientId()));
        int[] score = score(all);
        fixture.setScore(score[0], score[1]);
        fixture.setStatus(ended ? Fixture.Status.FINAL : Fixture.Status.LIVE);
        fixtures.save(fixture);
        return new GameLog(fixture.getId(), fixture.getStatus().name(), score[0], score[1], List.of());
    }

    static Set<String> voided(List<GameEvent> all) {
        return all.stream().filter(e -> e.getType().equals("VOID") && e.getRefClientId() != null)
                .map(GameEvent::getRefClientId).collect(Collectors.toSet());
    }

    // [our points, their points], ignoring undone events.
    static int[] score(List<GameEvent> all) {
        Set<String> voided = voided(all);
        int us = 0;
        int them = 0;
        for (GameEvent e : all) {
            if (voided.contains(e.getClientId())) continue;
            int points = POINTS.getOrDefault(e.getType(), 0);
            if (e.getTeam().equals("OPP")) them += points;
            else us += points;
        }
        return new int[] {us, them};
    }

    private static String team(EventInput e) {
        return "OPP".equalsIgnoreCase(e.team()) ? "OPP" : "US";
    }

    private static String problem(EventInput e, Set<Long> teamPlayers) {
        if (e.clientId() == null || e.clientId().isBlank() || e.clientId().length() > 40) return "missing or invalid event id";
        if (e.type() == null || !TYPES.contains(e.type())) return "unknown event type";
        if (e.period() == null || e.period() < 1 || e.period() > 10) return "period must be between 1 and 10";
        if (e.clockSeconds() == null || e.clockSeconds() < 0 || e.clockSeconds() > 3600) return "invalid game clock";
        boolean ours = !"OPP".equalsIgnoreCase(e.team());
        if (ours) {
            if (STATS.contains(e.type()) && !teamPlayers.contains(e.playerId())) return "player is not on this team";
            if (e.type().equals("ASSIST") && (e.refClientId() == null || !teamPlayers.contains(e.playerId()))) {
                return "an assist needs the basket and a player on this team";
            }
            if (e.type().equals("SUB")) {
                if (!teamPlayers.contains(e.playerId())) return "the player coming on is not on this team";
                if (e.otherPlayerId() != null && !teamPlayers.contains(e.otherPlayerId())) return "the player going off is not on this team";
            }
        } else {
            // Opponent players are recorded by jersey number, or with no player when the manager didn't see who.
            if (e.playerId() != null && !isJersey(e.playerId())) return "opponent players are recorded by jersey number (0-99)";
            if (e.otherPlayerId() != null && !isJersey(e.otherPlayerId())) return "opponent players are recorded by jersey number (0-99)";
            if (e.type().equals("ASSIST") && (e.refClientId() == null || e.playerId() == null)) return "an assist needs the basket and a player";
            if (e.type().equals("SUB") && e.playerId() == null) return "a substitution needs the player coming on";
        }
        if (e.type().equals("VOID") && e.refClientId() == null) return "an undo needs the event it undoes";
        return null;
    }

    private static boolean isJersey(Long n) {
        return n >= 0 && n <= 99;
    }

    static EventView view(GameEvent e) {
        return new EventView(e.getClientId(), e.getSeq(), e.getType(), e.getTeam(), e.getPlayerId(),
                e.getOtherPlayerId(), e.getRefClientId(), e.getPeriod(), e.getClockSeconds(), e.getRecordedAt());
    }
}
