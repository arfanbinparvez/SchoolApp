package com.school.api.finance;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/finance/concessions")
public class ConcessionController {

    private final ConcessionService service;

    public ConcessionController(ConcessionService service) {
        this.service = service;
    }

    // =========================================================
    // CONCESSIONS
    // =========================================================

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_CONCESSION_VIEW')")
    public List<ConcessionResponse> listConcessions(
            @RequestParam(required = false) Integer studentId,
            @RequestParam(required = false) Integer academicYearId) {

        return service.listConcessions(studentId, academicYearId);
    }

    @GetMapping("/{enrollmentId}")
    @PreAuthorize("hasAuthority('PERM_CONCESSION_VIEW')")
    public ConcessionResponse getConcession(
            @PathVariable long enrollmentId) {

        return service.getConcession(enrollmentId);
    }

    @PostMapping("/apply")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_CONCESSION_MANAGE')")
    public List<ConcessionResponse> applyConcessions(
            @Valid @RequestBody ConcessionRequest request) {

        return service.applyConcessions(
                request.studentIds(),
                request.academicYearId(),
                request.amount(),
                request.frequency(),
                request.reason());
    }

    @PutMapping("/{enrollmentId}")
    @PreAuthorize("hasAuthority('PERM_CONCESSION_MANAGE')")
    public ConcessionResponse updateConcession(
            @PathVariable long enrollmentId,
            @Valid @RequestBody ConcessionUpdate request) {

        return service.updateConcession(
                enrollmentId,
                request.amount(),
                request.frequency(),
                request.reason());
    }

    @DeleteMapping("/{enrollmentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('PERM_CONCESSION_MANAGE')")
    public void deleteConcession(
            @PathVariable long enrollmentId) {

        service.deleteConcession(enrollmentId);
    }

    public record ConcessionUpdate(
            @jakarta.validation.constraints.DecimalMin("0.01")
            BigDecimal amount,

            String frequency,

            String reason

    ) {}
}
