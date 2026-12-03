package com.courtiq.backend.auth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.Instant;

// A one-time code for setting a new password, made by the manager (or, for the manager, the head coach)
// and handed to the person in person or by message. Only a hash of the code is stored.
@Entity
@Table(name = "password_resets", indexes = @Index(name = "idx_password_resets_user", columnList = "user_id"))
public class PasswordReset {

    static final int MAX_ATTEMPTS = 5;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "code_hash", nullable = false, length = 64)
    private String codeHash;

    @Column(name = "created_by", nullable = false)
    private Long createdBy;

    @Column(nullable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant expiresAt;

    private Instant usedAt;

    @Column(nullable = false)
    private int attempts;

    protected PasswordReset() {}

    public PasswordReset(Long userId, String codeHash, Long createdBy, Instant now, Instant expiresAt) {
        this.userId = userId;
        this.codeHash = codeHash;
        this.createdBy = createdBy;
        this.createdAt = now;
        this.expiresAt = expiresAt;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public String getCodeHash() { return codeHash; }
    public Instant getExpiresAt() { return expiresAt; }
    public Instant getUsedAt() { return usedAt; }
    public int getAttempts() { return attempts; }

    public boolean isUsable(Instant now) {
        return usedAt == null && attempts < MAX_ATTEMPTS && expiresAt.isAfter(now);
    }

    public void failedAttempt() { attempts++; }

    public void markUsed(Instant now) { usedAt = now; }
}
