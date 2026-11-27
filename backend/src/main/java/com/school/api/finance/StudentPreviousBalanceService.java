package com.school.api.finance;

import com.school.api.common.BadRequestException;
import com.school.api.common.ConflictException;
import com.school.api.common.NotFoundException;
import com.school.api.security.audit.AuditService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

@Service
public class StudentPreviousBalanceService {

    private static final BigDecimal ZERO = BigDecimal.ZERO;

    private final StudentPreviousBalanceRepository repository;
    private final FinanceRepository financeRepository;
    private final AuditService auditService;

    public StudentPreviousBalanceService(
            StudentPreviousBalanceRepository repository,
            FinanceRepository financeRepository,
            AuditService auditService) {
        this.repository = repository;
        this.financeRepository = financeRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public BigDecimal getPreviousBalance(long studentId) {

        return repository.findPreviousBalance(studentId).orElse(ZERO);
    }

    @Transactional
    public BigDecimal savePreviousBalance(
            long studentId,
            BigDecimal amount,
            String remarks) {

        if (!repository.studentExists(studentId)) {
            throw new NotFoundException("Student not found");
        }

        if (amount == null || amount.signum() < 0) {
            throw new IllegalArgumentException("Previous balance amount must be zero or positive");
        }

        boolean existed = repository.findPreviousBalance(studentId).isPresent();
        BigDecimal scaled = amount.setScale(2, RoundingMode.HALF_UP);
        long rowId = repository.savePreviousBalance(studentId, scaled, remarks);

        auditService.record(
                existed ? "UPDATE" : "INSERT",
                "student_previous_balance",
                rowId,
                null,
                "{\"student_id\":" + studentId
                        + ",\"amount\":" + scaled.toPlainString()
                        + ",\"remarks\":\"" + (remarks == null ? "" : remarks.replace("\\", "\\\\").replace("\"", "\\\"")) + "\"}"
        );

        return scaled;
    }

    @Transactional(readOnly = true)
    public BigDecimal getPreviousBalanceRemaining(long studentId) {

        BigDecimal setAmount = getPreviousBalance(studentId);
        BigDecimal paidTowardPrevious = repository.findPaymentsTowardPreviousBalance(studentId);
        return setAmount.subtract(paidTowardPrevious).max(ZERO);
    }

    @Transactional
    public SettlementResult payTowardPreviousBalance(
            long studentId,
            BigDecimal amount,
            LocalDate paidOn,
            String receiptNumber,
            String paymentMode,
            String remarks) {

        if (!repository.studentExists(studentId)) {
            throw new NotFoundException("Student not found");
        }

        Long enrollmentId = repository.findCurrentEnrollmentForStudent(studentId);
        if (enrollmentId == null) {
            throw new NotFoundException("No active enrollment found for this student");
        }

        Long feeKindId = repository.findPreviousBalanceFeeKindId();
        if (feeKindId == null) {
            throw new NotFoundException("Previous Balance fee kind not found");
        }

        BigDecimal remaining = getPreviousBalanceRemaining(studentId);
        if (remaining.signum() <= 0) {
            throw new BadRequestException("No previous balance remaining for this student.");
        }

        if (amount.compareTo(remaining) > 0) {
            throw new BadRequestException(
                    "Payment cannot exceed the remaining previous balance of "
                            + remaining.setScale(2, RoundingMode.HALF_UP).toPlainString() + "."
            );
        }

        String settlementRemarks =
                (remarks == null || remarks.isBlank() ? "" : remarks.trim() + " ")
                        + "Previous balance settlement";

        Long paymentId = financeRepository.insertPayment(
                new FinanceRequest.CreatePayment(
                        enrollmentId,
                        feeKindId,
                        amount,
                        paidOn,
                        receiptNumber,
                        paymentMode,
                        settlementRemarks,
                        BigDecimal.ZERO,
                        null
                )
        ).orElseThrow(() -> new ConflictException("Receipt number already exists"));

        auditService.record(
                "INSERT",
                "fee_payment",
                paymentId,
                null,
                "{\"enrollment_id\":" + enrollmentId
                        + ",\"fee_kind_id\":" + feeKindId
                        + ",\"amount\":" + amount.toPlainString()
                        + ",\"paid_on\":\"" + paidOn + "\""
                        + ",\"payment_mode\":\"" + paymentMode + "\""
                        + ",\"remarks\":\"" + settlementRemarks.replace("\\", "\\\\").replace("\"", "\\\"") + "\""
                        + ",\"previous_balance_student_id\":" + studentId + "}"
        );

        BigDecimal remainingAfter = getPreviousBalanceRemaining(studentId);
        return new SettlementResult(enrollmentId, feeKindId, amount, remainingAfter);
    }

    @Transactional(readOnly = true)
    public java.util.List<StudentPreviousBalanceRepository.PreviousBalanceRow> listPreviousBalances(String query) {

        return repository.findAllPreviousBalances(query);
    }

    @Transactional
    public int savePreviousBalances(
            java.util.List<BulkEntry> entries,
            String remarks) {

        for (BulkEntry entry : entries) {
            savePreviousBalance(entry.studentId(), entry.amount(), remarks);
        }

        return entries.size();
    }

    public record BulkEntry(long studentId, BigDecimal amount) {}

    @Transactional
    public void deletePreviousBalance(long studentId) {

        if (!repository.studentExists(studentId)) {
            throw new NotFoundException("Student not found");
        }

        if (repository.deletePreviousBalance(studentId) == 0) {
            throw new NotFoundException("Previous balance not found for this student");
        }

        auditService.record(
                "DELETE",
                "student_previous_balance",
                studentId,
                null,
                null
        );
    }

    public record SettlementResult(
            long enrollmentId,
            long feeKindId,
            BigDecimal amount,
            BigDecimal remaining
    ) {}
}
