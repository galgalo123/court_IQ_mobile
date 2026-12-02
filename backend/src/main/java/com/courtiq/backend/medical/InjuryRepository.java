package com.courtiq.backend.medical;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InjuryRepository extends JpaRepository<Injury, Long> {

    List<Injury> findByTeamIdOrderByInjuredOnDescIdDesc(Long teamId);

    List<Injury> findByTeamIdAndStatusNot(Long teamId, Injury.Status status);

    List<Injury> findByRosterPlayerIdOrderByInjuredOnDescIdDesc(Long rosterPlayerId);
}
