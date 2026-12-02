package com.courtiq.backend.medical;

import com.courtiq.backend.roster.RosterPlayer;
import com.courtiq.backend.roster.RosterPlayerRepository;
import com.courtiq.backend.roster.RosterService;
import com.courtiq.backend.team.TeamAccess;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// Injuries and availability. The team doctor records and clears injuries and is the only one who sees the
// full medical record. Everyone on the team sees who is available; staff also see the body part; each
// player sees their own status and the note the doctor shares with them.
@RestController
public class MedicalController {

    private static final int MAX_OUT = 365;

    private final InjuryRepository injuries;
    private final RosterPlayerRepository roster;
    private final RosterService rosterService;
    private final TeamAccess access;

    public MedicalController(InjuryRepository injuries, RosterPlayerRepository roster, RosterService rosterService,
                             TeamAccess access) {
        this.injuries = injuries;
        this.roster = roster;
        this.rosterService = rosterService;
        this.access = access;
    }

    public record InjuryRequest(Long userId, Long rosterPlayerId, String bodyPart, String diagnosis, String severity,
                                String status, LocalDate injuredOn, Integer expectedOut, String expectedOutUnit,
                                String treatment, String doctorNotes, String playerNote, LocalDate followUpOn) {}

    public record ClearRequest(Long userId, String playerNote) {}

    // The full record, for the doctor only.
    public record InjuryView(Long id, Long rosterPlayerId, String playerName, Integer jersey, String bodyPart,
                             String diagnosis, String severity, String status, LocalDate injuredOn, Integer expectedOut,
                             String expectedOutUnit, LocalDate expectedReturn, String treatment, String doctorNotes,
                             String playerNote, LocalDate followUpOn, LocalDate clearedOn, java.time.Instant updatedAt) {}

    // What the rest of the team sees. bodyPart is only filled in for staff.
    public record Availability(Long rosterPlayerId, String name, Integer jersey, String position, String status,
                               LocalDate expectedReturn, String bodyPart) {}

    // What a player sees about themselves.
    public record MyHealth(String status, LocalDate expectedReturn, String bodyPart, String playerNote,
                           LocalDate injuredOn, LocalDate followUpOn) {}

    // ---------- Doctor ----------

    @GetMapping("/api/teams/{teamId}/injuries")
    public ResponseEntity<?> list(@PathVariable Long teamId, @RequestParam Long userId) {
        if (!access.isMedical(userId, teamId)) return forbidden("only the team doctor can see medical records");
        Map<Long, RosterPlayer> players = rosterById(teamId);
        List<InjuryView> list = injuries.findByTeamIdOrderByInjuredOnDescIdDesc(teamId).stream()
                .sorted(Comparator.comparing((Injury i) -> !i.isOpen()))
                .map(i -> view(i, players.get(i.getRosterPlayerId())))
                .toList();
        return ResponseEntity.ok(list);
    }

    @PostMapping("/api/teams/{teamId}/injuries")
    @Transactional
    public ResponseEntity<?> create(@PathVariable Long teamId, @RequestBody InjuryRequest r) {
        if (!access.isMedical(r.userId(), teamId)) return forbidden("only the team doctor can record injuries");
        RosterPlayer player = r.rosterPlayerId() == null ? null : roster.findById(r.rosterPlayerId()).orElse(null);
        if (player == null || !player.getTeamId().equals(teamId)) return ResponseEntity.badRequest().body("choose a player on this team");

        Injury injury = new Injury(teamId, player.getId(), r.userId());
        String problem = apply(injury, r);
        if (problem != null) return ResponseEntity.badRequest().body(problem);
        return ResponseEntity.status(HttpStatus.CREATED).body(view(injuries.save(injury), player));
    }

