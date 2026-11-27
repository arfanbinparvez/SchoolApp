
package com.school.api.student.promotion;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public class PromotionRepository {

    private final JdbcClient jdbc;

    public PromotionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<AcademicYearInfo> findAcademicYear(Integer id) {
        return jdbc.sql("""
                SELECT id, name, start_date AS startDate,
                       end_date AS endDate
                FROM academic_year
                WHERE id = :id
                """)
                .param("id", id)
                .query(AcademicYearInfo.class)
                .optional();
    }

    public List<SourceStudent> findActiveStudents(Integer yearId) {
        return jdbc.sql("""
                SELECT
                    e.id AS sourceEnrollmentId,
                    e.student_id AS studentId,
                    s.name AS studentName,
                    s.admission_number AS admissionNumber,

                    e.class_id AS sourceClassId,
                    c.grade AS sourceGrade,
                    c.section AS sourceSection,

                    e.roll_number AS previousRollNumber,
                    e.concession_amount AS concessionAmount,
                    e.concession_reason AS concessionReason,
                    e.concession_frequency AS concessionFrequency

                FROM enrollment e
                JOIN student s ON s.id = e.student_id
                JOIN class c ON c.id = e.class_id

                WHERE e.academic_year_id = :yearId
                  AND e.status = 'ACTIVE'

                ORDER BY c.sort_order, c.section NULLS FIRST,
                         e.roll_number
                """)
                .param("yearId", yearId)
                .query(SourceStudent.class)
                .list();
    }

    public int closePromotedEnrollment(long enrollmentId) {
        return jdbc.sql("""
                UPDATE enrollment
                SET status = 'CLOSED'
                WHERE id = :id
                  AND status = 'ACTIVE'
                """)
                .param("id", enrollmentId)
                .update();
    }
    
    public Optional<ClassInfo> findClass(Integer classId, Integer academicYearId) {
    return jdbc.sql("""
            SELECT id, grade, section
            FROM class
            WHERE id = :id
              AND is_active = true
              AND academic_year_id = :academicYearId
            """)
            .param("id", classId)
            .param("academicYearId", academicYearId)
            .query(ClassInfo.class)
            .optional();
    }

    public Optional<ClassInfo> findClassByGradeAndSection(String grade, String section, Integer academicYearId) {
        return jdbc.sql("""
                SELECT id, grade, section
                FROM class
                WHERE academic_year_id = :academicYearId
                  AND is_active = true
                  AND LOWER(TRIM(grade)) = LOWER(TRIM(:grade))
                  AND COALESCE(LOWER(TRIM(section)), '') = COALESCE(LOWER(TRIM(:section)), '')
                ORDER BY sort_order, section NULLS FIRST
                LIMIT 1
                """)
                .param("grade", grade)
                .param("section", section)
                .param("academicYearId", academicYearId)
                .query(ClassInfo.class)
                .optional();
    }

    public Integer insertClass(Integer academicYearId, String grade, String section) {
        return jdbc.sql("""
                INSERT INTO class (academic_year_id, grade, section, sort_order)
                SELECT :academicYearId,
                       :grade,
                       :section,
                       COALESCE((SELECT MAX(sort_order) FROM class WHERE academic_year_id = :academicYearId), 0) + 1
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM class
                    WHERE academic_year_id = :academicYearId
                      AND LOWER(TRIM(grade)) = LOWER(TRIM(:grade))
                      AND COALESCE(LOWER(TRIM(section)), '') = COALESCE(LOWER(TRIM(:section)), '')
                )
                RETURNING id
                """)
                .param("academicYearId", academicYearId)
                .param("grade", grade)
                .param("section", section)
                .query(Integer.class)
                .optional()
                .orElseGet(() -> findClassByGradeAndSection(grade, section, academicYearId)
                        .map(ClassInfo::id)
                        .orElseThrow(() -> new IllegalStateException("Failed to create destination class for " + grade + " / " + section)));
    }

    public record ClassInfo(
        Integer id,
        String grade,
        String section
    ) {}


    public boolean activeClassExists(Integer classId, Integer academicYearId) {
        return jdbc.sql("""
                SELECT EXISTS (
                    SELECT 1
                    FROM class
                    WHERE id = :id
                      AND is_active = true
                      AND academic_year_id = :academicYearId
                )
                """)
                .param("id", classId)
                .param("academicYearId", academicYearId)
                .query(Boolean.class)
                .single();
    }

    public boolean enrollmentExists(
            Integer studentId,
            Integer academicYearId) {

        return jdbc.sql("""
                SELECT EXISTS (
                    SELECT 1
                    FROM enrollment
                    WHERE student_id = :studentId
                      AND academic_year_id = :yearId
                )
                """)
                .param("studentId", studentId)
                .param("yearId", academicYearId)
                .query(Boolean.class)
                .single();
    }

    public void lockDestinationClasses(List<Integer> classIds) {
        if (classIds == null || classIds.isEmpty()) {
            return;
        }

        jdbc.sql("""
                SELECT id
                FROM class
                WHERE id IN (:ids)
                ORDER BY id
                FOR UPDATE
                """)
                .param("ids", classIds)
                .query(Integer.class)
                .list();
    }

    public Integer nextRollNumber(
            Integer classId,
            Integer academicYearId) {

        return jdbc.sql("""
                SELECT COALESCE(MAX(roll_number), 0) + 1
                FROM enrollment
                WHERE class_id = :classId
                  AND academic_year_id = :yearId
                """)
                .param("classId", classId)
                .param("yearId", academicYearId)
                .query(Integer.class)
                .single();
    }

    public Integer insertEnrollment(
            SourceStudent student,
            Integer destinationClassId,
            Integer destinationYearId,
            Integer rollNumber) {

        return jdbc.sql("""
                INSERT INTO enrollment (
                    student_id,
                    class_id,
                    academic_year_id,
                    roll_number,
                    concession_amount,
                    concession_reason,
                    concession_frequency
                )
                VALUES (
                    :studentId,
                    :classId,
                    :yearId,
                    :rollNumber,
                    :concessionAmount,
                    :concessionReason,
                    :concessionFrequency
                )
                RETURNING id
                """)
                .param("studentId", student.studentId())
                .param("classId", destinationClassId)
                .param("yearId", destinationYearId)
                .param("rollNumber", rollNumber)
                .param("concessionAmount",
                        student.concessionAmount() == null
                                ? BigDecimal.ZERO
                                : student.concessionAmount())
                .param("concessionReason", student.concessionReason())
                .param("concessionFrequency", student.concessionFrequency())
                .query(Integer.class)
                .single();
    }

    public int copyRouteFares(
            Long sourceRouteId,
            Long destinationRouteId,
            Integer sourceYearId,
            Integer destinationYearId) {

        return jdbc.sql("""
                INSERT INTO route_fare (
                    route_id,
                    academic_year_id,
                    fee_kind_id,
                    monthly_fare
                )
                SELECT
                    :destinationRouteId,
                    :destinationYearId,
                    fee_kind_id,
                    monthly_fare
                FROM route_fare rf
                WHERE rf.route_id = :sourceRouteId
                  AND rf.academic_year_id = :sourceYearId
                  AND NOT EXISTS (
                      SELECT 1
                      FROM route_fare rf2
                      WHERE rf2.route_id = :destinationRouteId
                        AND rf2.academic_year_id = :destinationYearId
                        AND rf2.fee_kind_id = rf.fee_kind_id
                  )
                """)
                .param("sourceRouteId", sourceRouteId)
                .param("destinationRouteId", destinationRouteId)
                .param("sourceYearId", sourceYearId)
                .param("destinationYearId", destinationYearId)
                .update();
    }

    public record AcademicYearInfo(
            Integer id,
            String name,
            LocalDate startDate,
            LocalDate endDate
    ) {}

    public record SourceStudent(
            Integer sourceEnrollmentId,
            Integer studentId,
            String studentName,
            String admissionNumber,

            Integer sourceClassId,
            String sourceGrade,
            String sourceSection,

            Integer previousRollNumber,
            BigDecimal concessionAmount,
            String concessionReason,
            String concessionFrequency
    ) {}
}


