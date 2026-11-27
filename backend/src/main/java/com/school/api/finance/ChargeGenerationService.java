package com.school.api.finance;

import com.school.api.common.BadRequestException;
import com.school.api.common.NotFoundException;
import com.school.api.security.audit.AuditService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.scheduling.annotation.Scheduled;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class ChargeGenerationService {

    private static final BigDecimal ZERO = new BigDecimal("0.00");

    private final FinanceRepository repo;
    private final AuditService auditService;

    public ChargeGenerationService(
            FinanceRepository repo,
            AuditService auditService) {

        this.repo = repo;
        this.auditService = auditService;
    }

    @Transactional
    public FinanceResponse.GenerateChargesResult generateCharges(
            FinanceRequest.GenerateCharges request) {

        FinanceRepository.AcademicYearData year = repo
                .findAcademicYear(request.academicYearId())
                .orElseThrow(() ->
                        new NotFoundException("Academic year not found"));

        FinanceRepository.FeeKindData feeKind = repo
                .findFeeKind(request.feeKindId())
                .orElseThrow(() ->
                        new NotFoundException("Fee kind not found"));

        if (!feeKind.isActive()) {
            throw new BadRequestException(
                    "The selected fee kind is inactive");
        }

        if (request.chargeType() == FinanceRequest.ChargeType.TRANSPORT
                && !"monthly".equals(feeKind.frequency())) {

            throw new BadRequestException(
                    "Transport charges require a monthly fee kind");
        }

        Period period = resolvePeriod(
                year,
                feeKind.frequency(),
                request.periodStart(),
                true
        );

        FinanceRequest.ProrationMethod proration =
                request.prorationMethod() == null
                        ? FinanceRequest.ProrationMethod.FULL_MONTH
                        : request.prorationMethod();

        if (request.chargeType()
                == FinanceRequest.ChargeType.FEE_STRUCTURE) {

            return generateStructureCharges(request, period);
        }

        return generateTransportCharges(
                request,
                period,
                proration
        );
    }

    /**
     * Daily billing catches up every elapsed recurring period in each
     * academic year. Charge references are period based, so reruns are safe.
     */
    @Scheduled(cron = "0 5 1 * * *", zone = "Asia/Kolkata")
    @Transactional
    public void generateDueRecurringCharges() {
        generateDueRecurringCharges(LocalDate.now(ZoneId.of("Asia/Kolkata")), null, null, null);
    }

    @Transactional
    public int generateDueRecurringChargesForEnrollment(long enrollmentId) {
        FinanceResponse.EnrollmentInfo enrollment = repo.findEnrollment(enrollmentId)
                .orElseThrow(() -> new NotFoundException("Enrollment not found"));
        LocalDate asOfDate = LocalDate.now(ZoneId.of("Asia/Kolkata"));
        // On-demand enrollment sync starts from the current period so students
        // in old academic years still get charged "now" instead of back-filling
        // ancient periods that predate the fee structure/route fare.
        LocalDate periodStartFrom = asOfDate.withDayOfMonth(1);
        return generateDueRecurringCharges(
                asOfDate, enrollment.academicYearId(), enrollmentId, periodStartFrom
        );
    }

    private int generateDueRecurringCharges(
            LocalDate asOfDate,
            Long onlyAcademicYearId,
            Long onlyEnrollmentId,
            LocalDate periodStartFrom) {
        List<FinanceRepository.AcademicYearData> years = onlyAcademicYearId == null
                ? repo.findAcademicYearsForBilling()
                : repo.findAcademicYear(onlyAcademicYearId).stream().toList();
        List<FinanceRepository.FeeKindData> feeKinds = repo.findActiveFeeKindsForBilling();
        int created = 0;

        for (FinanceRepository.AcademicYearData year : years) {
            if (year.startDate().isAfter(asOfDate)) continue;
            for (FinanceRepository.FeeKindData feeKind : feeKinds) {
                int intervalMonths = intervalMonths(feeKind.frequency());
                if ("one_time".equals(feeKind.frequency())) {
                    Period oneTimePeriod = new Period(year.startDate(), year.endDate());
                    FinanceRequest.GenerateCharges request = new FinanceRequest.GenerateCharges(
                            year.id(), feeKind.id(), FinanceRequest.ChargeType.FEE_STRUCTURE,
                            year.startDate(), null
                    );
                    created += generateStructureCharges(request, oneTimePeriod, onlyEnrollmentId).createdCount();
                    continue;
                }
                if (intervalMonths <= 0) continue;

                LocalDate effectiveStart =
                        periodStartFrom != null ? periodStartFrom : year.startDate();
                long elapsedMonths = ChronoUnit.MONTHS.between(
                        effectiveStart.withDayOfMonth(1),
                        asOfDate.withDayOfMonth(1)
                );
                long elapsedPeriods = elapsedMonths / intervalMonths;
                for (long periodIndex = 0; periodIndex <= elapsedPeriods; periodIndex++) {
                    LocalDate periodStart = effectiveStart.plusMonths(periodIndex * intervalMonths);
                    if (periodStart.isAfter(asOfDate)) break;
                    // Scheduled catch-up runs within the academic year; stop at year end.
                    // Per-enrollment sync starts from the current period, so it may be past year end.
                    if (periodStartFrom == null && periodStart.isAfter(year.endDate())) break;
                    Period period = resolvePeriod(year, feeKind.frequency(), periodStart, periodStartFrom == null);
                    FinanceRequest.GenerateCharges request = new FinanceRequest.GenerateCharges(
                            year.id(), feeKind.id(), FinanceRequest.ChargeType.FEE_STRUCTURE, periodStart, null
                    );
                    created += generateStructureCharges(request, period, onlyEnrollmentId).createdCount();
                    if ("monthly".equals(feeKind.frequency())) {
                        FinanceRequest.GenerateCharges transportRequest = new FinanceRequest.GenerateCharges(
                                year.id(), feeKind.id(), FinanceRequest.ChargeType.TRANSPORT, periodStart,
                                FinanceRequest.ProrationMethod.FULL_MONTH
                        );
                        created += generateTransportCharges(
                                transportRequest,
                                period,
                                FinanceRequest.ProrationMethod.FULL_MONTH,
                                onlyEnrollmentId
                        ).createdCount();
                    }
                }
            }
        }
        return created;
    }

    private int intervalMonths(String frequency) {
        return switch (frequency) {
            case "monthly" -> 1;
            case "quarterly" -> 3;
            case "yearly" -> 12;
            // One-time fees are posted once per academic year during enrollment sync.
            case "one_time" -> 0;
            default -> 0;
        };
    }

    private FinanceResponse.GenerateChargesResult generateStructureCharges(
            FinanceRequest.GenerateCharges request,
            Period period) {

        return generateStructureCharges(request, period, null);
    }

    private FinanceResponse.GenerateChargesResult generateStructureCharges(
            FinanceRequest.GenerateCharges request,
            Period period,
            Long onlyEnrollmentId) {

        List<FinanceRepository.StructureCandidate> candidates =
                repo.findStructureCandidates(
                        request.academicYearId(),
                        request.feeKindId(),
                        period.start(),
                        period.end(),
                        onlyEnrollmentId
                );

        String reference = chargeReference(
                request.academicYearId(),
                period.start(),
                request.chargeType()
        );

        int created = 0;
        int skipped = 0;

        BigDecimal total = ZERO;
        List<Long> ids = new ArrayList<>();

        for (FinanceRepository.StructureCandidate candidate : candidates) {

            BigDecimal amount = money(candidate.amount());

            if (amount.signum() <= 0) {
                skipped++;
                continue;
            }

            // Legacy enrollment sync posted one structure charge without a
            // billing-period reference. Treat it as this period's charge to
            // avoid double-billing during the transition.
            if (repo.hasChargeForEnrollmentInPeriod(
                    candidate.enrollmentId(),
                    request.feeKindId(),
                    period.start(),
                    period.end())) {
                skipped++;
                continue;
            }

            var inserted = repo.insertCharge(
                    candidate.enrollmentId(),
                    request.feeKindId(),
                    candidate.feeStructureId(),
                    null,
                    reference,
                    amount,
                    period.start(),
                    "Fee structure charge – billing period: "
                            + period.start() + " to " + period.end()
            );

            if (inserted.isPresent()) {

                long chargeId = inserted.get();

                recordChargeAudit(
                        chargeId,
                        candidate.enrollmentId(),
                        request.feeKindId(),
                        candidate.feeStructureId(),
                        null,
                        reference,
                        amount,
                        period.start(),
                        "Fee structure charge – billing period: "
                                + period.start() + " to " + period.end()
                );

                created++;
                ids.add(chargeId);
                total = total.add(amount);

            } else {
                skipped++;
            }
        }

        return new FinanceResponse.GenerateChargesResult(
                request.academicYearId(),
                request.feeKindId(),
                request.chargeType(),
                period.start(),
                period.end(),
                null,
                created,
                skipped,
                money(total),
                List.copyOf(ids)
        );
    }

    private FinanceResponse.GenerateChargesResult generateTransportCharges(
            FinanceRequest.GenerateCharges request,
            Period period,
            FinanceRequest.ProrationMethod proration) {

        return generateTransportCharges(request, period, proration, null);
    }

    private FinanceResponse.GenerateChargesResult generateTransportCharges(
            FinanceRequest.GenerateCharges request,
            Period period,
            FinanceRequest.ProrationMethod proration,
            Long onlyEnrollmentId) {

        List<FinanceRepository.TransportSegment> segments =
                repo.findTransportSegments(
                        request.academicYearId(),
                        period.start(),
                        period.end(),
                        request.feeKindId(),
                        onlyEnrollmentId
                );

        Map<Long, List<FinanceRepository.TransportSegment>> byEnrollment =
                new LinkedHashMap<>();

        for (FinanceRepository.TransportSegment segment : segments) {

            if (segment.routeFareId() == null
                    || segment.monthlyFare() == null) {

                throw new BadRequestException(
                        "A student has a route assignment without a route fare "
                                + "for the selected academic year. "
                                + "Configure the route fare first.");
            }

            byEnrollment.computeIfAbsent(
                    segment.enrollmentId(),
                    ignored -> new ArrayList<>()
            ).add(segment);
        }

        String reference = chargeReference(
                request.academicYearId(),
                period.start(),
                request.chargeType()
        );

        int created = 0;
        int skipped = 0;

        BigDecimal total = ZERO;
        List<Long> ids = new ArrayList<>();

        long periodDays = ChronoUnit.DAYS.between(
                period.start(),
                period.end()
        ) + 1;

        for (Map.Entry<Long, List<FinanceRepository.TransportSegment>> entry
                : byEnrollment.entrySet()) {

            List<FinanceRepository.TransportSegment> studentSegments =
                    entry.getValue();

            studentSegments.sort(
                    Comparator.comparing(
                            FinanceRepository.TransportSegment::segmentStart
                    )
            );

            FinanceRepository.TransportSegment latest =
                    studentSegments.get(studentSegments.size() - 1);

            BigDecimal amount;

            if (proration == FinanceRequest.ProrationMethod.FULL_MONTH) {
                amount = money(latest.monthlyFare());
            } else {
                BigDecimal prorated = ZERO;

                for (FinanceRepository.TransportSegment segment
                        : studentSegments) {

                    long usedDays = ChronoUnit.DAYS.between(
                            segment.segmentStart(),
                            segment.segmentEnd()
                    ) + 1;

                    BigDecimal segmentAmount =
                            segment.monthlyFare()
                                    .multiply(BigDecimal.valueOf(usedDays))
                                    .divide(
                                            BigDecimal.valueOf(periodDays),
                                            2,
                                            RoundingMode.HALF_UP
                                    );

                    prorated = prorated.add(segmentAmount);
                }

                amount = money(prorated);
            }

            if (amount.signum() <= 0) {
                skipped++;
                continue;
            }

            if (repo.hasChargeForEnrollmentInPeriod(
                    entry.getKey(),
                    request.feeKindId(),
                    period.start(),
                    period.end())) {
                skipped++;
                continue;
            }

            String routeDetails = studentSegments.stream()
                    .map(segment ->
                            "route " + segment.routeId()
                                    + ", fare " + segment.monthlyFare()
                                    + ", from " + segment.segmentStart()
                                    + " to " + segment.segmentEnd()
                    )
                    .reduce((first, second) ->
                            first + "; " + second)
                    .orElse("No route details");

            String remarks =
                    "Transport charge – "
                            + routeDetails
                            + "; period " + period.start()
                            + " to " + period.end();

            var inserted = repo.insertCharge(
                    entry.getKey(),
                    request.feeKindId(),
                    null,
                    latest.routeFareId(),
                    reference,
                    amount,
                    period.start(),
                    remarks
            );

            if (inserted.isPresent()) {

                long chargeId = inserted.get();

                recordChargeAudit(
                        chargeId,
                        entry.getKey(),
                        request.feeKindId(),
                        null,
                        latest.routeFareId(),
                        reference,
                        amount,
                        period.start(),
                        remarks
                );

                created++;
                ids.add(chargeId);
                total = total.add(amount);

            } else {
                skipped++;
            }
        }

        return new FinanceResponse.GenerateChargesResult(
                request.academicYearId(),
                request.feeKindId(),
                request.chargeType(),
                period.start(),
                period.end(),
                proration,
                created,
                skipped,
                money(total),
                List.copyOf(ids)
        );
    }

    private Period resolvePeriod(
            FinanceRepository.AcademicYearData year,
            String frequency,
            LocalDate requestedStart,
            boolean respectYearEnd) {

        if (requestedStart.isBefore(year.startDate())
                || (respectYearEnd && requestedStart.isAfter(year.endDate()))) {

            throw new BadRequestException(
                    "The requested billing period must fall "
                            + "inside the academic year");
        }

        int intervalMonths;

        switch (frequency) {
            case "monthly" -> intervalMonths = 1;
            case "quarterly" -> intervalMonths = 3;
            case "yearly", "one_time" -> intervalMonths = 12;
            default -> throw new BadRequestException(
                    "Unsupported fee frequency: " + frequency);
        }

        long monthsFromStart = ChronoUnit.MONTHS.between(
                year.startDate().withDayOfMonth(1),
                requestedStart.withDayOfMonth(1)
        );

        if (monthsFromStart < 0
                || monthsFromStart % intervalMonths != 0) {

            throw new BadRequestException(
                    "The billing period must begin at an "
                            + "academic-year frequency boundary");
        }

        LocalDate expectedStart =
                year.startDate().plusMonths(monthsFromStart);

        if (!expectedStart.equals(requestedStart)) {
            throw new BadRequestException(
                    "Period start must align with the academic-year "
                            + "start date and fee frequency");
        }

        if (("yearly".equals(frequency)
                || "one_time".equals(frequency))
                && !requestedStart.equals(year.startDate())) {

            throw new BadRequestException(
                    "Yearly and one-time charges must start "
                            + "on the academic-year start date");
        }

        LocalDate nextPeriod = requestedStart.plusMonths(intervalMonths);
        LocalDate periodEnd = nextPeriod.minusDays(1);

        if (respectYearEnd && periodEnd.isAfter(year.endDate())) {
            periodEnd = year.endDate();
        }

        return new Period(requestedStart, periodEnd);
    }

    private String chargeReference(
            long academicYearId,
            LocalDate periodStart,
            FinanceRequest.ChargeType type) {

        String prefix =
                type == FinanceRequest.ChargeType.TRANSPORT ? "TR" : "FS";

        return prefix
                + "-AY" + academicYearId
                + "-" + periodStart.toString().replace("-", "");
    }

    private void recordChargeAudit(
            long chargeId,
            long enrollmentId,
            long feeKindId,
            Long feeStructureId,
            Long routeFareId,
            String chargeReference,
            BigDecimal amount,
            LocalDate chargeDate,
            String remarks) {

        String newValues = """
                {
                    "enrollment_id": %d,
                    "fee_kind_id": %d,
                    "fee_structure_id": %s,
                    "route_fare_id": %s,
                    "charge_reference": %s,
                    "amount": %s,
                    "charge_date": %s,
                    "remarks": %s
                }
                """.formatted(
                enrollmentId,
                feeKindId,
                jsonNumber(feeStructureId),
                jsonNumber(routeFareId),
                jsonString(chargeReference),
                amount.toPlainString(),
                jsonString(chargeDate.toString()),
                jsonString(remarks)
        );

        auditService.record(
                "INSERT",
                "fee_charge",
                chargeId,
                null,
                newValues
        );
    }

    private String jsonNumber(Long value) {
        return value == null ? "null" : value.toString();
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

    private BigDecimal money(BigDecimal value) {
        return value == null
                ? ZERO
                : value.setScale(2, RoundingMode.HALF_UP);
    }

    private record Period(
            LocalDate start,
            LocalDate end
    ) {}
}
