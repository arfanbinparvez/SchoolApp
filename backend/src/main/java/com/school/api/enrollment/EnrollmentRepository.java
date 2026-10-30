package com.school.api.enrollment;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class EnrollmentRepository {

    private final JdbcClient jdbc;

    public EnrollmentRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public boolean studentExists(Integer studentId) {
        return jdbc.sql("""
                SELECT id
                FROM student
                WHERE id = :studentId
                """)
                .param("studentId", studentId)
                .query(Integer.class)
                .optional()
                .isPresent();
    }

    public boolean classExists(Integer classId) {
        return jdbc.sql("""
                SELECT id
                FROM class
                WHERE id = :classId
                  AND is_active = true
                """)
                .param("classId", classId)
                .query(Integer.class)
                .optional()
                .isPresent();
    }

    public boolean academicYearExists(Integer yearId) {
        return jdbc.sql("""
                SELECT id
                FROM academic_year
                WHERE id = :yearId
                """)
                .param("yearId", yearId)
                .query(Integer.class)
                .optional()
                .isPresent();
    }

    public boolean enrollmentExists(
            Integer studentId,
            Integer yearId
    ) {
        return jdbc.sql("""
                SELECT id
                FROM enrollment
                WHERE student_id = :studentId
                  AND academic_year_id = :yearId
                """)
                .param("studentId", studentId)
                .param("yearId", yearId)
                .query(Integer.class)
                .optional()
                .isPresent();
    }

    public boolean rollNumberExists(
            Integer classId,
            Integer yearId,
            Integer rollNumber
    ) {
        return jdbc.sql("""
                SELECT id
                FROM enrollment
                WHERE class_id = :classId
                  AND academic_year_id = :yearId
                  AND roll_number = :rollNumber
                """)
                .param("classId", classId)
                .param("yearId", yearId)
                .param("rollNumber", rollNumber)
                .query(Integer.class)
                .optional()
                .isPresent();
    }

    public Integer nextRollNumber(
            Integer classId,
            Integer yearId
    ) {
        return jdbc.sql("""
                SELECT COALESCE(MAX(roll_number), 0) + 1
                FROM enrollment
                WHERE class_id = :classId
                  AND academic_year_id = :yearId
                """)
                .param("classId", classId)
                .param("yearId", yearId)
                .query(Integer.class)
                .single();
    }

    public Integer insert(EnrollmentRequest request, Integer rollNumber) {

        return jdbc.sql("""
                INSERT INTO enrollment (
                    student_id,
                    class_id,
                    academic_year_id,
                    roll_number,
                    concession_amount,
                    concession_reason
                )
                VALUES (
                    :studentId,
                    :classId,
                    :yearId,
                    :rollNumber,
                    :concessionAmount,
                    :concessionReason
                )
                RETURNING id
                """)
                .param("studentId", request.studentId())
                .param("classId", request.classId())
                .param("yearId", request.academicYearId())
                .param("rollNumber", rollNumber)
                .param("concessionAmount", request.concessionAmount())
                .param("concessionReason", request.concessionReason())
                .query(Integer.class)
                .single();
    }

    public Optional<Integer> findClassId(Integer enrollmentId) {
        return jdbc.sql("""
                SELECT class_id
                FROM enrollment
                WHERE id = :id
                """)
                .param("id", enrollmentId)
                .query(Integer.class)
                .optional();
    }

    public Optional<Integer> findYearId(Integer enrollmentId) {
        return jdbc.sql("""
                SELECT academic_year_id
                FROM enrollment
                WHERE id = :id
                """)
                .param("id", enrollmentId)
                .query(Integer.class)
                .optional();
    }

    public void update(
            Integer enrollmentId,
            EnrollmentUpdate request
    ) {
        jdbc.sql("""
                UPDATE enrollment
                SET roll_number = :rollNumber,
                    concession_amount = :concessionAmount,
                    concession_reason = :concessionReason
                WHERE id = :id
                  AND status = 'ACTIVE'
                """)
                .param("rollNumber", request.rollNumber())
                .param("concessionAmount", request.concessionAmount())
                .param("concessionReason", request.concessionReason())
                .param("id", enrollmentId)
                .update();
    }

    public Optional<EnrollmentView> findById(Integer enrollmentId) {

        return jdbc.sql("""
                SELECT
                    e.id,
                    e.student_id AS studentId,
                    s.name AS studentName,
                    s.admission_number AS admissionNumber,
                    e.class_id AS classId,
                    c.grade,
                    c.section,
                    e.academic_year_id AS academicYearId,
                    ay.name AS academicYear,
                    e.roll_number AS rollNumber,
                    e.concession_amount AS concessionAmount,
                    e.concession_reason AS concessionReason,
                    e.status
                FROM enrollment e
                JOIN student s ON s.id = e.student_id
                JOIN class c ON c.id = e.class_id
                JOIN academic_year ay ON ay.id = e.academic_year_id
                WHERE e.id = :id
                """)
                .param("id", enrollmentId)
                .query((rs, rowNum) -> new EnrollmentView(
                        rs.getInt("id"),
                        rs.getInt("studentId"),
                        rs.getString("studentName"),
                        rs.getString("admissionNumber"),
                        rs.getInt("classId"),
                        rs.getString("grade"),
                        rs.getString("section"),
                        rs.getInt("academicYearId"),
                        rs.getString("academicYear"),
                        rs.getInt("rollNumber"),
                        rs.getBigDecimal("concessionAmount"),
                        rs.getString("concessionReason"),
                        rs.getString("status")
                ))
                .optional();
    }

    public List<EnrollmentView> findByStudent(Integer studentId) {

        return jdbc.sql("""
                SELECT
                    e.id,
                    e.student_id AS studentId,
                    s.name AS studentName,
                    s.admission_number AS admissionNumber,
                    e.class_id AS classId,
                    c.grade,
                    c.section,
                    e.academic_year_id AS academicYearId,
                    ay.name AS academicYear,
                    e.roll_number AS rollNumber,
                    e.concession_amount AS concessionAmount,
                    e.concession_reason AS concessionReason,
                    e.status
                FROM enrollment e
                JOIN student s ON s.id = e.student_id
                JOIN class c ON c.id = e.class_id
                JOIN academic_year ay ON ay.id = e.academic_year_id
                WHERE e.student_id = :studentId
                ORDER BY ay.start_date DESC
                """)
                .param("studentId", studentId)
                .query((rs, rowNum) -> new EnrollmentView(
                        rs.getInt("id"),
                        rs.getInt("studentId"),
                        rs.getString("studentName"),
                        rs.getString("admissionNumber"),
                        rs.getInt("classId"),
                        rs.getString("grade"),
                        rs.getString("section"),
                        rs.getInt("academicYearId"),
                        rs.getString("academicYear"),
                        rs.getInt("rollNumber"),
                        rs.getBigDecimal("concessionAmount"),
                        rs.getString("concessionReason"),
                        rs.getString("status")
                ))
                .list();
    }

    public List<RosterRow> findRoster(
            Integer classId,
            Integer yearId
    ) {

        return jdbc.sql("""
                SELECT
                    e.id AS enrollmentId,
                    s.id AS studentId,
                    s.name AS studentName,
                    s.admission_number AS admissionNumber,
                    e.roll_number AS rollNumber,
                    e.status
                FROM enrollment e
                JOIN student s ON s.id = e.student_id
                WHERE e.class_id = :classId
                  AND e.academic_year_id = :yearId
                  AND e.status = 'ACTIVE'
                ORDER BY e.roll_number
                """)
                .param("classId", classId)
                .param("yearId", yearId)
                .query((rs, rowNum) -> new RosterRow(
                        rs.getInt("enrollmentId"),
                        rs.getInt("studentId"),
                        rs.getString("studentName"),
                        rs.getString("admissionNumber"),
                        rs.getInt("rollNumber"),
                        rs.getString("status")
                ))
                .list();
    }
}