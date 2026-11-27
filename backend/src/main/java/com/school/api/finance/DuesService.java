package com.school.api.finance;

import com.school.api.common.NotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
public class DuesService {

    private static final BigDecimal ZERO = new BigDecimal("0.00");

    private final FinanceRepository repo;
    private final StudentPreviousBalanceRepository previousBalanceRepository;

    public DuesService(FinanceRepository repo,
                       StudentPreviousBalanceRepository previousBalanceRepository) {
        this.repo = repo;
        this.previousBalanceRepository = previousBalanceRepository;
    }

    @Transactional(readOnly = true)
    public FinanceResponse.Charge findCharge(long id) {
        return repo.findCharge(id)
                .orElseThrow(() ->
                        new NotFoundException("Fee charge not found"));
    }

    @Transactional(readOnly = true)
    public List<FinanceResponse.Charge> findCharges(
            long enrollmentId,
            LocalDate asOfDate) {

        requireEnrollment(enrollmentId);
        return repo.findCharges(enrollmentId, safeDate(asOfDate));
    }

    @Transactional(readOnly = true)
    public FinanceResponse.Payment findPayment(long id) {
        return repo.findPayment(id)
                .orElseThrow(() ->
                        new NotFoundException("Payment not found"));
    }

    @Transactional(readOnly = true)
    public List<FinanceResponse.Payment> findPayments(
            long enrollmentId,
            LocalDate asOfDate) {

        requireEnrollment(enrollmentId);
        return repo.findPayments(enrollmentId, safeDate(asOfDate));
    }

    @Transactional(readOnly = true)
    public FinanceResponse.DuesSummary calculateDues(
            long enrollmentId,
            LocalDate asOfDate) {

        FinanceResponse.EnrollmentInfo enrollment =
                requireEnrollment(enrollmentId);

        LocalDate date = safeDate(asOfDate);

        List<FinanceResponse.FeeKindBalance> balances =
                repo.findFeeKindBalances(enrollmentId, date);

        BigDecimal charges = balances.stream()
                .map(FinanceResponse.FeeKindBalance::totalCharges)
                .reduce(ZERO, BigDecimal::add);

        BigDecimal payments = balances.stream()
                .map(FinanceResponse.FeeKindBalance::totalPayments)
                .reduce(ZERO, BigDecimal::add);

        // Sum concession amounts recorded on individual payments
        BigDecimal paymentConcessions = repo.findPayments(enrollmentId, date).stream()
                .map(p -> p.concessionAmount() != null ? p.concessionAmount() : ZERO)
                .reduce(ZERO, BigDecimal::add);

        BigDecimal enrollmentConcession = money(enrollment.concessionAmount());
        BigDecimal concessionToApply = concessionToApply(enrollment, enrollmentConcession, date);

        BigDecimal concession = concessionToApply.add(paymentConcessions);

        BigDecimal balance = money(balances.stream()
                .map(FinanceResponse.FeeKindBalance::balance)
                .reduce(ZERO, BigDecimal::add)
                .subtract(concessionToApply));

        BigDecimal outstanding =
                balance.signum() > 0 ? balance : ZERO;

        BigDecimal advanceCredit =
                balance.signum() < 0 ? balance.abs() : ZERO;

        return new FinanceResponse.DuesSummary(
                enrollmentId,
                date,
                money(charges),
                money(payments),
                concession,
                balance,
                outstanding,
                advanceCredit,
                balances
        );
    }

    @Transactional(readOnly = true)
    public FinanceResponse.Statement findStatement(
            long enrollmentId,
            LocalDate asOfDate) {

        LocalDate date = safeDate(asOfDate);
        FinanceResponse.EnrollmentInfo enrollment =
                requireEnrollment(enrollmentId);

        BigDecimal previousAmount = previousBalanceRepository.findPreviousBalance(enrollment.studentId())
                .orElse(ZERO);
        BigDecimal previousPaid = previousBalanceRepository.findPaymentsTowardPreviousBalance(enrollment.studentId());
        BigDecimal previousRemaining = previousAmount.subtract(previousPaid).max(ZERO);

        return new FinanceResponse.Statement(
                enrollment,
                date,
                repo.findCharges(enrollmentId, date),
                repo.findPayments(enrollmentId, date),
                calculateDues(enrollmentId, date),
                new FinanceResponse.PreviousBalanceInfo(previousAmount, previousPaid, previousRemaining)
        );
    }

    private FinanceResponse.EnrollmentInfo requireEnrollment(
            long enrollmentId) {

        return repo.findEnrollment(enrollmentId)
                .orElseThrow(() ->
                        new NotFoundException("Enrollment not found"));
    }

    private LocalDate safeDate(LocalDate date) {
        return date == null ? LocalDate.now(ZoneId.of("Asia/Kolkata")) : date;
    }

    private BigDecimal money(BigDecimal value) {
        return value == null
                ? ZERO
                : value.setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal concessionToApply(
            FinanceResponse.EnrollmentInfo enrollment,
            BigDecimal enrollmentConcession,
            LocalDate date) {

        if (enrollmentConcession == null || enrollmentConcession.signum() <= 0) {
            return ZERO;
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