    @PutMapping("/api/injuries/{id}")
    @Transactional
    public ResponseEntity<?> update(@PathVariable Long id, @RequestBody InjuryRequest r) {
        Injury injury = injuries.findById(id).orElse(null);
        if (injury == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("injury not found");
        if (!access.isMedical(r.userId(), injury.getTeamId())) return forbidden("only the team doctor can change medical records");
        if (!injury.isOpen()) return ResponseEntity.badRequest().body("this player has already been cleared");
        String problem = apply(injury, r);
        if (problem != null) return ResponseEntity.badRequest().body(problem);
        injury.touch(r.userId());
        return ResponseEntity.ok(view(injuries.save(injury), roster.findById(injury.getRosterPlayerId()).orElse(null)));
    }

    // Clears the player to return to training and games. Only the doctor can do this.
    @PostMapping("/api/injuries/{id}/clear")
    @Transactional
    public ResponseEntity<?> clear(@PathVariable Long id, @RequestBody ClearRequest r) {
        Injury injury = injuries.findById(id).orElse(null);
        if (injury == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("injury not found");
        if (!access.isMedical(r.userId(), injury.getTeamId())) return forbidden("only the team doctor can clear a player");
        injury.setStatus(Injury.Status.CLEARED);
        injury.setClearedOn(LocalDate.now());
        if (r.playerNote() != null && !r.playerNote().isBlank()) injury.setPlayerNote(r.playerNote().trim());
        injury.touch(r.userId());
        return ResponseEntity.ok(view(injuries.save(injury), roster.findById(injury.getRosterPlayerId()).orElse(null)));
    }

    // ---------- Everyone on the team ----------

    @GetMapping("/api/teams/{teamId}/availability")
    @Transactional
    public ResponseEntity<?> availability(@PathVariable Long teamId, @RequestParam Long userId) {
        if (!access.isMember(userId, teamId)) return forbidden("you are not on this team");
        rosterService.syncMembers(teamId);
        boolean staff = access.isStaff(userId, teamId);
        Map<Long, List<Injury>> open = injuries.findByTeamIdAndStatusNot(teamId, Injury.Status.CLEARED).stream()
                .collect(Collectors.groupingBy(Injury::getRosterPlayerId));
        List<Availability> list = roster.findByTeamIdAndActiveTrue(teamId).stream()
                .map(p -> {
                    Injury worst = worst(open.getOrDefault(p.getId(), List.of()));
                    return new Availability(p.getId(), p.getName(), p.getDefaultJersey(),
                            p.getPosition() == null ? null : p.getPosition().name(),
                            worst == null ? "AVAILABLE" : worst.getStatus().name(),
                            worst == null ? null : worst.getExpectedReturn(),
                            worst != null && staff ? worst.getBodyPart() : null);
                })
                .sorted(Comparator.comparing((Availability a) -> a.status().equals("AVAILABLE")).thenComparing(Availability::name))
                .toList();
        return ResponseEntity.ok(list);
    }

    // A player's own status and the recovery information the doctor shared with them.
    @GetMapping("/api/teams/{teamId}/my-health")
    public ResponseEntity<?> myHealth(@PathVariable Long teamId, @RequestParam Long userId) {
        if (!access.isMember(userId, teamId)) return forbidden("you are not on this team");
        RosterPlayer me = roster.findByTeamId(teamId).stream().filter(p -> userId.equals(p.getUserId())).findFirst().orElse(null);
        if (me == null) return ResponseEntity.ok(new MyHealth("AVAILABLE", null, null, null, null, null));
        List<Injury> mine = injuries.findByRosterPlayerIdOrderByInjuredOnDescIdDesc(me.getId());
        Injury worst = worst(mine.stream().filter(Injury::isOpen).toList());
        if (worst == null) {
            // Show the note from the most recent clearance, if any.
            Injury last = mine.isEmpty() ? null : mine.get(0);
            return ResponseEntity.ok(new MyHealth("AVAILABLE", null, null, last == null ? null : last.getPlayerNote(), null, null));
        }
        return ResponseEntity.ok(new MyHealth(worst.getStatus().name(), worst.getExpectedReturn(), worst.getBodyPart(),
                worst.getPlayerNote(), worst.getInjuredOn(), worst.getFollowUpOn()));
    }

    // ---------- Helpers ----------

    // Copies the request onto the injury. Returns what's wrong, or null.
    private static String apply(Injury injury, InjuryRequest r) {
        if (r.bodyPart() == null || r.bodyPart().isBlank()) return "choose the injured body part";
        Injury.Severity severity = parse(Injury.Severity.class, r.severity());
        if (severity == null) return "choose minor, moderate or severe";
        Injury.Status status = parse(Injury.Status.class, r.status());
        if (status == null || status == Injury.Status.CLEARED) return "choose out, recovering or restricted";
        LocalDate injuredOn = r.injuredOn() == null ? LocalDate.now() : r.injuredOn();
        if (injuredOn.isAfter(LocalDate.now())) return "the injury date can't be in the future";
        Injury.Unit unit = parse(Injury.Unit.class, r.expectedOutUnit());
        if (r.expectedOut() != null && (r.expectedOut() < 1 || r.expectedOut() > MAX_OUT)) return "expected time out must be at least 1";
        if (r.expectedOut() != null && unit == null) return "choose days, weeks or months";

        injury.setBodyPart(r.bodyPart().trim());
        injury.setDiagnosis(blankToNull(r.diagnosis()));
        injury.setSeverity(severity);
        injury.setStatus(status);
        injury.setInjuredOn(injuredOn);
        injury.setExpectedOut(r.expectedOut(), r.expectedOut() == null ? null : unit);
        injury.setTreatment(blankToNull(r.treatment()));
        injury.setDoctorNotes(blankToNull(r.doctorNotes()));
        injury.setPlayerNote(blankToNull(r.playerNote()));
        injury.setFollowUpOn(r.followUpOn());
        return null;
    }

    // The most limiting open injury: out, then recovering, then restricted.
    private static Injury worst(List<Injury> open) {
        return open.stream().filter(Injury::isOpen).min(Comparator.comparing(Injury::getStatus)).orElse(null);
    }

    private Map<Long, RosterPlayer> rosterById(Long teamId) {
        return roster.findByTeamId(teamId).stream().collect(Collectors.toMap(RosterPlayer::getId, Function.identity()));
    }

    private static InjuryView view(Injury i, RosterPlayer p) {
        return new InjuryView(i.getId(), i.getRosterPlayerId(), p == null ? "Player" : p.getName(),
                p == null ? null : p.getDefaultJersey(), i.getBodyPart(), i.getDiagnosis(), i.getSeverity().name(),
                i.getStatus().name(), i.getInjuredOn(), i.getExpectedOut(),
                i.getExpectedOutUnit() == null ? null : i.getExpectedOutUnit().name(), i.getExpectedReturn(),
                i.getTreatment(), i.getDoctorNotes(), i.getPlayerNote(), i.getFollowUpOn(), i.getClearedOn(),
                i.getUpdatedAt());
    }

    private static <E extends Enum<E>> E parse(Class<E> type, String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return Enum.valueOf(type, raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static String blankToNull(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }

    private static ResponseEntity<String> forbidden(String message) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(message);
    }
}
