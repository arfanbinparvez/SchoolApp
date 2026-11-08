
package com.school.api.student.promotion;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/promotions")
public class PromotionController {

    private final PromotionService service;

    public PromotionController(PromotionService service) {
        this.service = service;
    }

    // Review the proposed annual promotion without changing records.
    @PostMapping("/preview")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_VIEW')")
    public ResponseEntity<PromotionResponse> preview(
            @Valid @RequestBody PromotionRequest request) {

        return ResponseEntity.ok(service.preview(request));
    }

    // Confirm the reviewed promotion.
    @PostMapping("/confirm")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_UPDATE')")
    public ResponseEntity<PromotionResponse> confirm(
            @Valid @RequestBody PromotionRequest request) {

        return ResponseEntity.ok(service.confirm(request));
    }
}


