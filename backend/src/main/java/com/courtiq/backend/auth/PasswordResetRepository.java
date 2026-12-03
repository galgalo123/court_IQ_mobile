package com.courtiq.backend.auth;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PasswordResetRepository extends JpaRepository<PasswordReset, Long> {

    // The newest code for a person; making a new code replaces any earlier one.
    Optional<PasswordReset> findFirstByUserIdOrderByCreatedAtDescIdDesc(Long userId);
}
