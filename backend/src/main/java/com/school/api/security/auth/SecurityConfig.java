
package com.school.api.security.auth;

import tools.jackson.databind.ObjectMapper;
import com.school.api.common.ApiError;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            SecurityContextRepository contextRepository,
            ObjectMapper objectMapper) throws Exception {

        http
            .csrf(csrf -> csrf
                .csrfTokenRepository(
                    CookieCsrfTokenRepository.withHttpOnlyFalse()
                )
            )

            .securityContext(context -> context
                .securityContextRepository(contextRepository)
            )

            .sessionManagement(session -> session
                .sessionFixation(fixation -> fixation.changeSessionId())
            )

            .authorizeHttpRequests(auth -> auth

                .requestMatchers(
                    "/api/auth/setup-status",
                    "/api/auth/csrf",
                    "/api/auth/setup",
                    "/api/auth/login",
                    "/api/auth/recover"
                ).permitAll()

                .requestMatchers(
                    "/api/auth/me",
                    "/api/auth/logout"
                ).authenticated()

                .anyRequest().authenticated()
            )

            .exceptionHandling(exceptions -> exceptions

                .authenticationEntryPoint((request, response, exception) -> {
                    response.setStatus(
                            HttpStatus.UNAUTHORIZED.value());

                    response.setContentType(
                            MediaType.APPLICATION_JSON_VALUE);

                    objectMapper.writeValue(
                            response.getOutputStream(),
                            ApiError.of(
                                    401,
                                    "Authentication required"
                            )
                    );
                })

                .accessDeniedHandler((request, response, exception) -> {
                    response.setStatus(
                            HttpStatus.FORBIDDEN.value());

                    response.setContentType(
                            MediaType.APPLICATION_JSON_VALUE);

                    objectMapper.writeValue(
                            response.getOutputStream(),
                            ApiError.of(
                                    403,
                                    "Access denied"
                            )
                    );
                })
            );

        return http.build();
    }
}


