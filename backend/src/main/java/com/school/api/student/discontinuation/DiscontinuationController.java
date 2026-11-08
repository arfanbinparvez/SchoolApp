
package com.school.api.student.discontinuation;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/enrollments/{enrollmentId}/discontinuation")
public class DiscontinuationController {

    private final DiscontinuationService service;

    public DiscontinuationController(
            DiscontinuationService service) {

        this.service = service;
    }

    // Get discontinuation information
    @GetMapping
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_VIEW')")
    public DiscontinuationResponse getByEnrollmentId(
            @PathVariable long enrollmentId) {

        return service.getByEnrollmentId(enrollmentId);
    }

    // Discontinue an enrollment
    @PostMapping
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_UPDATE')")
    @ResponseStatus(HttpStatus.CREATED)
    public DiscontinuationResponse discontinue(
            @PathVariable long enrollmentId,
            @Valid @RequestBody DiscontinuationRequest request) {

        return service.discontinue(enrollmentId, request);
    }

    // Reactivate a discontinued enrollment
    @PatchMapping("/reactivate")
    @PreAuthorize("hasAuthority('PERM_ENROLLMENT_UPDATE')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reactivate(
            @PathVariable long enrollmentId,
            @Valid @RequestBody ReactivateRequest request) {

        service.reactivate(enrollmentId, request);
    }
}


