package com.courtiq.backend.config;

import com.courtiq.backend.auth.Sessions;
import com.courtiq.backend.auth.TokenFilter;
import java.util.Arrays;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
public class SecurityConfig {

    // Every API call needs a login token except signing in and signing up. The token is checked by
    // TokenFilter; what each person may do on a team is then checked by TeamAccess.
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, Sessions sessions) throws Exception {
        http
            .cors(Customizer.withDefaults())
            .csrf(csrf -> csrf.disable()) // no cookies are used, so there's nothing for CSRF to protect
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .addFilterBefore(new TokenFilter(sessions), UsernamePasswordAuthenticationFilter.class)
            .exceptionHandling(e -> e.authenticationEntryPoint((request, response, ex) -> {
                response.setStatus(HttpStatus.UNAUTHORIZED.value());
                response.setContentType("text/plain;charset=UTF-8");
                response.getWriter().write("please sign in again");
            }))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/auth/sign-in", "/api/auth/reset-password").permitAll()
                .requestMatchers("/api/onboarding/**", "/api/health", "/error").permitAll()
                .anyRequest().authenticated());
        return http.build();
    }

    // Lets web pages call the API from a browser: during development the web version of the app served by
    // Expo on this computer or the local network. Phones running the app don't need this. On a live server
    // the CORS_ORIGINS setting narrows it to the real site (or to none).
    @Bean
    public CorsConfigurationSource corsConfigurationSource(@Value("${courtiq.cors-origins:}") String origins) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(Arrays.stream(origins.split(",")).map(String::trim).filter(o -> !o.isEmpty()).toList());
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        return source;
    }

    // Spring uses this to hash passwords before they're saved.
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
