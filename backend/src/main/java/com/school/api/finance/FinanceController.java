package com.school.api.finance;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/finance")
public class FinanceController {

    private final FinanceService service;

    public FinanceController(FinanceService service) {
        this.service = service;
    }

    // =========================================================
    // CHARGES
    // =========================================================

    @PostMapping("/charges/generate")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_FEE_CHARGE_MANAGE')")
    public FinanceResponse.GenerateChargesResult generateCharges(
            @Valid @RequestBody FinanceRequest.GenerateCharges request) {

        return service.generateCharges(request);
    }

    @GetMapping("/charges/{id}")
    @PreAuthorize("hasAuthority('PERM_FEE_CHARGE_VIEW')")
    public FinanceResponse.Charge findCharge(
            @PathVariable long id) {

        return service.findCharge(id);
    }

    @GetMapping("/enrollments/{enrollmentId}/charges")
    @PreAuthorize("hasAuthority('PERM_FEE_CHARGE_VIEW')")
    public List<FinanceResponse.Charge> findCharges(
            @PathVariable long enrollmentId,
            @RequestParam(required = false) LocalDate asOfDate) {

        return service.findCharges(enrollmentId, asOfDate);
    }

    // =========================================================
    // PAYMENTS
    // =========================================================

    @PostMapping("/payments")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_PAYMENT_CREATE')")
    public FinanceResponse.Payment createPayment(
            @Valid @RequestBody FinanceRequest.CreatePayment request) {

        return service.createPayment(request);
    }

    @PostMapping(path = "/payments/{id}/reverse")
    @PreAuthorize("hasAuthority('PERM_PAYMENT_CREATE')")
    @ResponseStatus(HttpStatus.CREATED)
    public FinanceResponse.Reversal reversePayment(
            @PathVariable long id,
            @Valid @RequestBody FinanceRequest.ReversePayment request,
            @org.springframework.security.core.annotation.AuthenticationPrincipal com.school.api.security.auth.AuthPrincipal principal) {

        return service.reversePayment(id, request, principal.id());
    }

    @GetMapping("/payments/{id}")
    @PreAuthorize("hasAuthority('PERM_PAYMENT_VIEW')")
    public FinanceResponse.Payment findPayment(
            @PathVariable long id) {

        return service.findPayment(id);
    }

    @GetMapping("/enrollments/{enrollmentId}/payments")
    @PreAuthorize("hasAuthority('PERM_PAYMENT_VIEW')")
    public List<FinanceResponse.Payment> findPayments(
            @PathVariable long enrollmentId,
            @RequestParam(required = false) LocalDate asOfDate) {

        return service.findPayments(enrollmentId, asOfDate);
    }

    // =========================================================
    // DUES
    // =========================================================

    @GetMapping("/enrollments/{enrollmentId}/dues")
    @PreAuthorize("hasAuthority('PERM_DUES_VIEW')")
    public FinanceResponse.DuesSummary findDues(
            @PathVariable long enrollmentId,
            @RequestParam(required = false) LocalDate asOfDate) {

        return service.calculateDues(enrollmentId, asOfDate);
    }

    @GetMapping("/dashboard-summary")
    @PreAuthorize("hasAuthority('PERM_DASHBOARD_VIEW')")
    public FinanceResponse.DashboardSummary findDashboardSummary() {
        return service.findDashboardSummary();
    }

    @GetMapping("/dashboard-breakdown")
    @PreAuthorize("hasAuthority('PERM_DASHBOARD_VIEW')")
    public FinanceResponse.DashboardBreakdown findDashboardBreakdown(
            @RequestParam String metric,
            @RequestParam(required = false) Integer academicYearId) {

        return service.findDashboardBreakdown(metric, academicYearId);
    }

    // =========================================================
    // FINANCIAL STATEMENT
    // =========================================================

    @GetMapping("/enrollments/{enrollmentId}/statement")
    @PreAuthorize("hasAuthority('PERM_DUES_VIEW')")
    public FinanceResponse.Statement findStatement(
            @PathVariable long enrollmentId,
            @RequestParam(required = false) LocalDate asOfDate) {

        return service.findStatement(enrollmentId, asOfDate);
    }
}

