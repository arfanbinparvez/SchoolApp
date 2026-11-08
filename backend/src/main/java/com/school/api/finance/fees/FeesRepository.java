package com.school.api.finance.fees;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Repository
public class FeesRepository {

    private final JdbcClient jdbc;

    public FeesRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Common fee structure query
    private static final String FEE_SELECT = """
            SELECT
                fs.id,

                fs.class_id AS "classId",
                c.grade,
                c.section,

                fs.academic_year_id AS "academicYearId",
                ay.name AS "academicYearName",

                fs.fee_kind_id AS "feeKindId",
                fk.name AS "feeKindName",

                fs.amount

            FROM fee_structure fs

            JOIN class c
                ON c.id = fs.class_id

            JOIN academic_year ay
                ON ay.id = fs.academic_year_id

            JOIN fee_kind fk
                ON fk.id = fs.fee_kind_id
               AND fk.is_deleted = false
            """;

    // Find all fee structures with optional filters
    public List<FeesResponse.Fee> findAll(
            Long academicYearId,
            Long classId) {

        return jdbc.sql(FEE_SELECT + """
                WHERE
                    (CAST(:academicYearId AS BIGINT) IS NULL
                        OR fs.academic_year_id = CAST(:academicYearId AS BIGINT))

                    AND

                    (CAST(:classId AS BIGINT) IS NULL
                        OR fs.class_id = CAST(:classId AS BIGINT))

                ORDER BY
                    c.sort_order,
                    c.grade,
                    c.section,
                    fk.name
                """)
                .param("academicYearId", academicYearId)
                .param("classId", classId)
                .query(FeesResponse.Fee.class)
                .list();
    }

    // Find fee structure by ID
    public Optional<FeesResponse.Fee> findById(long id) {

        return jdbc.sql(FEE_SELECT + """
                WHERE fs.id = :id
                """)
                .param("id", id)
                .query(FeesResponse.Fee.class)
                .optional();
    }

    // Create fee structure
    public long insert(
            long classId,
            long academicYearId,
            long feeKindId,
            BigDecimal amount) {

        return jdbc.sql("""
                INSERT INTO fee_structure (
                    class_id,
                    academic_year_id,
                    fee_kind_id,
                    amount
                )
                VALUES (
                    :classId,
                    :academicYearId,
                    :feeKindId,
                    :amount
                )
                RETURNING id
                """)
                .param("classId", classId)
                .param("academicYearId", academicYearId)
                .param("feeKindId", feeKindId)
                .param("amount", amount)
                .query(Long.class)
                .single();
    }

    // Find current amount and lock the fee structure row
    public Optional<BigDecimal> findAmountForUpdate(long id) {

        return jdbc.sql("""
                SELECT amount
                FROM fee_structure
                WHERE id = :id
                FOR UPDATE
                """)
                .param("id", id)
                .query(BigDecimal.class)
                .optional();
    }

    // Update fee amount
    public void updateAmount(
            long id,
            BigDecimal amount) {

        jdbc.sql("""
                UPDATE fee_structure
                SET amount = :amount
                WHERE id = :id
                """)
                .param("amount", amount)
                .param("id", id)
                .update();
    }

    // Insert fee change history
    public void insertHistory(
            long feeStructureId,
            BigDecimal oldAmount,
            BigDecimal newAmount,
            java.time.LocalDate effectiveDate,
            long changedBy,
            String remarks) {

        jdbc.sql("""
                INSERT INTO fee_structure_history (
                    fee_structure_id,
                    old_amount,
                    new_amount,
                    effective_date,
                    changed_by,
                    remarks
                )
                VALUES (
                    :feeStructureId,
                    :oldAmount,
                    :newAmount,
                    :effectiveDate,
                    :changedBy,
                    :remarks
                )
                """)
                .param("feeStructureId", feeStructureId)
                .param("oldAmount", oldAmount)
                .param("newAmount", newAmount)
                .param("effectiveDate", effectiveDate)
                .param("changedBy", changedBy)
                .param("remarks", remarks)
                .update();
    }

    // Find history for a fee structure
    public List<FeesResponse.History> findHistory(
            long feeStructureId) {

        return jdbc.sql("""
                SELECT
                    h.id,
                    h.fee_structure_id AS "feeStructureId",

                    h.old_amount AS "oldAmount",
                    h.new_amount AS "newAmount",

                    h.effective_date AS "effectiveDate",

                    h.changed_by AS "changedBy",
                    u.full_name AS "changedByName",

                    h.remarks,
                    h.created_at AS "createdAt"

                FROM fee_structure_history h

                JOIN app_user u
                    ON u.id = h.changed_by

                WHERE h.fee_structure_id = :feeStructureId

                ORDER BY
                    h.effective_date DESC,
                    h.created_at DESC
                """)
                .param("feeStructureId", feeStructureId)
                .query(FeesResponse.History.class)
                .list();
    }

    // Find all active classes
    public List<Long> findActiveClassIds(long academicYearId) {

        return jdbc.sql("""
                SELECT id
                FROM class
                WHERE is_active = true AND academic_year_id = :academicYearId
                ORDER BY sort_order, id
                """)
                .param("academicYearId", academicYearId)
                .query(Long.class)
                .list();
    }

    // Find selected active classes
    public List<Long> findActiveClassIdsByIds(
            List<Long> classIds, long academicYearId) {

        if (classIds.isEmpty()) {
            return List.of();
        }

        return jdbc.sql("""
                SELECT id
                FROM class
                WHERE
                    is_active = true
                    AND academic_year_id = :academicYearId
                    AND id IN (:classIds)
                ORDER BY sort_order, id
                """)
                .param("academicYearId", academicYearId)
                .param("classIds", classIds)
                .query(Long.class)
                .list();
    }

    // Insert fee structure only if it does not already exist
    public Optional<Long> insertIfAbsent(
            long classId,
            long academicYearId,
            long feeKindId,
            BigDecimal amount) {

        return jdbc.sql("""
                INSERT INTO fee_structure (
                    class_id,
                    academic_year_id,
                    fee_kind_id,
                    amount
                )
                VALUES (
                    :classId,
                    :academicYearId,
                    :feeKindId,
                    :amount
                )

                ON CONFLICT (
                    class_id,
                    academic_year_id,
                    fee_kind_id
                )
                DO NOTHING

                RETURNING id
                """)
                .param("classId", classId)
                .param("academicYearId", academicYearId)
                .param("feeKindId", feeKindId)
                .param("amount", amount)
                .query(Long.class)
                .optional();
    }

    // Find fee structure ID by class, year, and fee kind
    public Optional<Long> findIdByClassAndYearAndKind(
            long classId,
            long academicYearId,
            long feeKindId) {

        return jdbc.sql("""
                SELECT id
                FROM fee_structure
                WHERE class_id = :classId
                  AND academic_year_id = :academicYearId
                  AND fee_kind_id = :feeKindId
                """)
                .param("classId", classId)
                .param("academicYearId", academicYearId)
                .param("feeKindId", feeKindId)
                .query(Long.class)
                .optional();
    }
}

