package com.school.api.finance;

import com.school.api.common.BadRequestException;
import com.school.api.common.ConflictException;
import com.school.api.common.NotFoundException;
import com.school.api.security.audit.AuditService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
public class PaymentService {

    private final FinanceRepository repo;
    private final AuditService auditService;

    public PaymentService(
            FinanceRepository repo,
            AuditService auditService) {

        this.repo = repo;
        this.auditService = auditService;
    }

    @Transactional
    public FinanceResponse.Payment createPayment(
            FinanceRequest.CreatePayment request) {

        repo.lockEnrollmentForPayment(request.enrollmentId())
                .orElseThrow(() -> new NotFoundException("Enrollment not found"));

        FinanceResponse.EnrollmentInfo enrollment = repo.findEnrollment(request.enrollmentId())
                .orElseThrow(() ->
                        new NotFoundException("Enrollment not found"));

        repo.findFeeKind(request.feeKindId())
                .orElseThrow(() ->
                        new NotFoundException("Fee kind not found"));

        List<FinanceResponse.FeeKindBalance> balances = repo.findFeeKindBalances(
                request.enrollmentId(), request.paidOn());
        FinanceResponse.FeeKindBalance feeBalance = balances.stream()
                .filter(balance -> balance.feeKindId() == request.feeKindId())
                .findFirst()
                .orElseThrow(() -> new BadRequestException(
                        "There are no charges for this fee kind on the selected payment date."
                ));

        if (feeBalance.balance().signum() <= 0) {
            throw new BadRequestException(
                    "There is no outstanding " + feeBalance.feeKindName() + " fee to pay."
            );
        }

        BigDecimal enrollmentConcession = enrollment.concessionAmount() == null
                ? BigDecimal.ZERO
                : enrollment.concessionAmount();
        BigDecimal concessionToApply = concessionToApply(enrollment, enrollmentConcession, request.paidOn());

        BigDecimal totalOutstanding = balances.stream()
                .map(FinanceResponse.FeeKindBalance::balance)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .subtract(concessionToApply)
                .subtract(request.concessionAmount() == null ? BigDecimal.ZERO : request.concessionAmount())
                .max(BigDecimal.ZERO);
        BigDecimal payableForKind = feeBalance.balance().min(totalOutstanding);

        if (payableForKind.signum() <= 0) {
            throw new BadRequestException(
                    "No outstanding dues remain after applying the enrollment concession."
            );
        }

        if (request.concessionAmount() != null && request.concessionAmount().signum() > 0) {
            if (request.concessionReason() == null || request.concessionReason().isBlank()) {
                throw new BadRequestException("reason is required for concession given during fee payment");
            }
        }

        if (request.amount().compareTo(payableForKind) > 0) {
            throw new BadRequestException(
                    "Payment cannot exceed the outstanding " + feeBalance.feeKindName()
                            + " balance of " + payableForKind.toPlainString() + "."
            );
        }

        Long id = repo.insertPayment(request)
                .orElseThrow(() ->
                        new ConflictException(
                                "Receipt number already exists"));

        auditService.record(
                "INSERT",
                "fee_payment",
                id,
                null,
                paymentAuditJson(request)
        );

        return repo.findPayment(id)
                .orElseThrow(() ->
                        new NotFoundException(
                                "Payment was saved but could not be retrieved"));
    }

    @Transactional(readOnly = true)
    public FinanceResponse.Payment findPayment(long id) {
        return repo.findPayment(id)
                .orElseThrow(() ->
                        new NotFoundException("Payment not found"));
    }

