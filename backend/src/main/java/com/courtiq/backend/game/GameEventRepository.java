package com.courtiq.backend.game;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GameEventRepository extends JpaRepository<GameEvent, Long> {

    List<GameEvent> findByFixtureIdOrderBySeqAscIdAsc(Long fixtureId);

    List<GameEvent> findByFixtureIdInOrderBySeqAscIdAsc(Collection<Long> fixtureIds);

    void deleteByFixtureId(Long fixtureId);

    List<GameEvent> findByClientIdIn(Collection<String> clientIds);
}
