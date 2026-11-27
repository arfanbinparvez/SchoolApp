package com.school.api.finance;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public final class FinanceResponse {

    private FinanceResponse() {}

    public record GenerateChargesResult(
            long academicYearId,
            long feeKindId,
            FinanceRequest.ChargeType chargeType,
            LocalDate periodStart,
            LocalDate periodEnd,
            FinanceRequest.ProrationMethod prorationMethod,
            int createdCount,
            int skippedCount,
            BigDecimal totalAmount,
            List<Long> chargeIds
    ) {}

    public record Charge(
            long id,
            long enrollmentId,
            long feeKindId,
            String feeKindName,
            Long feeStructureId,
            Long routeFareId,
            String chargeReference,
            BigDecimal amount,
            LocalDate chargeDate,
            String remarks,
            OffsetDateTime createdAt
    ) {}

    public record Payment(
            long id,
            long enrollmentId,
            long feeKindId,
            String feeKindName,
            BigDecimal amount,
            LocalDate paidOn,
            String receiptNumber,
            String paymentMode,
            String remarks,
            BigDecimal concessionAmount,
            String concessionReason,
            OffsetDateTime createdAt
    ) {}

    public record Reversal(
            long id,
            long paymentId,
            BigDecimal amount,
            String reason,
            String reversedBy,
            OffsetDateTime reversedAt
    ) {}

    public record EnrollmentInfo(
            long id,
            long studentId,
            String studentName,
            String admissionNumber,
            long academicYearId,
            String academicYearName,
            LocalDate academicYearStartDate,
            long classId,
            String grade,
            String section,
            BigDecimal concessionAmount,
            String concessionFrequency,
            String status
    ) {}

    public record FeeKindBalance(
            long feeKindId,
            String feeKindName,
            BigDecimal totalCharges,
            BigDecimal totalPayments,
            BigDecimal concessionAmount,
            BigDecimal balance
    ) {}

    public record PreviousBalanceInfo(
            BigDecimal amount,
            BigDecimal paid,
            BigDecimal remaining
    ) {}

    public record DuesSummary(
            long enrollmentId,
            LocalDate asOfDate,
            BigDecimal totalCharges,
            BigDecimal totalPayments,
            BigDecimal concessionAmount,
            BigDecimal balanceAfterConcession,
            BigDecimal outstandingDues,
            BigDecimal advanceCredit,
            List<FeeKindBalance> feeKinds
    ) {}

    public record DashboardSummary(
            long activeEnrollments,
            BigDecimal totalCharges,
            BigDecimal totalPayments,
            BigDecimal totalConcessions,
            BigDecimal outstandingDues,
            BigDecimal collectionRate,
            BigDecimal previousBalanceOutstanding
    ) {}

    public record DashboardBreakdown(
            String metric,
            String label,
            BigDecimal total,
            List<DashboardLineItem> items
    ) {}

    public record DashboardLineItem(
            long enrollmentId,
            String studentName,
            String admissionNumber,
            String grade,
            String section,
            String academicYearName,
            String status,
            BigDecimal amount
    ) {}

    public record Statement(
            EnrollmentInfo enrollment,
            LocalDate asOfDate,
            List<Charge> charges,
            List<Payment> payments,
            DuesSummary dues,
            PreviousBalanceInfo previousBalance
    ) {}
}

