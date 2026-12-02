package com.courtiq.backend.roster;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RosterPlayerRepository extends JpaRepository<RosterPlayer, Long> {

    List<RosterPlayer> findByTeamIdAndActiveTrue(Long teamId);

    List<RosterPlayer> findByTeamId(Long teamId);

    Optional<RosterPlayer> findFirstByTeamIdAndPhoneAndUserIdIsNull(Long teamId, String phone);

    boolean existsByTeamIdAndUserId(Long teamId, Long userId);
}
