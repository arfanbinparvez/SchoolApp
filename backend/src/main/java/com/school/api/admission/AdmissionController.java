package com.school.api.admission;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admissions")
public class AdmissionController {

    private final AdmissionService service;

    public AdmissionController(AdmissionService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<AdmissionResult> admit(
            @Valid @RequestBody AdmissionRequest request) {

        AdmissionResult result = service.admit(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(result);
    }
}