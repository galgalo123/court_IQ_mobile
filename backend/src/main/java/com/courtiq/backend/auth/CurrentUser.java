package com.courtiq.backend.auth;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

// The signed-in user for the request being handled, taken from their login token.
public final class CurrentUser {

    private CurrentUser() {}

    // Null when the request carried no valid token (only possible on the public sign-in and sign-up routes).
    public static Long id() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getPrincipal() instanceof Long id ? id : null;
    }

    public static boolean is(Long userId) {
        Long me = id();
        return me != null && me.equals(userId);
    }
}
