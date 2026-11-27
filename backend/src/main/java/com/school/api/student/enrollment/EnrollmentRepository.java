package com.school.api.student.enrollment;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.ArrayList;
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
        List<String> setClauses = new ArrayList<>();
        setClauses.add("roll_number = :rollNumber");
        setClauses.add("concession_amount = :concessionAmount");
        setClauses.add("concession_reason = :concessionReason");
        setClauses.add("concession_frequency = :concessionFrequency");

        Map<String, Object> params = new HashMap<>();
        params.put("rollNumber", request.rollNumber());
        params.put("concessionAmount", request.concessionAmount());
        params.put("concessionReason", request.concessionReason());
        params.put("concessionFrequency", request.concessionFrequency());

        if (request.classId() != null) {
            setClauses.add("class_id = :classId");
            params.put("classId", request.classId());
        }

        if (request.academicYearId() != null) {
            setClauses.add("academic_year_id = :academicYearId");
            params.put("academicYearId", request.academicYearId());
        }

        String sql = """
                UPDATE enrollment
                SET %s
                WHERE id = :id
                  AND status = 'ACTIVE'
                """.formatted(String.join(",\n                ", setClauses));

        params.put("id", enrollmentId);

        jdbc.sql(sql)
                .params(params)
                .update();
    }

    public void insertMovement(
            Integer enrollmentId,
            Integer academicYearId,
            Integer fromClassId,
            Integer toClassId,
            Integer fromRollNumber,
            Integer toRollNumber,
            LocalDate movementDate,
            String movementType,
            String reason
    ) {
        jdbc.sql("""
                INSERT INTO enrollment_movement (
                    enrollment_id, academic_year_id, from_class_id, to_class_id,
                    from_roll_number, to_roll_number, movement_date,
                    movement_type, reason
                )
                VALUES (
                    :enrollmentId, :academicYearId, :fromClassId, :toClassId,
                    :fromRollNumber, :toRollNumber, :movementDate,
                    :movementType, :reason
                )
                """)
                .param("enrollmentId", enrollmentId)
                .param("academicYearId", academicYearId)
                .param("fromClassId", fromClassId)
                .param("toClassId", toClassId)
                .param("fromRollNumber", fromRollNumber)
                .param("toRollNumber", toRollNumber)
                .param("movementDate", movementDate)
                .param("movementType", movementType)
                .param("reason", reason)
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
                  AND status = 'ACTIVE'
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

    public List<MovementView> findMovementsByStudent(Integer studentId) {

        return jdbc.sql("""
                SELECT
                    em.id,
                    em.movement_date AS movementDate,
                    em.movement_type AS movementType,
                    em.reason,
                    em.from_class_id AS fromClassId,
                    em.to_class_id AS toClassId,
                    em.from_roll_number AS fromRollNumber,
                    em.to_roll_number AS toRollNumber,
                    c_from.grade AS fromGrade,
                    c_from.section AS fromSection,
                    c_to.grade AS toGrade,
                    c_to.section AS toSection
                FROM enrollment_movement em
                JOIN enrollment e ON e.id = em.enrollment_id
                JOIN class c_from ON c_from.id = em.from_class_id
                JOIN class c_to ON c_to.id = em.to_class_id
                WHERE e.student_id = :studentId
                ORDER BY em.movement_date DESC, em.created_at DESC
                """)
                .param("studentId", studentId)
                .query((rs, rowNum) -> new MovementView(
                        rs.getInt("id"),
                        rs.getDate("movementDate") != null ? rs.getDate("movementDate").toLocalDate() : null,
                        rs.getString("movementType"),
                        rs.getString("reason"),
                        rs.getInt("fromClassId"),
                        rs.getInt("toClassId"),
                        rs.getInt("fromRollNumber"),
                        rs.getInt("toRollNumber"),
                        rs.getString("fromGrade"),
                        rs.getString("fromSection"),
                        rs.getString("toGrade"),
                        rs.getString("toSection")
                ))
                .list();
    }

    public record MovementView(
            Integer id,
            java.time.LocalDate movementDate,
            String movementType,
            String reason,
            Integer fromClassId,
            Integer toClassId,
            Integer fromRollNumber,
            Integer toRollNumber,
            String fromGrade,
            String fromSection,
            String toGrade,
            String toSection
    ) {}
}

