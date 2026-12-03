package com.courtiq.backend.auth;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

public interface SessionRepository extends JpaRepository<Session, Long> {

    Optional<Session> findByTokenHash(String tokenHash);

    List<Session> findByUserId(Long userId);

    @Transactional
    void deleteByTokenHash(String tokenHash);

    @Transactional
    void deleteByUserId(Long userId);

    @Transactional
    void deleteByExpiresAtBefore(Instant cutoff);
}
