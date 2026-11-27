package com.school.api.finance;

import com.school.api.common.NotFoundException;
import com.school.api.student.enrollment.EnrollmentRepository;
import com.school.api.student.enrollment.EnrollmentView;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Repository
public class ConcessionRepository {

    private final JdbcClient jdbc;
    private final EnrollmentRepository enrollmentRepository;

    public ConcessionRepository(JdbcClient jdbc, EnrollmentRepository enrollmentRepository) {
        this.jdbc = jdbc;
        this.enrollmentRepository = enrollmentRepository;
    }

    public List<ConcessionResponse> findConcessions(Integer studentId, Integer academicYearId) {

        String sql = """
                SELECT
                    e.id,
                    e.student_id AS studentId,
                    s.name AS studentName,
                    s.admission_number AS admissionNumber,
                    ay.name AS academicYear,
                    e.concession_amount AS amount,
                    e.concession_frequency AS frequency,
                    e.concession_reason AS reason
                FROM enrollment e
                JOIN student s ON s.id = e.student_id
                JOIN academic_year ay ON ay.id = e.academic_year_id
                WHERE e.status = 'ACTIVE'
                  AND e.concession_amount > 0
                """;

        StringBuilder sb = new StringBuilder(sql);
        if (studentId != null) {
            sb.append(" AND e.student_id = :studentId");
        }
        if (academicYearId != null) {
            sb.append(" AND e.academic_year_id = :academicYearId");
        }
        sb.append(" ORDER BY s.name, ay.name");

        return jdbc.sql(sb.toString())
                .param("studentId", studentId)
                .param("academicYearId", academicYearId)
                .query((rs, rowNum) -> new ConcessionResponse(
                        rs.getLong("id"),
                        rs.getInt("studentId"),
                        rs.getString("studentName"),
                        rs.getString("admissionNumber"),
                        rs.getString("academicYear"),
                        rs.getBigDecimal("amount"),
                        rs.getString("frequency"),
                        rs.getString("reason")
                ))
                .list();
    }

    public Optional<ConcessionResponse> findByEnrollment(long enrollmentId) {

        return jdbc.sql("""
                SELECT
                    e.id,
                    e.student_id AS studentId,
                    s.name AS studentName,
                    s.admission_number AS admissionNumber,
                    ay.name AS academicYear,
                    e.concession_amount AS amount,
                    e.concession_frequency AS frequency,
                    e.concession_reason AS reason
                FROM enrollment e
                JOIN student s ON s.id = e.student_id
                JOIN academic_year ay ON ay.id = e.academic_year_id
                WHERE e.id = :enrollmentId
                """)
                .param("enrollmentId", enrollmentId)
                .query((rs, rowNum) -> new ConcessionResponse(
                        rs.getLong("id"),
                        rs.getInt("studentId"),
                        rs.getString("studentName"),
                        rs.getString("admissionNumber"),
                        rs.getString("academicYear"),
                        rs.getBigDecimal("amount"),
                        rs.getString("frequency"),
                        rs.getString("reason")
                ))
                .optional();
    }

    public int apply(long enrollmentId, BigDecimal amount, String frequency, String reason) {

        return jdbc.sql("""
                UPDATE enrollment
                SET concession_amount = :amount,
                    concession_reason = :reason,
                    concession_frequency = :frequency
                WHERE id = :enrollmentId
                  AND status = 'ACTIVE'
                """)
                .param("amount", amount)
                .param("reason", reason)
                .param("frequency", frequency)
                .param("enrollmentId", enrollmentId)
                .update();
    }

    public int remove(long enrollmentId) {

        return jdbc.sql("""
                UPDATE enrollment
                SET concession_amount = 0,
                    concession_reason = NULL,
                    concession_frequency = NULL
                WHERE id = :enrollmentId
                  AND status = 'ACTIVE'
                """)
                .param("enrollmentId", enrollmentId)
                .update();
    }

    public EnrollmentView findEnrollmentForStudentAndYear(Integer studentId, Integer academicYearId) {

        return enrollmentRepository.findByStudentAndYear(studentId, academicYearId)
                .orElseThrow(() -> new NotFoundException(
                        "No active enrollment found for student in the selected academic year"));
    }
}
