package com.courtiq.backend.roster;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OpponentPlayerRepository extends JpaRepository<OpponentPlayer, Long> {

    List<OpponentPlayer> findByFixtureIdOrderByJerseyAsc(Long fixtureId);

    List<OpponentPlayer> findByFixtureIdIn(Collection<Long> fixtureIds);

    void deleteByFixtureId(Long fixtureId);
}
