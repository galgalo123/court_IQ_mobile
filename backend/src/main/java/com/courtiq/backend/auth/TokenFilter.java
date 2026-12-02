package com.courtiq.backend.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

// Reads the login token from "Authorization: Bearer <token>" and marks the request as that user's.
// Photos and videos are loaded by image and video players that can't always send headers (the web
// version in particular), so for those GET requests the token may come as ?access_token= instead.
public class TokenFilter extends OncePerRequestFilter {

    private final Sessions sessions;

    public TokenFilter(Sessions sessions) {
        this.sessions = sessions;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Long userId = sessions.resolve(token(request));
        if (userId != null) {
            var auth = new UsernamePasswordAuthenticationToken(userId, null, List.of(new SimpleGrantedAuthority("ROLE_USER")));
            SecurityContextHolder.getContext().setAuthentication(auth);
        }
        try {
            chain.doFilter(request, response);
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    static String token(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header != null && header.regionMatches(true, 0, "Bearer ", 0, 7)) return header.substring(7).trim();
        if ("GET".equals(request.getMethod()) && isMedia(request.getRequestURI())) return request.getParameter("access_token");
        return null;
    }

    private static boolean isMedia(String path) {
        return path.startsWith("/api/photos/") || (path.startsWith("/api/footage/") && path.endsWith("/video"));
    }
}
