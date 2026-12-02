package com.courtiq.backend.team;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvitationRepository extends JpaRepository<Invitation, Long> {

    Optional<Invitation> findByCode(String code);

    List<Invitation> findByTeamIdAndRevokedAtIsNull(Long teamId);
}
