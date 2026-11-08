package com.school.api.finance.fees;

import com.school.api.security.auth.AuthPrincipal;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/fees")
public class FeesController {

    private final FeesService service;

    public FeesController(FeesService service) {
        this.service = service;
    }

    // List fee structures with optional filters
    @GetMapping
    public List<FeesResponse.Fee> findAll(
            @RequestParam(required = false) Long academicYearId,
            @RequestParam(required = false) Long classId) {

        return service.findAll(academicYearId, classId);
    }

    // Get one fee structure
    @GetMapping("/{id}")
    public FeesResponse.Fee findById(
            @PathVariable long id) {

        return service.findById(id);
    }

    // Get fee change history
    @GetMapping("/{id}/history")
    public List<FeesResponse.History> findHistory(
            @PathVariable long id) {

        return service.findHistory(id);
    }

    // Create fee structure
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_FEE_STRUCTURE_MANAGE')")
    public FeesResponse.Fee create(
            @Valid @RequestBody FeesRequest.Create request) {

        return service.create(request);
    }

    // Update fee structure
    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_FEE_STRUCTURE_MANAGE')")
    public FeesResponse.Fee update(
            @PathVariable long id,
            @Valid @RequestBody FeesRequest.Update request,
            @AuthenticationPrincipal AuthPrincipal principal) {

        return service.update(
                id,
                request,
                principal.id()
        );
    }

    // Apply a fee kind to all or selected classes
    @PostMapping("/apply")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_FEE_STRUCTURE_MANAGE')")
    public FeesResponse.ApplyResult apply(
            @Valid @RequestBody FeesRequest.Apply request) {

        return service.apply(request);
    }

    // Sync class fee structures for an individual student enrollment
    @PostMapping("/enrollments/{enrollmentId}/sync")
    @PreAuthorize("hasAnyAuthority('PERM_FEE_STRUCTURE_MANAGE', 'PERM_DUES_VIEW', 'PERM_ENROLLMENT_MANAGE')")
    public java.util.Map<String, Object> syncEnrollmentFees(
            @PathVariable long enrollmentId) {

        int syncedCount = service.syncEnrollmentFees(enrollmentId);
        return java.util.Map.of("enrollmentId", enrollmentId, "syncedCount", syncedCount);
    }

    // Sync all class fee structures for all active students in a class
    @PostMapping("/classes/{classId}/sync")
    @PreAuthorize("hasAuthority('PERM_FEE_STRUCTURE_MANAGE')")
    public java.util.Map<String, Object> syncClassFees(
            @PathVariable long classId,
            @RequestParam long academicYearId) {

        int syncedCount = service.syncClassFees(classId, academicYearId);
        return java.util.Map.of("classId", classId, "syncedCount", syncedCount);
    }
}

