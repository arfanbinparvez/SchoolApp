package com.school.api.finance;

import com.school.api.common.NotFoundException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.Optional;

@Repository
public class StudentPreviousBalanceRepository {

    private final JdbcClient jdbc;

    public StudentPreviousBalanceRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<BigDecimal> findPreviousBalance(long studentId) {

        return jdbc.sql("""
                SELECT amount
                FROM student_previous_balance
                WHERE student_id = :studentId
                """)
                .param("studentId", studentId)
                .query(BigDecimal.class)
                .optional();
    }

    public boolean studentExists(long studentId) {

        return Boolean.TRUE.equals(jdbc.sql("""
                SELECT EXISTS (
                    SELECT 1 FROM student WHERE id = :studentId
                )
                """)
                .param("studentId", studentId)
                .query(Boolean.class)
                .single());
    }

    public long savePreviousBalance(
            long studentId,
            BigDecimal amount,
            String remarks) {

        return jdbc.sql("""
                INSERT INTO student_previous_balance (
                    student_id,
                    amount,
                    remarks,
                    created_at,
                    updated_at
                )
                VALUES (
                    :studentId,
                    :amount,
                    :remarks,
                    now(),
                    now()
                )
                ON CONFLICT (student_id)
                DO UPDATE SET
                    amount = :amount,
                    remarks = :remarks,
                    updated_at = now()
                RETURNING id
                """)
                .param("studentId", studentId)
                .param("amount", amount)
                .param("remarks", remarks)
                .query(Long.class)
                .single();
    }

    public BigDecimal findPaymentsTowardPreviousBalance(long studentId) {

        return jdbc.sql("""
                SELECT COALESCE(SUM(fp.amount - COALESCE(pr.amount, 0)), 0)
                FROM fee_payment fp
                LEFT JOIN (
                    SELECT payment_id, SUM(amount) AS amount
                    FROM payment_reversal
                    GROUP BY payment_id
                ) pr ON pr.payment_id = fp.id
                WHERE fp.enrollment_id IN (
                    SELECT e.id
                    FROM enrollment e
                    WHERE e.student_id = :studentId
                )
                  AND fp.fee_kind_id = (
                      SELECT id
                      FROM fee_kind
                      WHERE lower(trim(name)) = 'previous balance'
                      LIMIT 1
                  )
                """)
                .param("studentId", studentId)
                .query(BigDecimal.class)
                .optional()
                .orElse(BigDecimal.ZERO);
    }

    public Long findCurrentEnrollmentForStudent(long studentId) {

        return jdbc.sql("""
                SELECT e.id
                FROM enrollment e
                WHERE e.student_id = :studentId
                  AND e.status = 'ACTIVE'
                  AND NOT EXISTS (
                      SELECT 1
                      FROM enrollment_discontinuation d
                      WHERE d.enrollment_id = e.id
                  )
                ORDER BY e.created_at DESC
                LIMIT 1
                """)
                .param("studentId", studentId)
                .query(Long.class)
                .optional()
                .orElse(null);
    }

    public Long findPreviousBalanceFeeKindId() {

        return jdbc.sql("""
                SELECT id
                FROM fee_kind
                WHERE lower(trim(name)) = 'previous balance'
                  AND is_active = true
                  AND is_deleted = false
                LIMIT 1
                """)
                .query(Long.class)
                .optional()
                .orElse(null);
    }

    public record PreviousBalanceRow(
            long studentId,
            String studentName,
            String admissionNumber,
            BigDecimal amount,
            BigDecimal paid,
            BigDecimal remaining,
            String remarks
    ) {}

    public java.util.List<PreviousBalanceRow> findAllPreviousBalances(String query) {

        String filter = query != null && !query.isBlank()
                ? "AND (s.name ILIKE :q OR s.admission_number ILIKE :q)"
                : "";

        var spec = jdbc.sql("""
                SELECT
                    spb.student_id AS "studentId",
                    s.name AS "studentName",
                    s.admission_number AS "admissionNumber",
                    spb.amount AS "amount",
                    COALESCE(pb.paid, 0) AS "paid",
                    GREATEST(spb.amount - COALESCE(pb.paid, 0), 0) AS "remaining",
                    spb.remarks AS "remarks"
                FROM student_previous_balance spb
                JOIN student s ON s.id = spb.student_id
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
                          SELECT e.id FROM enrollment e WHERE e.student_id = spb.student_id
                      )
                ) pb ON true
                WHERE true %s
                ORDER BY "remaining" DESC, s.name
                """.replace("%s", filter));

        if (query != null && !query.isBlank()) {
            spec = spec.param("q", "%" + query.trim() + "%");
        }

        return spec.query(PreviousBalanceRow.class).list();
    }

    public int deletePreviousBalance(long studentId) {

        return jdbc.sql("""
                DELETE FROM student_previous_balance
                WHERE student_id = :studentId
                """)
                .param("studentId", studentId)
                .update();
    }
}
