
package com.school.api.student.discontinuation;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public class DiscontinuationRepository {

    private final JdbcClient jdbc;

    public DiscontinuationRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Enrollment information, locked during discontinuation
    public Optional<EnrollmentState> findEnrollmentForUpdate(
            long enrollmentId) {

        return jdbc.sql("""
                SELECT
                    id,
                    student_id AS "studentId",
                    status,
                    concession_amount AS "concessionAmount"
                FROM enrollment
                WHERE id = :id
                FOR UPDATE
                """)
                .param("id", enrollmentId)
                .query(EnrollmentState.class)
                .optional();
    }

    // Insert discontinuation record
    public long insertDiscontinuation(
            long enrollmentId,
            LocalDate discontinuationDate,
            String reason,
            String remarks,
            boolean duesCleared,
            BigDecimal duesAmount) {

        return jdbc.sql("""
                INSERT INTO enrollment_discontinuation (
                    enrollment_id,
                    discontinuation_date,
                    reason,
                    remarks,
                    dues_cleared,
                    dues_amount
                )
                VALUES (
                    :enrollmentId,
                    :discontinuationDate,
                    :reason,
                    :remarks,
                    :duesCleared,
                    :duesAmount
                )
                RETURNING id
                """)
                .param("enrollmentId", enrollmentId)
                .param("discontinuationDate", discontinuationDate)
                .param("reason", reason)
                .param("remarks", remarks)
                .param("duesCleared", duesCleared)
                .param("duesAmount", duesAmount)
                .query(Long.class)
                .single();
    }

    // Mark enrollment as discontinued
    public int discontinueEnrollment(long enrollmentId) {

        return jdbc.sql("""
                UPDATE enrollment
                SET status = 'DISCONTINUED'
                WHERE id = :id
                  AND status = 'ACTIVE'
                """)
                .param("id", enrollmentId)
                .update();
    }

    // Mark a discontinued enrollment as active again (reactivate)
    public int reactivateEnrollment(long enrollmentId) {

        return jdbc.sql("""
                UPDATE enrollment
                SET status = 'ACTIVE'
                WHERE id = :id
                  AND EXISTS (
                      SELECT 1
                      FROM enrollment_discontinuation d
                      WHERE d.enrollment_id = :id
                  )
                """)
                .param("id", enrollmentId)
                .update();
    }

    // Reactivate a discontinued enrollment and set its placement (class, year, roll number).
    // Only touches rows that still have a discontinuation record.
    public int reactivateEnrollmentWithPlacement(
            long enrollmentId,
            int classId,
            int academicYearId,
            int rollNumber) {

        return jdbc.sql("""
                UPDATE enrollment
                SET status = 'ACTIVE',
                    class_id = :classId,
                    academic_year_id = :academicYearId,
                    roll_number = :rollNumber
                WHERE id = :id
                  AND EXISTS (
                      SELECT 1
                      FROM enrollment_discontinuation d
                      WHERE d.enrollment_id = :id
                  )
                """)
                .param("id", enrollmentId)
                .param("classId", classId)
                .param("academicYearId", academicYearId)
                .param("rollNumber", rollNumber)
                .update();
    }

    // Is the roll number already used in this class + academic year by another enrollment?
    // Excludes the enrollment being reactivated so a student can keep their existing roll number.
    public boolean rollNumberTakenInClassYear(
            long enrollmentId,
            int classId,
            int academicYearId,
            int rollNumber) {

        return jdbc.sql("""
                SELECT COUNT(*)
                FROM enrollment
                WHERE class_id = :classId
                  AND academic_year_id = :academicYearId
                  AND roll_number = :rollNumber
                  AND id <> :enrollmentId
                """)
                .param("classId", classId)
                .param("academicYearId", academicYearId)
                .param("rollNumber", rollNumber)
                .param("enrollmentId", enrollmentId)
                .query(Integer.class)
                .single() > 0;
    }

    // Does the student already have an ACTIVE enrollment in the target academic year?
    public boolean hasActiveEnrollmentInYear(long studentId, int academicYearId) {

        return jdbc.sql("""
                SELECT COUNT(*)
                FROM enrollment
                WHERE student_id = :studentId
                  AND academic_year_id = :academicYearId
                  AND status = 'ACTIVE'
                """)
                .param("studentId", studentId)
                .param("academicYearId", academicYearId)
                .query(Integer.class)
                .single() > 0;
    }

    // Remove the dues summary that belongs to an enrollment's discontinuation.
    // discontinuation_fee_summary.discontinuation_id is ON DELETE RESTRICT, so this must
    // run before deleteDiscontinuationRecord or the delete is rejected by the database.
    public int deleteFeeSummary(long enrollmentId) {

        return jdbc.sql("""
                DELETE FROM discontinuation_fee_summary
                WHERE discontinuation_id IN (
                    SELECT id
                    FROM enrollment_discontinuation
                    WHERE enrollment_id = :id
                )
                """)
                .param("id", enrollmentId)
                .update();
    }

    // Remove the discontinuation record when reactivating
    public int deleteDiscontinuationRecord(long enrollmentId) {

        return jdbc.sql("""
                DELETE FROM enrollment_discontinuation
                WHERE enrollment_id = :id
                """)
                .param("id", enrollmentId)
                .update();
    }

    // Check if an enrollment has a discontinuation record
    public boolean hasDiscontinuationRecord(long enrollmentId) {

        return jdbc.sql("""
                SELECT COUNT(*)
                FROM enrollment_discontinuation
                WHERE enrollment_id = :id
                """)
                .param("id", enrollmentId)
                .query(Integer.class)
                .single() > 0;
    }

    // Save automatically calculated dues summary
    public void insertFeeSummary(
            long discontinuationId,
            BigDecimal outstandingDues,
            String duesStatus,
            LocalDate resolvedOn,
            String remarks) {

        jdbc.sql("""
                INSERT INTO discontinuation_fee_summary (
                    discontinuation_id,
                    outstanding_dues_at_exit,
                    dues_status,
                    resolved_on,
                    remarks
                )
                VALUES (
                    :discontinuationId,
                    :outstandingDues,
                    :duesStatus,
                    CAST(:resolvedOn AS date),
                    :remarks
                )
                """)
                .param("discontinuationId", discontinuationId)
                .param("outstandingDues", outstandingDues)
                .param("duesStatus", duesStatus)
                .param("resolvedOn", resolvedOn)
                .param("remarks", remarks)
                .update();
    }

    // Find discontinuation by enrollment
    public Optional<DiscontinuationResponse> findByEnrollmentId(
            long enrollmentId) {

        return jdbc.sql("""
                SELECT
                    d.id,
                    d.enrollment_id AS "enrollmentId",
                    d.discontinuation_date AS "discontinuationDate",
                    d.reason,
                    d.remarks,
                    s.outstanding_dues_at_exit AS "outstandingDuesAtExit",
                    s.dues_status AS "duesStatus",
                    s.resolved_on AS "resolvedOn",
                    d.dues_cleared AS "duesCleared",
                    d.dues_amount AS "duesAmount",
                    d.created_at AS "createdAt"
                FROM enrollment_discontinuation d
                JOIN discontinuation_fee_summary s
                    ON s.discontinuation_id = d.id
                WHERE d.enrollment_id = :enrollmentId
                """)
                .param("enrollmentId", enrollmentId)
                .query(DiscontinuationResponse.class)
                .optional();
    }

    // List discontinued enrollments with student/class/dues info and optional filters + pagination.
    // duesStatus filters on the actual outstanding-balance status (s.dues_status), not the exit checkbox.
    public List<DiscontinuationListItem> listAllDiscontinued(
            String q,
            Long classId,
            Long yearId,
            String duesStatus,
            int limit,
            int offset) {

        StringBuilder sql = new StringBuilder("""
                SELECT
                    d.id,
                    d.enrollment_id AS "enrollmentId",
                    stu.id AS "studentId",
                    stu.name AS "studentName",
                    stu.admission_number AS "admissionNumber",
                    e.class_id AS "classId",
                    c.grade AS "grade",
                    c.section AS "section",
                    ay.name AS "academicYear",
                    d.discontinuation_date AS "discontinuationDate",
                    d.reason,
                    d.remarks,
                    d.dues_cleared AS "duesCleared",
                    d.dues_amount AS "duesAmount",
                    s.dues_status AS "duesStatus",
                    d.created_at AS "createdAt"
                FROM enrollment_discontinuation d
                JOIN enrollment e ON e.id = d.enrollment_id
                JOIN student stu ON stu.id = e.student_id
                LEFT JOIN class c ON c.id = e.class_id
                LEFT JOIN academic_year ay ON ay.id = e.academic_year_id
                LEFT JOIN discontinuation_fee_summary s
                    ON s.discontinuation_id = d.id
                WHERE 1 = 1
                """);

        java.util.Map<String, Object> params = new java.util.HashMap<>();
        if (duesStatus != null && !duesStatus.isBlank()) {
            if ("CLEARED".equalsIgnoreCase(duesStatus.trim())) {
                sql.append(" AND s.dues_status = 'CLEARED'");
            } else if ("PENDING".equalsIgnoreCase(duesStatus.trim())) {
                sql.append(" AND s.dues_status = 'PENDING'");
            }
        }

        if (q != null && !q.isBlank()) {
            sql.append(" AND (stu.name ILIKE :pat OR stu.admission_number ILIKE :pat)");
            params.put("pat", "%" + q.trim() + "%");
        }

        if (classId != null) {
            sql.append(" AND e.class_id = :classId");
            params.put("classId", classId);
        }

        if (yearId != null) {
            sql.append(" AND e.academic_year_id = :yearId");
            params.put("yearId", yearId);
        }

        sql.append(" ORDER BY d.created_at DESC LIMIT :limit OFFSET :offset");
        params.put("limit", limit);
        params.put("offset", offset);

        return jdbc.sql(sql.toString())
                .params(params)
                .query(DiscontinuationListItem.class)
                .list();
    }

    // Find enrollment state
    public record EnrollmentState(
            long id,
            long studentId,
            String status,
            BigDecimal concessionAmount
    ) {}

    // Discontinued enrollment list item
    public record DiscontinuationListItem(
            long id,
            long enrollmentId,
            long studentId,
            String studentName,
            String admissionNumber,
            long classId,
            String grade,
            String section,
            String academicYear,
            String discontinuationDate,
            String reason,
            String remarks,
            boolean duesCleared,
            BigDecimal duesAmount,
            String duesStatus,
            String createdAt
    ) {}
}