    @Transactional
    public FinanceResponse.Reversal reversePayment(
            long paymentId,
            FinanceRequest.ReversePayment request,
            long reversedByUserId) {

        FinanceResponse.Payment payment = repo.findPayment(paymentId)
                .orElseThrow(() -> new NotFoundException("Payment not found"));

        BigDecimal reversalAmount = request.amount() == null
                ? payment.amount()
                : request.amount();

        BigDecimal alreadyReversed = repo.findTotalReversedAmount(paymentId);
        BigDecimal remainingBalance = payment.amount().subtract(alreadyReversed);

        if (reversalAmount.compareTo(remainingBalance) > 0) {
            throw new IllegalArgumentException(
                    "Reversal amount cannot exceed the remaining unpaid balance for this payment."
            );
        }

        Long reversalId = repo.insertReversal(
                paymentId,
                reversalAmount,
                request.reason(),
                reversedByUserId
        ).orElseThrow(() -> new ConflictException("Payment reversal already exists."));

        auditService.record(
                "UPDATE",
                "fee_payment",
                paymentId,
                "{\"paid_amount\":" + payment.amount() + "}",
                "{\"reversal_id\":" + reversalId + ",\"reversal_amount\":" + reversalAmount + ",\"reason\":" + jsonString(request.reason()) + "}"
        );

        return new FinanceResponse.Reversal(
                reversalId,
                paymentId,
                reversalAmount,
                request.reason(),
                "system-user",
                java.time.OffsetDateTime.now()
        );
    }

    @Transactional(readOnly = true)
    public List<FinanceResponse.Payment> findPayments(
            long enrollmentId,
            java.time.LocalDate asOfDate) {

        return repo.findPayments(enrollmentId, asOfDate);
    }

    private String paymentAuditJson(
            FinanceRequest.CreatePayment request) {

        return """
                {
                    "enrollment_id": %d,
                    "fee_kind_id": %d,
                    "amount": %s,
                    "paid_on": %s,
                    "receipt_number": %s,
                    "payment_mode": %s,
                    "remarks": %s,
                    "concession_amount": %s,
                    "concession_reason": %s
                }
                """.formatted(
                request.enrollmentId(),
                request.feeKindId(),
                request.amount().toPlainString(),
                jsonString(request.paidOn().toString()),
                jsonString(request.receiptNumber()),
                jsonString(request.paymentMode()),
                jsonString(request.remarks()),
                request.concessionAmount() == null ? "null" : request.concessionAmount().toPlainString(),
                jsonString(request.concessionReason())
        );
    }

    private String jsonString(String value) {
        if (value == null) {
            return "null";
        }

        StringBuilder result = new StringBuilder("\"");

        for (int i = 0; i < value.length(); i++) {
            char character = value.charAt(i);

            switch (character) {
                case '"' -> result.append("\\\"");
                case '\\' -> result.append("\\\\");
                case '\b' -> result.append("\\b");
                case '\f' -> result.append("\\f");
                case '\n' -> result.append("\\n");
                case '\r' -> result.append("\\r");
                case '\t' -> result.append("\\t");
                default -> {
                    if (character < 0x20) {
                        result.append(String.format("\\u%04x", (int) character));
                    } else {
                        result.append(character);
                    }
                }
            }
        }

        result.append("\"");
        return result.toString();
    }

    private BigDecimal concessionToApply(
            FinanceResponse.EnrollmentInfo enrollment,
            BigDecimal enrollmentConcession,
            LocalDate date) {

        if (enrollmentConcession == null || enrollmentConcession.signum() <= 0) {
            return BigDecimal.ZERO;
        }

        String frequency = enrollment.concessionFrequency();
        if ("monthly".equalsIgnoreCase(frequency)) {
            LocalDate yearStart = enrollment.academicYearStartDate();
            long months = yearStart != null
                    ? ChronoUnit.MONTHS.between(yearStart.withDayOfMonth(1), date.withDayOfMonth(1)) + 1
                    : 1;
            if (months < 1) {
                months = 1;
            }
            return enrollmentConcession.multiply(BigDecimal.valueOf(months));
        }

        // one_time, annually, yearly, or null -> apply once
        return enrollmentConcession;
    }
}
