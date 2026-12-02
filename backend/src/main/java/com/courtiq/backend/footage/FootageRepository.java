package com.courtiq.backend.footage;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FootageRepository extends JpaRepository<Footage, Long> {

    List<Footage> findByFixtureIdOrderByAddedAtAsc(Long fixtureId);
}
