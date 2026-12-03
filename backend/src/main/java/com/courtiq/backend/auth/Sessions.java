package com.courtiq.backend.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import org.springframework.stereotype.Service;

// Issues and checks login tokens. A token stays valid for 60 days after it was last used, so
// people who open the app at least every two months never have to sign in again.
@Service
public class Sessions {

    static final Duration LIFETIME = Duration.ofDays(60);
    // Saving "last used" on every request would mean a database write per call; once an hour is plenty.
    private static final Duration TOUCH_EVERY = Duration.ofHours(1);

    private final SessionRepository repo;
    private final SecureRandom random = new SecureRandom();

    public Sessions(SessionRepository repo) {
        this.repo = repo;
    }

    // Creates a session and returns the token for the app to keep. It's never stored in plain form.
    public String issue(Long userId) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        Instant now = Instant.now();
        repo.save(new Session(hash(token), userId, now, now.plus(LIFETIME)));
        return token;
    }

    // The user the token belongs to, or null if it's unknown or expired.
    public Long resolve(String token) {
        if (token == null || token.isBlank() || token.length() > 100) return null;
        Session session = repo.findByTokenHash(hash(token)).orElse(null);
        if (session == null) return null;
        Instant now = Instant.now();
        if (session.getExpiresAt().isBefore(now)) {
            repo.delete(session);
            return null;
        }
        if (session.getLastUsedAt().plus(TOUCH_EVERY).isBefore(now)) {
            session.extend(now, now.plus(LIFETIME));
            repo.save(session);
        }
        return session.getUserId();
    }

    public void revoke(String token) {
        if (token != null && !token.isBlank()) repo.deleteByTokenHash(hash(token));
    }

    // Signs the person out on every other device, for example after they change their password.
    public void revokeOthers(Long userId, String keepToken) {
        String keep = keepToken == null ? null : hash(keepToken);
        repo.findByUserId(userId).stream()
                .filter(s -> !s.getTokenHash().equals(keep))
                .forEach(repo::delete);
    }

    // Signs the person out on every device, for example when they're removed from the team.
    public void revokeAll(Long userId) {
        repo.deleteByUserId(userId);
    }

    static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
