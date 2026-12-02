package com.courtiq.backend.roster;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GameLineupRepository extends JpaRepository<GameLineup, Long> {

    List<GameLineup> findByFixtureId(Long fixtureId);

    void deleteByFixtureId(Long fixtureId);
}
