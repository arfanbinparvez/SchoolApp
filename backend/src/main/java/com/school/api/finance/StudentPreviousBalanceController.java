package com.school.api.finance;

import com.school.api.finance.StudentPreviousBalanceService.SettlementResult;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/finance/students")
public class StudentPreviousBalanceController {

    private final StudentPreviousBalanceService service;

    public StudentPreviousBalanceController(
            StudentPreviousBalanceService service) {

        this.service = service;
    }

    // =========================================================
    // STUDENT PREVIOUS BALANCE
    // =========================================================

    @GetMapping("/{studentId}/previous-balance")
    @PreAuthorize("hasAuthority('PERM_PREVIOUS_BALANCE_VIEW')")
    public PreviousBalanceInfo getPreviousBalance(
            @PathVariable long studentId) {

        BigDecimal amount = service.getPreviousBalance(studentId);
        BigDecimal remaining = service.getPreviousBalanceRemaining(studentId);
        return new PreviousBalanceInfo(studentId, amount, remaining);
    }

    @PostMapping("/{studentId}/previous-balance")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_PREVIOUS_BALANCE_MANAGE')")
    public PreviousBalanceInfo savePreviousBalance(
            @PathVariable long studentId,
            @Valid @RequestBody SavePreviousBalance request) {

        BigDecimal saved = service.savePreviousBalance(studentId, request.amount(), request.remarks());
        BigDecimal remaining = service.getPreviousBalanceRemaining(studentId);
        return new PreviousBalanceInfo(studentId, saved, remaining);
    }

    @GetMapping("/previous-balances")
    @PreAuthorize("hasAuthority('PERM_PREVIOUS_BALANCE_VIEW')")
    public java.util.List<PreviousBalanceRow> listPreviousBalances(
            @RequestParam(required = false) String q) {

        return service.listPreviousBalances(q).stream()
                .map(row -> new PreviousBalanceRow(
                        row.studentId(),
                        row.studentName(),
                        row.admissionNumber(),
                        row.amount(),
                        row.paid(),
                        row.remaining(),
                        row.remarks()))
                .toList();
    }

    @PostMapping("/previous-balances/bulk")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_PREVIOUS_BALANCE_MANAGE')")
    public BulkSaveResult savePreviousBalances(
            @Valid @RequestBody BulkPreviousBalance request) {

        int saved = service.savePreviousBalances(
                request.entries().stream()
                        .map(entry -> new StudentPreviousBalanceService.BulkEntry(entry.studentId(), entry.amount()))
                        .toList(),
                request.remarks());
        return new BulkSaveResult(saved);
    }

    @DeleteMapping("/{studentId}/previous-balance")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('PERM_PREVIOUS_BALANCE_MANAGE')")
    public void deletePreviousBalance(@PathVariable long studentId) {

        service.deletePreviousBalance(studentId);
    }

    @PostMapping("/{studentId}/pay-previous-balance")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('PERM_PREVIOUS_BALANCE_MANAGE')")
    public SettlementResult payTowardPreviousBalance(
            @PathVariable long studentId,
            @Valid @RequestBody PayPreviousBalance request) {

        return service.payTowardPreviousBalance(
                studentId,
                request.amount(),
                request.paidOn(),
                request.receiptNumber(),
                request.paymentMode(),
                request.remarks()
        );
    }

    public record PreviousBalanceInfo(
            long studentId,
            BigDecimal amount,
            BigDecimal remaining
    ) {}

    public record SavePreviousBalance(
            @DecimalMin("0")
            @Digits(integer = 8, fraction = 2)
            BigDecimal amount,

            String remarks
    ) {}

    public record PreviousBalanceRow(
            long studentId,
            String studentName,
            String admissionNumber,
            BigDecimal amount,
            BigDecimal paid,
            BigDecimal remaining,
            String remarks
    ) {}

    public record BulkPreviousBalance(
            @jakarta.validation.constraints.NotEmpty
            java.util.List<BulkEntry> entries,

            String remarks
    ) {}

    public record BulkEntry(
            long studentId,

            @jakarta.validation.constraints.NotNull
            @DecimalMin("0")
            @Digits(integer = 8, fraction = 2)
            BigDecimal amount
    ) {}

    public record BulkSaveResult(int saved) {}

    public record PayPreviousBalance(
            @NotNull
            @DecimalMin("0.01")
            @Digits(integer = 8, fraction = 2)
            BigDecimal amount,

            @NotNull LocalDate paidOn,

            String receiptNumber,

            @NotNull
            @Pattern(regexp = "cash|upi|cheque|bank")
            String paymentMode,

            String remarks
    ) {}
}
