package com.school.api.finance;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public class FinanceRepository {

    private final JdbcClient jdbc;

    public FinanceRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public record AcademicYearData(
            long id,
            LocalDate startDate,
            LocalDate endDate
    ) {}

    public record FeeKindData(
            long id,
            String name,
            String frequency,
            boolean isActive
    ) {}

    public record StructureCandidate(
            long enrollmentId,
            long feeStructureId,
            BigDecimal amount
    ) {}

    public record TransportSegment(
            long enrollmentId,
            Long routeFareId,
            BigDecimal monthlyFare,
            LocalDate segmentStart,
            LocalDate segmentEnd,
            long routeId
    ) {}

    public Optional<AcademicYearData> findAcademicYear(long id) {

        return jdbc.sql("""
                SELECT
                    id,
                    start_date AS "startDate",
                    end_date AS "endDate"
                FROM academic_year
                WHERE id = :id
                """)
                .param("id", id)
                .query(AcademicYearData.class)
                .optional();
    }

    public List<Long> findActiveEnrollmentIdsForClass(
            long classId,
            long academicYearId) {

        return jdbc.sql("""
                SELECT id
                FROM enrollment
                WHERE class_id = :classId
                  AND academic_year_id = :academicYearId
                  AND status = 'ACTIVE'
                ORDER BY id
                """)
                .param("classId", classId)
                .param("academicYearId", academicYearId)
                .query(Long.class)
                .list();
    }

    public Optional<FeeKindData> findFeeKind(long id) {

        return jdbc.sql("""
                SELECT
                    id,
                    name,
                    frequency,
                    is_active AS "isActive"
                FROM fee_kind
                WHERE id = :id
                  AND is_deleted = false
                """)
                .param("id", id)
                .query(FeeKindData.class)
                .optional();
    }

    public FinanceResponse.DashboardSummary findDashboardSummary() {
        return jdbc.sql("""
                WITH reversal_totals AS (
                    SELECT payment_id, SUM(amount) AS amount
                    FROM payment_reversal
                    GROUP BY payment_id
                ),
                charge_totals AS (
                    SELECT fc.enrollment_id, SUM(fc.amount) AS amount
                    FROM fee_charge fc
                    JOIN fee_kind fk ON fk.id = fc.fee_kind_id AND fk.is_deleted = false
                    GROUP BY enrollment_id
                ),
                payment_totals AS (
                    SELECT fp.enrollment_id,
                           SUM(fp.amount - COALESCE(rt.amount, 0)) AS amount
                    FROM fee_payment fp
                    JOIN fee_kind fk ON fk.id = fp.fee_kind_id AND fk.is_deleted = false
                    LEFT JOIN reversal_totals rt ON rt.payment_id = fp.id
                    WHERE fp.fee_kind_id IS DISTINCT FROM (
                        SELECT id FROM fee_kind
                        WHERE lower(trim(name)) = 'previous balance'
                        LIMIT 1
                    )
                    GROUP BY fp.enrollment_id
                ),
                payment_concessions AS (
                    SELECT fp.enrollment_id, SUM(COALESCE(fp.concession_amount, 0)) AS amount
                    FROM fee_payment fp
                    JOIN fee_kind fk ON fk.id = fp.fee_kind_id AND fk.is_deleted = false
                    WHERE fp.fee_kind_id IS DISTINCT FROM (
                        SELECT id FROM fee_kind
                        WHERE lower(trim(name)) = 'previous balance'
                        LIMIT 1
                    )
                    GROUP BY fp.enrollment_id
                ),
                enrollment_totals AS (
                    SELECT e.id,
                           COALESCE(ct.amount, 0) AS charges,
                           COALESCE(pt.amount, 0) AS payments,
                           COALESCE(pc.amount, 0) AS payment_concessions,
                           COALESCE(e.concession_amount, 0) AS enrollment_concession
                    FROM enrollment e
                    LEFT JOIN charge_totals ct ON ct.enrollment_id = e.id
                    LEFT JOIN payment_totals pt ON pt.enrollment_id = e.id
                    LEFT JOIN payment_concessions pc ON pc.enrollment_id = e.id
                    WHERE e.status IN ('ACTIVE', 'DISCONTINUED', 'CLOSED')
                )
                SELECT
                    COALESCE((
                        SELECT COUNT(*)
                        FROM enrollment
                        WHERE status = 'ACTIVE'
                    ), 0) AS "activeEnrollments",

                    COALESCE((SELECT SUM(charges) FROM enrollment_totals), 0) AS "totalCharges",

                    COALESCE((SELECT SUM(payments) FROM enrollment_totals), 0) AS "totalPayments",

                    COALESCE((
                        SELECT SUM(payment_concessions + enrollment_concession)
                        FROM enrollment_totals
                    ), 0) AS "totalConcessions",

                    COALESCE((
                        SELECT SUM(GREATEST(
                            charges - payments - payment_concessions - enrollment_concession,
                            0
                        ))
                        FROM enrollment_totals
                    ), 0) AS "outstandingDues",

                    CASE
                        WHEN COALESCE((SELECT SUM(charges) FROM enrollment_totals), 0) = 0 THEN 0
                        ELSE ROUND(
                            LEAST(
                                COALESCE((SELECT SUM(charges) FROM enrollment_totals), 0),
                                COALESCE((SELECT SUM(payments + payment_concessions + enrollment_concession) FROM enrollment_totals), 0)
                            ) * 100.0 / COALESCE((SELECT SUM(charges) FROM enrollment_totals), 0),
                            2
                        )
                    END AS "collectionRate",

                    COALESCE((
                        SELECT SUM(pb.outstanding)
                        FROM (
                            SELECT spb.student_id,
                                   COALESCE(spb.amount - COALESCE((
                                       SELECT SUM(fp.amount - COALESCE(pr.amount, 0))
                                       FROM fee_payment fp
                                       JOIN enrollment e ON e.id = fp.enrollment_id
                                       LEFT JOIN (
                                           SELECT payment_id, SUM(amount) AS amount
                                           FROM payment_reversal
                                           GROUP BY payment_id
                                       ) pr ON pr.payment_id = fp.id
                                       WHERE e.student_id = spb.student_id
                                         AND fp.fee_kind_id = (
                                             SELECT id FROM fee_kind
                                             WHERE lower(trim(name)) = 'previous balance'
                                             LIMIT 1
                                         )
                                   ), 0), 0) AS outstanding
                            FROM student_previous_balance spb
                        ) pb
                    ), 0) AS "previousBalanceOutstanding"
                """)
                .query(FinanceResponse.DashboardSummary.class)
                .single();
    }

    public List<FinanceResponse.DashboardLineItem> findDashboardBreakdown(String metric) {
        return jdbc.sql("""
                WITH reversal_totals AS (
                    SELECT payment_id, SUM(amount) AS amount
                    FROM payment_reversal
                    GROUP BY payment_id
                ),
                charge_totals AS (
                    SELECT fc.enrollment_id, SUM(fc.amount) AS amount
                    FROM fee_charge fc
                    JOIN fee_kind fk ON fk.id = fc.fee_kind_id AND fk.is_deleted = false
                    GROUP BY enrollment_id
                ),
                payment_totals AS (
                    SELECT fp.enrollment_id,
                           SUM(fp.amount - COALESCE(rt.amount, 0)) AS amount
                    FROM fee_payment fp
                    JOIN fee_kind fk ON fk.id = fp.fee_kind_id AND fk.is_deleted = false
                    LEFT JOIN reversal_totals rt ON rt.payment_id = fp.id
                    WHERE fp.fee_kind_id IS DISTINCT FROM (
                        SELECT id FROM fee_kind
                        WHERE lower(trim(name)) = 'previous balance'
                        LIMIT 1
                    )
                    GROUP BY fp.enrollment_id
                ),
                payment_concessions AS (
                    SELECT fp.enrollment_id, SUM(COALESCE(fp.concession_amount, 0)) AS amount
                    FROM fee_payment fp
                    JOIN fee_kind fk ON fk.id = fp.fee_kind_id AND fk.is_deleted = false
                    WHERE fp.fee_kind_id IS DISTINCT FROM (
                        SELECT id FROM fee_kind
                        WHERE lower(trim(name)) = 'previous balance'
                        LIMIT 1
                    )
                    GROUP BY fp.enrollment_id
                ),
                enrollment_totals AS (
    SELECT e.id,
           e.student_id,
           e.class_id,
           e.academic_year_id,
           e.status AS status,
           COALESCE(ct.amount, 0) AS charges,
           COALESCE(pt.amount, 0) AS payments,
           COALESCE(pc.amount, 0) AS payment_concessions,
           COALESCE(e.concession_amount, 0) AS enrollment_concession
    FROM enrollment e
    LEFT JOIN charge_totals ct ON ct.enrollment_id = e.id
    LEFT JOIN payment_totals pt ON pt.enrollment_id = e.id
    LEFT JOIN payment_concessions pc ON pc.enrollment_id = e.id
    WHERE e.status IN ('ACTIVE', 'DISCONTINUED', 'CLOSED')
)
                SELECT
                    et.id AS "enrollmentId",
                    s.name AS "studentName",
                    s.admission_number AS "admissionNumber",
                    c.grade AS grade,
                    c.section AS section,
                    ay.name AS "academicYearName",
                    et.status AS "status",
                    CASE :metric
                        WHEN 'charges' THEN et.charges
                        WHEN 'payments' THEN et.payments
                        WHEN 'concessions' THEN et.payment_concessions + et.enrollment_concession
                        WHEN 'outstanding' THEN GREATEST(et.charges - et.payments - et.payment_concessions - et.enrollment_concession, 0)
                    END AS "amount"
                FROM enrollment_totals et
                JOIN student s ON s.id = et.student_id
                JOIN class c ON c.id = et.class_id
                JOIN academic_year ay ON ay.id = et.academic_year_id
                WHERE CASE :metric
                            WHEN 'charges' THEN et.charges
                            WHEN 'payments' THEN et.payments
                            WHEN 'concessions' THEN et.payment_concessions + et.enrollment_concession
                            WHEN 'outstanding' THEN GREATEST(et.charges - et.payments - et.payment_concessions - et.enrollment_concession, 0)
                        END > 0
                ORDER BY amount DESC, et.id
                """)
                .param("metric", metric)
                .query(FinanceResponse.DashboardLineItem.class)
                .list();
    }

    public List<FinanceResponse.DashboardLineItem> findDashboardBreakdown(
            String metric,
            Integer academicYearId) {

        String yearFilter = academicYearId != null
            ? " AND e.academic_year_id = :academicYearId"
            : "";

        var spec = jdbc.sql("""
                WITH reversal_totals AS (
                    SELECT payment_id, SUM(amount) AS amount
                    FROM payment_reversal
                    GROUP BY payment_id
                ),
                charge_totals AS (
                    SELECT fc.enrollment_id, SUM(fc.amount) AS amount
                    FROM fee_charge fc
                    JOIN fee_kind fk ON fk.id = fc.fee_kind_id AND fk.is_deleted = false
                    GROUP BY enrollment_id
                ),
                payment_totals AS (
                    SELECT fp.enrollment_id,
                           SUM(fp.amount - COALESCE(rt.amount, 0)) AS amount
                    FROM fee_payment fp
                    JOIN fee_kind fk ON fk.id = fp.fee_kind_id AND fk.is_deleted = false
                    LEFT JOIN reversal_totals rt ON rt.payment_id = fp.id
                    WHERE fp.fee_kind_id IS DISTINCT FROM (
                        SELECT id FROM fee_kind
                        WHERE lower(trim(name)) = 'previous balance'
                        LIMIT 1
                    )
                    GROUP BY fp.enrollment_id
                ),
                payment_concessions AS (
                    SELECT fp.enrollment_id, SUM(COALESCE(fp.concession_amount, 0)) AS amount
                    FROM fee_payment fp
                    JOIN fee_kind fk ON fk.id = fp.fee_kind_id AND fk.is_deleted = false
                    WHERE fp.fee_kind_id IS DISTINCT FROM (
                        SELECT id FROM fee_kind
                        WHERE lower(trim(name)) = 'previous balance'
                        LIMIT 1
                    )
                    GROUP BY fp.enrollment_id
                ),
                enrollment_totals AS (
                    SELECT e.id,
                           e.student_id,
                           e.class_id,
                           e.academic_year_id,
                           e.status AS status,
                           COALESCE(ct.amount, 0) AS charges,
                           COALESCE(pt.amount, 0) AS payments,
                           COALESCE(pc.amount, 0) AS payment_concessions,
                           COALESCE(e.concession_amount, 0) AS enrollment_concession
                    FROM enrollment e
                    LEFT JOIN charge_totals ct ON ct.enrollment_id = e.id
                    LEFT JOIN payment_totals pt ON pt.enrollment_id = e.id
                    LEFT JOIN payment_concessions pc ON pc.enrollment_id = e.id
                    WHERE e.status IN ('ACTIVE', 'DISCONTINUED', 'CLOSED')%s
                )
                SELECT
                    et.id AS "enrollmentId",
                    s.name AS "studentName",
                    s.admission_number AS "admissionNumber",
                    c.grade AS grade,
                    c.section AS section,
                    ay.name AS "academicYearName",
                    et.status AS "status",
                    CASE :metric
                        WHEN 'charges' THEN et.charges
                        WHEN 'payments' THEN et.payments
                        WHEN 'concessions' THEN et.payment_concessions + et.enrollment_concession
                        WHEN 'outstanding' THEN GREATEST(et.charges - et.payments - et.payment_concessions - et.enrollment_concession, 0)
                    END AS "amount"
                FROM enrollment_totals et
                JOIN student s ON s.id = et.student_id
                JOIN class c ON c.id = et.class_id
                JOIN academic_year ay ON ay.id = et.academic_year_id
                WHERE CASE :metric
                            WHEN 'charges' THEN et.charges
                            WHEN 'payments' THEN et.payments
                            WHEN 'concessions' THEN et.payment_concessions + et.enrollment_concession
                            WHEN 'outstanding' THEN GREATEST(et.charges - et.payments - et.payment_concessions - et.enrollment_concession, 0)
                        END > 0
                ORDER BY amount DESC, et.id
                """.replace("%s", yearFilter))
                .param("metric", metric);

        if (academicYearId != null) {
            spec = spec.param("academicYearId", academicYearId);
        }

        return spec.query(FinanceResponse.DashboardLineItem.class)
                .list();
    }

    public List<FinanceResponse.DashboardLineItem> findPreviousBalanceBreakdown(
            Integer academicYearId) {

        String yearFilter = academicYearId != null
            ? " AND e.academic_year_id = :academicYearId"
            : "";

        var spec = jdbc.sql("""
                SELECT
                    e.enrollment_id AS "enrollmentId",
                    s.name AS "studentName",
                    s.admission_number AS "admissionNumber",
                    c.grade AS grade,
                    c.section AS section,
                    ay.name AS "academicYearName",
                    e.enrollment_status AS "status",
                    GREATEST(spb.amount - COALESCE(pb.paid, 0), 0) AS "amount"
                FROM student_previous_balance spb
                JOIN student s ON s.id = spb.student_id
                JOIN LATERAL (
                    SELECT en.id AS enrollment_id,
                           en.class_id,
                           en.academic_year_id,
                           en.status AS enrollment_status
                    FROM enrollment en
                    WHERE en.student_id = spb.student_id
                    ORDER BY (en.status = 'ACTIVE') DESC, en.created_at DESC
                    LIMIT 1
                ) e ON true
                JOIN class c ON c.id = e.class_id
                JOIN academic_year ay ON ay.id = e.academic_year_id
                LEFT JOIN LATERAL (
                    SELECT SUM(fp.amount - COALESCE(pr.amount, 0)) AS paid
                    FROM fee_payment fp
                    LEFT JOIN (
                        SELECT payment_id, SUM(amount) AS amount
                        FROM payment_reversal
                        GROUP BY payment_id
                    ) pr ON pr.payment_id = fp.id
                    WHERE fp.fee_kind_id = (
                        SELECT id FROM fee_kind
                        WHERE lower(trim(name)) = 'previous balance'
                        LIMIT 1
                    )
                      AND fp.enrollment_id IN (
                          SELECT en2.id FROM enrollment en2 WHERE en2.student_id = spb.student_id
                      )
                ) pb ON true
                WHERE GREATEST(spb.amount - COALESCE(pb.paid, 0), 0) > 0%s
                ORDER BY "amount" DESC, s.name
                """.replace("%s", yearFilter));

        if (academicYearId != null) {
            spec = spec.param("academicYearId", academicYearId);
        }

        return spec.query(FinanceResponse.DashboardLineItem.class).list();
    }

    // ---------------------------------------------------------
    // FEE STRUCTURE CHARGE GENERATION
    // ---------------------------------------------------------

    public List<StructureCandidate> findStructureCandidates(
            long academicYearId,
            long feeKindId,
            LocalDate periodStart) {

        return findStructureCandidates(academicYearId, feeKindId, periodStart, null, null);
    }

    public List<StructureCandidate> findStructureCandidates(
            long academicYearId,
            long feeKindId,
            LocalDate periodStart,
            LocalDate periodEnd,
            Long enrollmentId) {

        return jdbc.sql("""
                SELECT
                    e.id AS "enrollmentId",
                    fs.id AS "feeStructureId",

                    COALESCE(
                        (
                            SELECT h.new_amount
                            FROM fee_structure_history h
                            WHERE h.fee_structure_id = fs.id
                              AND h.effective_date <= :periodStart
                            ORDER BY
                                h.effective_date DESC,
                                h.created_at DESC
                            LIMIT 1
                        ),
                        (
                            SELECT h.old_amount
                            FROM fee_structure_history h
                            WHERE h.fee_structure_id = fs.id
                              AND h.effective_date > :periodStart
                            ORDER BY
                                h.effective_date ASC,
                                h.created_at ASC
                            LIMIT 1
                        ),
                        fs.amount
                    ) AS amount

                FROM enrollment e

                JOIN fee_structure fs
                  ON fs.class_id = e.class_id
                 AND fs.academic_year_id = e.academic_year_id
                 AND fs.fee_kind_id = :feeKindId

                JOIN student s
                  ON s.id = e.student_id

                LEFT JOIN enrollment_discontinuation d
                  ON d.enrollment_id = e.id

                WHERE e.academic_year_id = :academicYearId
                  AND (CAST(:enrollmentId AS BIGINT) IS NULL OR e.id = CAST(:enrollmentId AS BIGINT))
                  AND (CAST(:periodEnd AS DATE) IS NULL OR fs.created_at::date <= CAST(:periodEnd AS DATE))
                  AND (CAST(:periodEnd AS DATE) IS NULL OR s.date_of_admission <= CAST(:periodEnd AS DATE))
                  AND (CAST(:periodEnd AS DATE) IS NULL OR e.created_at::date <= CAST(:periodEnd AS DATE))
                  AND (
                        e.status = 'ACTIVE'
                        OR d.discontinuation_date >= :periodStart
                  )

                ORDER BY e.id
                """)
                .param("academicYearId", academicYearId)
                .param("feeKindId", feeKindId)
                .param("periodStart", periodStart)
                .param("periodEnd", periodEnd)
                .param("enrollmentId", enrollmentId)
                .query(StructureCandidate.class)
                .list();
    }

    public List<AcademicYearData> findAcademicYearsForBilling() {
        return jdbc.sql("""
                SELECT id, start_date AS "startDate", end_date AS "endDate"
                FROM academic_year
                ORDER BY start_date
                """)
                .query(AcademicYearData.class)
                .list();
    }

    public List<FeeKindData> findActiveFeeKindsForBilling() {
        return jdbc.sql("""
                SELECT id, name, frequency, is_active AS "isActive"
                FROM fee_kind
                WHERE is_active = true
                  AND is_deleted = false
                ORDER BY id
                """)
                .query(FeeKindData.class)
                .list();
    }

    // ---------------------------------------------------------
    // TRANSPORT CHARGE GENERATION
    // ---------------------------------------------------------

    public List<TransportSegment> findTransportSegments(
            long academicYearId,
            LocalDate periodStart,
            LocalDate periodEnd) {
        return findTransportSegments(academicYearId, periodStart, periodEnd, null, null);
    }

    public List<TransportSegment> findTransportSegments(
            long academicYearId,
            LocalDate periodStart,
            LocalDate periodEnd,
            Long feeKindId,
            Long enrollmentId) {

        return jdbc.sql("""
                SELECT
                    sr.enrollment_id AS "enrollmentId",

                    rf.id AS "routeFareId",

                    CASE
                        WHEN rf.id IS NULL THEN NULL
                        ELSE COALESCE(
                            (
                                SELECT h.new_amount
                                FROM route_fare_history h
                                WHERE h.route_fare_id = rf.id
                                  AND h.effective_date <=
                                      GREATEST(sr.start_date, :periodStart)
                                ORDER BY
                                    h.effective_date DESC,
                                    h.created_at DESC
                                LIMIT 1
                            ),
                            (
                                SELECT h.old_amount
                                FROM route_fare_history h
                                WHERE h.route_fare_id = rf.id
                                  AND h.effective_date >
                                      GREATEST(sr.start_date, :periodStart)
                                ORDER BY
                                    h.effective_date ASC,
                                    h.created_at ASC
                                LIMIT 1
                            ),
                            rf.monthly_fare
                        )
                    END AS "monthlyFare",

                    GREATEST(
                        sr.start_date,
                        :periodStart
                    ) AS "segmentStart",

                    LEAST(
                        COALESCE(sr.end_date, :periodEnd),
                        :periodEnd,
                        COALESCE(d.discontinuation_date, :periodEnd)
                    ) AS "segmentEnd",

                    sr.route_id AS "routeId"

                FROM student_route sr

                JOIN enrollment e
                  ON e.id = sr.enrollment_id

                LEFT JOIN enrollment_discontinuation d
                  ON d.enrollment_id = e.id

                LEFT JOIN route_fare rf
                  ON rf.route_id = sr.route_id
                 AND rf.academic_year_id = e.academic_year_id
                 AND rf.created_at::date <= :periodEnd

                WHERE e.academic_year_id = :academicYearId
                  AND (CAST(:feeKindId AS BIGINT) IS NULL OR rf.fee_kind_id = CAST(:feeKindId AS BIGINT))
                  AND (CAST(:enrollmentId AS BIGINT) IS NULL OR e.id = CAST(:enrollmentId AS BIGINT))

                  AND (
                        e.status = 'ACTIVE'
                        OR d.discontinuation_date >= :periodStart
                  )

                  AND GREATEST(
                        sr.start_date,
                        :periodStart
                  ) <= LEAST(
                        COALESCE(sr.end_date, :periodEnd),
                        :periodEnd,
                        COALESCE(d.discontinuation_date, :periodEnd)
                  )

                ORDER BY
                    sr.enrollment_id,
                    "segmentStart",
                    sr.id
                """)
                .param("academicYearId", academicYearId)
                .param("periodStart", periodStart)
                .param("periodEnd", periodEnd)
                .param("feeKindId", feeKindId)
                .param("enrollmentId", enrollmentId)
                .query(TransportSegment.class)
                .list();
    }

    // ---------------------------------------------------------
    // INSERT CHARGE
    // ---------------------------------------------------------

    public Optional<Long> insertCharge(
            long enrollmentId,
            long feeKindId,
            Long feeStructureId,
            Long routeFareId,
            String chargeReference,
            BigDecimal amount,
            LocalDate chargeDate,
            String remarks) {

        return jdbc.sql("""
                INSERT INTO fee_charge (
                    enrollment_id,
                    fee_kind_id,
                    fee_structure_id,
                    route_fare_id,
                    charge_reference,
                    amount,
                    charge_date,
                    remarks
                )
                VALUES (
                    :enrollmentId,
                    :feeKindId,
                    :feeStructureId,
                    :routeFareId,
                    :chargeReference,
                    :amount,
                    :chargeDate,
                    :remarks
                )
                ON CONFLICT (
                    enrollment_id,
                    fee_kind_id,
                    charge_reference
                )
                DO NOTHING
                RETURNING id
                """)
                .param("enrollmentId", enrollmentId)
                .param("feeKindId", feeKindId)
                .param("feeStructureId", feeStructureId)
                .param("routeFareId", routeFareId)
                .param("chargeReference", chargeReference)
                .param("amount", amount)
                .param("chargeDate", chargeDate)
                .param("remarks", remarks)
                .query(Long.class)
                .optional();
    }

    public int updateChargesForFeeStructure(long feeStructureId, BigDecimal amount) {
        return jdbc.sql("""
                UPDATE fee_charge
                SET amount = :amount
                WHERE fee_structure_id = :feeStructureId
                """)
                .param("amount", amount)
                .param("feeStructureId", feeStructureId)
                .update();
    }

    public boolean hasChargeForFeeStructureInPeriod(
            long enrollmentId,
            long feeKindId,
            long feeStructureId,
            LocalDate periodStart,
            LocalDate periodEnd) {
        return Boolean.TRUE.equals(jdbc.sql("""
                SELECT EXISTS (
                    SELECT 1
                    FROM fee_charge
                    WHERE enrollment_id = :enrollmentId
                      AND fee_kind_id = :feeKindId
                      AND fee_structure_id = :feeStructureId
                      AND charge_date BETWEEN :periodStart AND :periodEnd
                )
                """)
                .param("enrollmentId", enrollmentId)
                .param("feeKindId", feeKindId)
                .param("feeStructureId", feeStructureId)
                .param("periodStart", periodStart)
                .param("periodEnd", periodEnd)
                .query(Boolean.class)
                .single());
    }

    public boolean hasChargeForEnrollmentInPeriod(
            long enrollmentId,
            long feeKindId,
            LocalDate periodStart,
            LocalDate periodEnd) {
        return Boolean.TRUE.equals(jdbc.sql("""
                SELECT EXISTS (
                    SELECT 1
                    FROM fee_charge
                    WHERE enrollment_id = :enrollmentId
                      AND fee_kind_id = :feeKindId
                      AND charge_date BETWEEN :periodStart AND :periodEnd
                )
                """)
                .param("enrollmentId", enrollmentId)
                .param("feeKindId", feeKindId)
                .param("periodStart", periodStart)
                .param("periodEnd", periodEnd)
                .query(Boolean.class)
                .single());
    }

    // ---------------------------------------------------------
    // CHARGE RETRIEVAL
    // ---------------------------------------------------------

    private static final String CHARGE_SELECT = """
            SELECT
                fc.id,
                fc.enrollment_id AS "enrollmentId",
                fc.fee_kind_id AS "feeKindId",
                fk.name AS "feeKindName",
                fc.fee_structure_id AS "feeStructureId",
                fc.route_fare_id AS "routeFareId",
                fc.charge_reference AS "chargeReference",
                fc.amount,
                fc.charge_date AS "chargeDate",
                fc.remarks,
                fc.created_at AS "createdAt"
            FROM fee_charge fc
            JOIN fee_kind fk
              ON fk.id = fc.fee_kind_id
            """;

    public Optional<FinanceResponse.Charge> findCharge(long id) {

        return jdbc.sql(CHARGE_SELECT + """
                WHERE fc.id = :id
                """)
                .param("id", id)
                .query(FinanceResponse.Charge.class)
                .optional();
    }

    public List<FinanceResponse.Charge> findCharges(
            long enrollmentId,
            LocalDate asOfDate) {

        return jdbc.sql(CHARGE_SELECT + """
                WHERE fc.enrollment_id = :enrollmentId
                  AND fc.charge_date <= :asOfDate
                ORDER BY fc.charge_date, fc.id
                """)
                .param("enrollmentId", enrollmentId)
                .param("asOfDate", asOfDate)
                .query(FinanceResponse.Charge.class)
                .list();
    }

    // ---------------------------------------------------------
    // PAYMENT INSERTION
    // ---------------------------------------------------------

    public Optional<Long> insertPayment(
            FinanceRequest.CreatePayment request) {

        return jdbc.sql("""
                INSERT INTO fee_payment (
                    enrollment_id,
                    fee_kind_id,
                    amount,
                    paid_on,
                    receipt_number,
                    payment_mode,
                    remarks,
                    concession_amount,
                    concession_reason
                )
                VALUES (
                    :enrollmentId,
                    :feeKindId,
                    :amount,
                    :paidOn,
                    :receiptNumber,
                    :paymentMode,
                    :remarks,
                    :concessionAmount,
                    :concessionReason
                )
                ON CONFLICT (receipt_number)
                DO NOTHING
                RETURNING id
                """)
                .param("enrollmentId", request.enrollmentId())
                .param("feeKindId", request.feeKindId())
                .param("amount", request.amount())
                .param("paidOn", request.paidOn())
                .param("receiptNumber", request.receiptNumber())
                .param("paymentMode", request.paymentMode())
                .param("remarks", request.remarks())
                .param("concessionAmount", request.concessionAmount() == null ? BigDecimal.ZERO : request.concessionAmount())
                .param("concessionReason", request.concessionReason())
                .query(Long.class)
                .optional();
    }

    // ---------------------------------------------------------
    // PAYMENT RETRIEVAL
    // ---------------------------------------------------------

    private static final String PAYMENT_SELECT = """
            SELECT
                fp.id,
                fp.enrollment_id AS "enrollmentId",
                fp.fee_kind_id AS "feeKindId",
                fk.name AS "feeKindName",
                fp.amount,
                fp.paid_on AS "paidOn",
                fp.receipt_number AS "receiptNumber",
                fp.payment_mode AS "paymentMode",
                fp.remarks,
                fp.concession_amount AS "concessionAmount",
                fp.concession_reason AS "concessionReason",
                fp.created_at AS "createdAt"
            FROM fee_payment fp
            JOIN fee_kind fk
              ON fk.id = fp.fee_kind_id
            """;

    public Optional<FinanceResponse.Payment> findPayment(long id) {

        return jdbc.sql(PAYMENT_SELECT + """
                WHERE fp.id = :id
                """)
                .param("id", id)
                .query(FinanceResponse.Payment.class)
                .optional();
    }

    public List<FinanceResponse.Payment> findPayments(
            long enrollmentId,
            LocalDate asOfDate) {

        return jdbc.sql(PAYMENT_SELECT + """
                WHERE fp.enrollment_id = :enrollmentId
                  AND fp.paid_on <= :asOfDate
                ORDER BY fp.paid_on, fp.id
                """)
                .param("enrollmentId", enrollmentId)
                .param("asOfDate", asOfDate)
                .query(FinanceResponse.Payment.class)
                .list();
    }

    public Optional<Long> insertReversal(
            long paymentId,
            BigDecimal amount,
            String reason,
            long reversedByUserId) {

        return jdbc.sql("""
                INSERT INTO payment_reversal (
                    payment_id,
                    amount,
                    reason,
                    reversed_by
                )
                VALUES (
                    :paymentId,
                    :amount,
                    :reason,
                    :reversedByUserId
                )
                ON CONFLICT (payment_id, amount)
                DO NOTHING
                RETURNING id
                """)
                .param("paymentId", paymentId)
                .param("amount", amount)
                .param("reason", reason)
                .param("reversedByUserId", reversedByUserId)
                .query(Long.class)
                .optional();
    }

    public BigDecimal findTotalReversedAmount(long paymentId) {
        return jdbc.sql("""
                SELECT COALESCE(SUM(amount), 0)
                FROM payment_reversal
                WHERE payment_id = :paymentId
                """)
                .param("paymentId", paymentId)
                .query(BigDecimal.class)
                .optional()
                .orElse(BigDecimal.ZERO);
    }

    // ---------------------------------------------------------
    // ENROLLMENT DETAILS
    // ---------------------------------------------------------

    public Optional<FinanceResponse.EnrollmentInfo> findEnrollment(
            long enrollmentId) {

        return jdbc.sql("""
                SELECT
                    e.id,
                    e.student_id AS "studentId",
                    s.name AS "studentName",
                    s.admission_number AS "admissionNumber",
                    e.academic_year_id AS "academicYearId",
                    ay.name AS "academicYearName",
                    ay.start_date AS "academicYearStartDate",
                    e.class_id AS "classId",
                    c.grade,
                    c.section,
                    e.concession_amount AS "concessionAmount",
                    e.concession_frequency AS "concessionFrequency",
                    e.status

                FROM enrollment e

                JOIN student s
                  ON s.id = e.student_id

                JOIN academic_year ay
                  ON ay.id = e.academic_year_id

                JOIN class c
                  ON c.id = e.class_id

                WHERE e.id = :enrollmentId
                """)
                .param("enrollmentId", enrollmentId)
                .query(FinanceResponse.EnrollmentInfo.class)
                .optional();
    }

    public Optional<Long> lockEnrollmentForPayment(long enrollmentId) {
        return jdbc.sql("""
                SELECT id
                FROM enrollment
                WHERE id = :enrollmentId
                FOR UPDATE
                """)
                .param("enrollmentId", enrollmentId)
                .query(Long.class)
                .optional();
    }

    // ---------------------------------------------------------
    // DUES BY FEE KIND
    // ---------------------------------------------------------

    public List<FinanceResponse.FeeKindBalance> findFeeKindBalances(
            long enrollmentId,
            LocalDate asOfDate) {

        return jdbc.sql("""
                WITH activity AS (

                    SELECT
                        fc.fee_kind_id,
                        fc.amount AS charge_amount,
                        0::numeric AS payment_amount,
                        0::numeric AS concession_amount

                    FROM fee_charge fc
                    JOIN fee_kind fk ON fk.id = fc.fee_kind_id AND fk.is_deleted = false

                    WHERE fc.enrollment_id = :enrollmentId
                      AND fc.charge_date <= :asOfDate

                    UNION ALL

                    SELECT
                        fp.fee_kind_id,
                        0::numeric AS charge_amount,
                        fp.amount AS payment_amount,
                        COALESCE(fp.concession_amount, 0)::numeric AS concession_amount

                    FROM fee_payment fp
                    JOIN fee_kind fk ON fk.id = fp.fee_kind_id AND fk.is_deleted = false

                    WHERE fp.enrollment_id = :enrollmentId
                      AND fp.paid_on <= :asOfDate

                    UNION ALL

                    SELECT
                        fp.fee_kind_id,
                        0::numeric AS charge_amount,
                        -pr.amount AS payment_amount,
                        0::numeric AS concession_amount

                    FROM payment_reversal pr

                    JOIN fee_payment fp
                      ON fp.id = pr.payment_id

                    WHERE fp.enrollment_id = :enrollmentId
                      AND pr.reversed_at::date <= :asOfDate
                )

                SELECT
                    fk.id AS "feeKindId",
                    fk.name AS "feeKindName",

                    COALESCE(
                        SUM(a.charge_amount), 0
                    ) AS "totalCharges",

                    COALESCE(
                        SUM(a.payment_amount), 0
                    ) AS "totalPayments",

                    COALESCE(
                        SUM(a.concession_amount), 0
                    ) AS "concessionAmount",

                    COALESCE(
                        SUM(a.charge_amount), 0
                    ) - COALESCE(
                        SUM(a.payment_amount), 0
                    ) - COALESCE(
                        SUM(a.concession_amount), 0
                    ) AS balance

                FROM activity a

                JOIN fee_kind fk
                  ON fk.id = a.fee_kind_id
                 AND fk.is_deleted = false
                 AND lower(trim(fk.name)) <> 'previous balance'

                GROUP BY fk.id, fk.name

                ORDER BY fk.name
                """)
                .param("enrollmentId", enrollmentId)
                .param("asOfDate", asOfDate)
                .query(FinanceResponse.FeeKindBalance.class)
                .list();
    }
}


