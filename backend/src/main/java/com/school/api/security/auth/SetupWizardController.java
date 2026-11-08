package com.school.api.security.auth;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/setup")
public class SetupWizardController {

    private final AuthService authService;

    public SetupWizardController(AuthService authService) {
        this.authService = authService;
    }

    @GetMapping("/status")
    public AuthController.SetupStatus status() {
        return new AuthController.SetupStatus(authService.isSetupRequired());
    }

    @PostMapping("/wizard")
    @ResponseStatus(HttpStatus.CREATED)
    public SetupResponse initialize(@Valid @RequestBody SetupRequest request) {
        return authService.setup(request);
    }
}
