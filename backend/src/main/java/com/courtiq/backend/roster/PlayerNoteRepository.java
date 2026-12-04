package com.courtiq.backend.roster;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlayerNoteRepository extends JpaRepository<PlayerNote, Long> {

    List<PlayerNote> findByRosterPlayerIdOrderByCreatedAtDescIdDesc(Long rosterPlayerId);
}
