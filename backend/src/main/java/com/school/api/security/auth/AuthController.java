
package com.school.api.security.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService service;
    private final SecurityContextRepository contextRepository;

    public AuthController(
            AuthService service,
            SecurityContextRepository contextRepository) {

        this.service = service;
        this.contextRepository = contextRepository;
    }

    // Check whether first-run setup is required
    @GetMapping("/setup-status")
    public SetupStatus setupStatus() {
        return new SetupStatus(service.isSetupRequired());
    }

    // Get CSRF token for the frontend
    @GetMapping("/csrf")
    public CsrfToken csrf(CsrfToken token) {
        return token;
    }

    // First-run setup
    @PostMapping("/setup")
    @ResponseStatus(HttpStatus.CREATED)
    public SetupResponse setup(
            @Valid @RequestBody SetupRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        SetupResponse response = service.setup(request);

        AuthPrincipal principal = service.login(
                new LoginRequest(
                        response.username(),
                        request.password()
                )
        );

        establishSession(
                principal,
                httpRequest,
                httpResponse
        );

        return response;
    }

    // Login
    @PostMapping("/login")
    public AuthResponse login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {

        AuthPrincipal principal = service.login(request);

        establishSession(
                principal,
                httpRequest,
                httpResponse
        );

        return toResponse(principal);
    }

    // Get currently logged-in user
    @GetMapping("/me")
    public AuthResponse me(Authentication authentication) {

        AuthPrincipal principal =
                (AuthPrincipal) authentication.getPrincipal();

        return toResponse(principal);
    }

    // Logout
    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(
            HttpServletRequest request,
            HttpServletResponse response) {

        SecurityContextHolder.clearContext();

        HttpSession session = request.getSession(false);

        if (session != null) {
            session.invalidate();
        }
    }

    // Recover password and rotate recovery key
    @PostMapping("/recover")
    public RecoveryResponse recover(
            @Valid @RequestBody RecoveryRequest request) {

        String newRecoveryKey = service.recover(request);

        return new RecoveryResponse(newRecoveryKey);
    }

    private void establishSession(
            AuthPrincipal principal,
            HttpServletRequest request,
            HttpServletResponse response) {
        // Prevent session fixation by changing the existing session ID.
        if (request.getSession(false) != null) {
        request.changeSessionId();
        }

        List<SimpleGrantedAuthority> authorities =
                new java.util.ArrayList<>();

        authorities.add(
                new SimpleGrantedAuthority(
                        "ROLE_" + principal.roleName()
                )
        );

        principal.permissions().forEach(permission ->
                authorities.add(
                        new SimpleGrantedAuthority(
                                "PERM_" + permission
                        )
                )
        );

        Authentication authentication =
                new UsernamePasswordAuthenticationToken(
                        principal,
                        null,
                        authorities
                );

        SecurityContext context =
                SecurityContextHolder.createEmptyContext();

        context.setAuthentication(authentication);

        SecurityContextHolder.setContext(context);

        contextRepository.saveContext(
                context,
                request,
                response
        );
    }

    private AuthResponse toResponse(AuthPrincipal principal) {
        return new AuthResponse(
                principal.id(),
                principal.username(),
                principal.fullName(),
                principal.roleName(),
                principal.permissions()
        );
    }

    public record SetupStatus(boolean setupRequired) {}

    public record RecoveryResponse(String recoveryKey) {}
}


