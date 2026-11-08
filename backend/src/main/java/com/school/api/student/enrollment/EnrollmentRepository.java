package com.school.api.student.enrollment;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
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

    public boolean classExists(Integer classId, Integer academicYearId) {
        return jdbc.sql("""
                SELECT id
                FROM class
                WHERE id = :classId
                  AND is_active = true
                  AND academic_year_id = :academicYearId
                """)
                .param("classId", classId)
                .param("academicYearId", academicYearId)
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
                .param("studentId", request.studentId())
                .param("classId", request.classId())
                .param("yearId", request.academicYearId())
                .param("rollNumber", rollNumber)
                .param("concessionAmount", request.concessionAmount())
                .param("concessionReason", request.concessionReason())
                .param("concessionFrequency", request.concessionFrequency())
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
                    concession_reason = :concessionReason,
                    concession_frequency = :concessionFrequency
                WHERE id = :id
                  AND status = 'ACTIVE'
                """)
                .param("rollNumber", request.rollNumber())
                .param("concessionAmount", request.concessionAmount())
                .param("concessionReason", request.concessionReason())
                .param("concessionFrequency", request.concessionFrequency())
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
                    e.concession_frequency AS concessionFrequency,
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
                        rs.getString("concessionFrequency"),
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
                    e.concession_frequency AS concessionFrequency,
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
                        rs.getString("concessionFrequency"),
                        rs.getString("status")
                ))
                .list();
    }

    public Optional<EnrollmentView> findByStudentAndYear(
            Integer studentId,
            Integer academicYearId) {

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
                    e.concession_frequency AS concessionFrequency,
                    e.status
                FROM enrollment e
                JOIN student s ON s.id = e.student_id
                JOIN class c ON c.id = e.class_id
                JOIN academic_year ay ON ay.id = e.academic_year_id
                WHERE e.student_id = :studentId
                  AND e.academic_year_id = :academicYearId
                """)
                .param("studentId", studentId)
                .param("academicYearId", academicYearId)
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
                        rs.getString("concessionFrequency"),
                        rs.getString("status")
                ))
                .optional();
    }

    // Find student ID by admission number
    public Integer findStudentIdByAdmissionNumber(String admissionNumber) {

        return jdbc.sql("""
                SELECT id
                FROM student
                WHERE admission_number = :admissionNumber
                """)
                .param("admissionNumber", admissionNumber)
                .query(Integer.class)
                .optional()
                .orElse(null);
    }

    // Find enrollment ID for a student in a given academic year
    public Integer findEnrollmentId(Integer studentId, Integer yearId) {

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
                .orElse(null);
    }

    // Find the enrollment id only when the student sits in this exact class and year
    public Integer findEnrollmentIdInClass(
            Integer studentId,
            Integer classId,
            Integer yearId
    ) {

        return jdbc.sql("""
                SELECT id
                FROM enrollment
                WHERE student_id = :studentId
                  AND class_id = :classId
                  AND academic_year_id = :yearId
                  AND status = 'ACTIVE'
                """)
                .param("studentId", studentId)
                .param("classId", classId)
                .param("yearId", yearId)
                .query(Integer.class)
                .optional()
                .orElse(null);
    }

    // Current roll numbers for a set of enrollments
    public Map<Integer, Integer> findRollNumbers(List<Integer> enrollmentIds) {

        if (enrollmentIds == null || enrollmentIds.isEmpty()) {
            return Map.of();
        }

        Map<Integer, Integer> rollNumbers = new HashMap<>();
        for (Map.Entry<Integer, Integer> entry : jdbc.sql("""
                SELECT id, roll_number
                FROM enrollment
                WHERE id IN (:ids)
                """)
                .param("ids", enrollmentIds)
                .query((rs, rowNum) -> Map.entry(
                        rs.getInt("id"),
                        rs.getInt("roll_number")
                ))
                .list()) {
            rollNumbers.put(entry.getKey(), entry.getValue());
        }

        return rollNumbers;
    }

    // Move roll numbers out of the way so a reordered sheet can swap numbers
    // without tripping UNIQUE (class_id, academic_year_id, roll_number) mid-import.
    public void parkRollNumbersForReorder(List<Integer> enrollmentIds) {

        if (enrollmentIds == null || enrollmentIds.isEmpty()) {
            return;
        }

        jdbc.sql("""
                UPDATE enrollment
                SET roll_number = roll_number + 1000000
                WHERE id IN (:ids)
                """)
                .param("ids", enrollmentIds)
                .update();
    }

    public boolean rollNumberInUse(
            Integer classId,
            Integer yearId,
            Integer rollNumber,
            Integer ignoredEnrollmentId
    ) {

        return jdbc.sql("""
                SELECT id
                FROM enrollment
                WHERE class_id = :classId
                  AND academic_year_id = :yearId
                  AND roll_number = :rollNumber
                  AND id <> :ignoredEnrollmentId
                """)
                .param("classId", classId)
                .param("yearId", yearId)
                .param("rollNumber", rollNumber)
                .param("ignoredEnrollmentId", ignoredEnrollmentId)
                .query(Integer.class)
                .optional()
                .isPresent();
    }

    // Update enrollment roster fields (roll number, concession).
    // Blank cells in an imported sheet leave the stored value untouched.
    public void updateEnrollmentRoster(
            Integer enrollmentId,
            Integer rollNumber,
            Double concessionAmount,
            String concessionReason,
            String concessionFrequency
    ) {

        jdbc.sql("""
                UPDATE enrollment
                SET roll_number = COALESCE(CAST(:rollNumber AS INTEGER), roll_number),
                    concession_amount = COALESCE(CAST(:concessionAmount AS NUMERIC), concession_amount),
                    concession_reason = COALESCE(:concessionReason, concession_reason),
                    concession_frequency = COALESCE(CAST(:concessionFrequency AS VARCHAR), concession_frequency)
                WHERE id = :enrollmentId
                  AND status = 'ACTIVE'
                """)
                .param("enrollmentId", enrollmentId)
                .param("rollNumber", rollNumber)
                .param("concessionAmount", concessionAmount)
                .param("concessionReason", concessionReason)
                .param("concessionFrequency", concessionFrequency)
                .update();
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
                        rs.getString("status"),
                        null, null, null, null, null, null, null,
                        null, null, null, null, null,
                        null, null, null
                ))
                .list();
    }

    public List<RosterRow> findRosterWithDetails(
            Integer classId,
            Integer yearId
    ) {

        return jdbc.sql("""
                SELECT
                    e.id AS enrollmentId,
                    s.id AS studentId,
                    s.name AS studentName,
                    s.admission_number AS admissionNumber,
                    s.gender,
                    s.date_of_birth AS dateOfBirth,
                    s.category,
                    s.religion,
                    s.email,
                    s.date_of_admission AS dateOfAdmission,
                    s.remarks,
                    f.father_name AS fatherName,
                    f.mother_name AS motherName,
                    f.address,
                    f.contact_number AS contactNumber,
                    f.alternate_contact_number AS alternateContactNumber,
                    e.roll_number AS rollNumber,
                    e.concession_amount AS concessionAmount,
                    e.concession_reason AS concessionReason,
                    e.concession_frequency AS concessionFrequency,
                    e.status
                FROM enrollment e
                JOIN student s ON s.id = e.student_id
                JOIN family f ON f.id = s.family_id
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
                        rs.getString("status"),
                        rs.getString("gender"),
                        rs.getString("dateOfBirth"),
                        rs.getString("category"),
                        rs.getString("religion"),
                        rs.getString("email"),
                        rs.getString("dateOfAdmission"),
                        rs.getString("remarks"),
                        rs.getString("fatherName"),
                        rs.getString("motherName"),
                        rs.getString("address"),
                        rs.getString("contactNumber"),
                        rs.getString("alternateContactNumber"),
                        rs.getBigDecimal("concessionAmount") == null ? null : rs.getBigDecimal("concessionAmount").doubleValue(),
                        rs.getString("concessionReason"),
                        rs.getString("concessionFrequency")
                ))
                .list();
    }
}

