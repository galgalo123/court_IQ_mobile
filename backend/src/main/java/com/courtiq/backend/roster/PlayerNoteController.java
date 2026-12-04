package com.courtiq.backend.roster;

import com.courtiq.backend.auth.CurrentUser;
import com.courtiq.backend.team.TeamAccess;
import com.courtiq.backend.user.UserRepository;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

// Staff notes on players: the manager and the head coach keep private notes, newest first.
@RestController
public class PlayerNoteController {

    static final int MAX_LENGTH = 1000;

    private final PlayerNoteRepository notes;
    private final RosterPlayerRepository roster;
    private final UserRepository users;
    private final TeamAccess access;

    public PlayerNoteController(PlayerNoteRepository notes, RosterPlayerRepository roster, UserRepository users, TeamAccess access) {
        this.notes = notes;
        this.roster = roster;
        this.users = users;
        this.access = access;
    }

    public record NoteRequest(String body) {}

    public record NoteView(Long id, Long rosterPlayerId, Long authorId, String authorName, String body, Instant createdAt) {}

    @GetMapping("/api/roster/{playerId}/notes")
    public ResponseEntity<?> list(@PathVariable Long playerId) {
        RosterPlayer player = roster.findById(playerId).orElse(null);
        if (player == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("player not found");
        if (!coachOrManager(player.getTeamId())) return forbidden();
        List<NoteView> list = notes.findByRosterPlayerIdOrderByCreatedAtDescIdDesc(playerId).stream().map(this::view).toList();
        return ResponseEntity.ok(list);
    }

    @PostMapping("/api/roster/{playerId}/notes")
    @Transactional
    public ResponseEntity<?> add(@PathVariable Long playerId, @RequestBody NoteRequest r) {
        RosterPlayer player = roster.findById(playerId).orElse(null);
        if (player == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("player not found");
        if (!coachOrManager(player.getTeamId())) return forbidden();
        String body = r.body() == null ? "" : r.body().trim();
        if (body.isEmpty()) return ResponseEntity.badRequest().body("write a note first");
        if (body.length() > MAX_LENGTH) return ResponseEntity.badRequest().body("notes can be at most " + MAX_LENGTH + " characters");
        PlayerNote saved = notes.save(new PlayerNote(player.getTeamId(), playerId, CurrentUser.id(), body, Instant.now()));
        return ResponseEntity.status(HttpStatus.CREATED).body(view(saved));
    }

    // The author can delete their own note; the manager can delete any note on their team.
    @DeleteMapping("/api/notes/{id}")
    @Transactional
    public ResponseEntity<?> delete(@PathVariable Long id) {
        PlayerNote note = notes.findById(id).orElse(null);
        if (note == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("note not found");
        boolean mine = CurrentUser.is(note.getAuthorId()) && coachOrManager(note.getTeamId());
        if (!mine && !access.isManager(CurrentUser.id(), note.getTeamId())) return forbidden();
        notes.delete(note);
        return ResponseEntity.noContent().build();
    }

    private boolean coachOrManager(Long teamId) {
        Long me = CurrentUser.id();
        return access.isManager(me, teamId) || access.isCoach(me, teamId);
    }

    private NoteView view(PlayerNote n) {
        String author = users.findById(n.getAuthorId()).map(u -> u.getName()).orElse("Former staff");
        return new NoteView(n.getId(), n.getRosterPlayerId(), n.getAuthorId(), author, n.getBody(), n.getCreatedAt());
    }

    private static ResponseEntity<String> forbidden() {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body("only the manager and head coach can see player notes");
    }
}
