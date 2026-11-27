
package com.school.api.finance;

import com.school.api.common.BadRequestException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@Service
public class FinanceService {

    private final ChargeGenerationService chargeGenerationService;
    private final PaymentService paymentService;
    private final DuesService duesService;
    private final FinanceRepository financeRepository;

    public FinanceService(
            ChargeGenerationService chargeGenerationService,
            PaymentService paymentService,
            DuesService duesService,
            FinanceRepository financeRepository) {

        this.chargeGenerationService = chargeGenerationService;
        this.paymentService = paymentService;
        this.duesService = duesService;
        this.financeRepository = financeRepository;
    }

    @Transactional
    public FinanceResponse.GenerateChargesResult generateCharges(
            FinanceRequest.GenerateCharges request) {

        return chargeGenerationService.generateCharges(request);
    }

    @Transactional
    public FinanceResponse.Payment createPayment(
            FinanceRequest.CreatePayment request) {

        return paymentService.createPayment(request);
    }

    @Transactional
    public FinanceResponse.Reversal reversePayment(
            long paymentId,
            FinanceRequest.ReversePayment request,
            long reversedByUserId) {

        return paymentService.reversePayment(paymentId, request, reversedByUserId);
    }

    @Transactional(readOnly = true)
    public FinanceResponse.Charge findCharge(long id) {
        return duesService.findCharge(id);
    }

    @Transactional(readOnly = true)
    public List<FinanceResponse.Charge> findCharges(
            long enrollmentId,
            LocalDate asOfDate) {

        return duesService.findCharges(enrollmentId, asOfDate);
    }

    @Transactional(readOnly = true)
    public FinanceResponse.Payment findPayment(long id) {
        return paymentService.findPayment(id);
    }

    @Transactional(readOnly = true)
    public List<FinanceResponse.Payment> findPayments(
            long enrollmentId,
            LocalDate asOfDate) {

        return paymentService.findPayments(enrollmentId, asOfDate);
    }

    @Transactional(readOnly = true)
    public FinanceResponse.DuesSummary calculateDues(
            long enrollmentId,
            LocalDate asOfDate) {

        return duesService.calculateDues(enrollmentId, asOfDate);
    }

    @Transactional(readOnly = true)
    public FinanceResponse.Statement findStatement(
            long enrollmentId,
            LocalDate asOfDate) {

        return duesService.findStatement(enrollmentId, asOfDate);
    }

    @Transactional
    public FinanceResponse.DashboardSummary findDashboardSummary() {
        chargeGenerationService.generateDueRecurringCharges();
        FinanceResponse.DashboardSummary base = financeRepository.findDashboardSummary();
        BigDecimal previousBalanceOutstanding = base.previousBalanceOutstanding();
        BigDecimal outstandingWithPrevious = base.outstandingDues().add(previousBalanceOutstanding);
        return new FinanceResponse.DashboardSummary(
                base.activeEnrollments(),
                base.totalCharges(),
                base.totalPayments(),
                base.totalConcessions(),
                outstandingWithPrevious,
                base.collectionRate(),
                previousBalanceOutstanding
        );
    }

    @Transactional(readOnly = true)
    public FinanceResponse.DashboardBreakdown findDashboardBreakdown(String metric) {
        validateMetric(metric);
        List<FinanceResponse.DashboardLineItem> items = "previous_balance".equals(metric)
                ? financeRepository.findPreviousBalanceBreakdown(null)
                : financeRepository.findDashboardBreakdown(metric);
        return buildBreakdown(metric, items);
    }

    @Transactional(readOnly = true)
    public FinanceResponse.DashboardBreakdown findDashboardBreakdown(
            String metric,
            Integer academicYearId) {

        validateMetric(metric);
        List<FinanceResponse.DashboardLineItem> items = "previous_balance".equals(metric)
                ? financeRepository.findPreviousBalanceBreakdown(academicYearId)
                : financeRepository.findDashboardBreakdown(metric, academicYearId);
        return buildBreakdown(metric, items);
    }

    private void validateMetric(String metric) {
        Set<String> allowed = Set.of("charges", "payments", "concessions", "outstanding", "previous_balance");
        if (!allowed.contains(metric)) {
            throw new BadRequestException("Invalid metric: " + metric);
        }
    }

    private FinanceResponse.DashboardBreakdown buildBreakdown(
            String metric,
            List<FinanceResponse.DashboardLineItem> items) {

        BigDecimal total = items.stream()
                .map(FinanceResponse.DashboardLineItem::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        String label = switch (metric) {
            case "charges" -> "Total charges";
            case "payments" -> "Collected";
            case "concessions" -> "Concessions";
            case "outstanding" -> "Outstanding";
            case "previous_balance" -> "Previous balance";
            default -> metric;
        };

        return new FinanceResponse.DashboardBreakdown(metric, label, total, items);
    }
}

