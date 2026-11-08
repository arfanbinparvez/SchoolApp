
package com.school.api.student.movement;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class MovementRepository {

    private final JdbcClient jdbc;

    public MovementRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Details of the student's current active enrollment
    public Optional<EnrollmentForMovement> findActiveEnrollment(
            Integer enrollmentId
    ) {
        return jdbc.sql("""
                SELECT
                    e.id,
                    e.student_id,
                    s.name AS student_name,
                    e.class_id,
                    e.academic_year_id,
                    e.roll_number
                FROM enrollment e
                JOIN student s ON s.id = e.student_id
                WHERE e.id = :id
                  AND e.status = 'ACTIVE'
                """)
                .param("id", enrollmentId)
                .query((rs, rowNum) -> new EnrollmentForMovement(
                        rs.getInt("id"),
                        rs.getInt("student_id"),
                        rs.getString("student_name"),
                        rs.getInt("class_id"),
                        rs.getInt("academic_year_id"),
                        rs.getInt("roll_number")
                ))
                .optional();
        }

        //Check if enrollment exists
   public boolean enrollmentExists(Integer enrollmentId) {
        return jdbc.sql("""
            SELECT id
            FROM enrollment
            WHERE id = :id
            """)
            .param("id", enrollmentId)
            .query(Integer.class)
            .optional()
            .isPresent();
        }
    // Check that destination class is active
    public boolean classExists(Integer classId, Integer academicYearId) {
        return jdbc.sql("""
                SELECT id
                FROM class
                WHERE id = :id
                  AND is_active = true
                  AND academic_year_id = :academicYearId
                """)
                .param("id", classId)
                .param("academicYearId", academicYearId)
                .query(Integer.class)
                .optional()
                .isPresent();
        }

    // Generate the next roll number in the destination class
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

    // Check duplicate roll number, excluding this student's enrollment
    public boolean rollNumberExists(
            Integer classId,
            Integer yearId,
            Integer rollNumber,
            Integer enrollmentId
    ) {
        return jdbc.sql("""
                SELECT id
                FROM enrollment
                WHERE class_id = :classId
                  AND academic_year_id = :yearId
                  AND roll_number = :rollNumber
                  AND id <> :enrollmentId
                """)
                .param("classId", classId)
                .param("yearId", yearId)
                .param("rollNumber", rollNumber)
                .param("enrollmentId", enrollmentId)
                .query(Integer.class)
                .optional()
                .isPresent();
    }

    // Update the student's current class and roll number
    public int updateEnrollment(
            Integer enrollmentId,
            Integer toClassId,
            Integer toRollNumber
    ) {
        return jdbc.sql("""
                UPDATE enrollment
                SET class_id = :classId,
                    roll_number = :rollNumber
                WHERE id = :id
                  AND status = 'ACTIVE'
                """)
                .param("classId", toClassId)
                .param("rollNumber", toRollNumber)
                .param("id", enrollmentId)
                .update();
    }

    // Save movement history
    public Integer insertMovement(
            Integer enrollmentId,
            Integer academicYearId,
            Integer fromClassId,
            Integer toClassId,
            Integer fromRollNumber,
            Integer toRollNumber,
            MovementRequest request
    ) {
        return jdbc.sql("""
                INSERT INTO enrollment_movement (
                    enrollment_id,
                    academic_year_id,
                    from_class_id,
                    to_class_id,
                    from_roll_number,
                    to_roll_number,
                    movement_date,
                    reason,
                    remarks
                )
                VALUES (
                    :enrollmentId,
                    :academicYearId,
                    :fromClassId,
                    :toClassId,
                    :fromRollNumber,
                    :toRollNumber,
                    :movementDate,
                    :reason,
                    :remarks
                )
                RETURNING id
                """)
                .param("enrollmentId", enrollmentId)
                .param("academicYearId", academicYearId)
                .param("fromClassId", fromClassId)
                .param("toClassId", toClassId)
                .param("fromRollNumber", fromRollNumber)
                .param("toRollNumber", toRollNumber)
                .param("movementDate", request.movementDate())
                .param("reason", request.reason())
                .param("remarks", request.remarks())
                .query(Integer.class)
                .single();
    }

    // Retrieve one movement record
    public Optional<MovementView> findMovement(Integer movementId) {
        return jdbc.sql("""
                SELECT
                    m.id,
                    m.enrollment_id,
                    e.student_id,
                    s.name AS student_name,

                    m.from_class_id,
                    CONCAT(c1.grade, '-', c1.section) AS from_class,

                    m.to_class_id,
                    CONCAT(c2.grade, '-', c2.section) AS to_class,

                    m.from_roll_number,
                    m.to_roll_number,
                    m.movement_date,
                    m.reason,
                    m.remarks
                FROM enrollment_movement m
                JOIN enrollment e ON e.id = m.enrollment_id
                JOIN student s ON s.id = e.student_id
                JOIN class c1 ON c1.id = m.from_class_id
                JOIN class c2 ON c2.id = m.to_class_id
                WHERE m.id = :id
                """)
                .param("id", movementId)
                .query((rs, rowNum) -> new MovementView(
                        rs.getInt("id"),
                        rs.getInt("enrollment_id"),
                        rs.getInt("student_id"),
                        rs.getString("student_name"),
                        rs.getInt("from_class_id"),
                        rs.getString("from_class"),
                        rs.getInt("to_class_id"),
                        rs.getString("to_class"),
                        rs.getInt("from_roll_number"),
                        rs.getInt("to_roll_number"),
                        rs.getDate("movement_date").toLocalDate(),
                        rs.getString("reason"),
                        rs.getString("remarks")
                ))
                .optional();
    }

    // Retrieve all movement records for an enrollment
    public List<MovementView> findHistory(Integer enrollmentId) {
        return jdbc.sql("""
                SELECT
                    m.id,
                    m.enrollment_id,
                    e.student_id,
                    s.name AS student_name,

                    m.from_class_id,
                    CONCAT(c1.grade, '-', c1.section) AS from_class,

                    m.to_class_id,
                    CONCAT(c2.grade, '-', c2.section) AS to_class,

                    m.from_roll_number,
                    m.to_roll_number,
                    m.movement_date,
                    m.reason,
                    m.remarks
                FROM enrollment_movement m
                JOIN enrollment e ON e.id = m.enrollment_id
                JOIN student s ON s.id = e.student_id
                JOIN class c1 ON c1.id = m.from_class_id
                JOIN class c2 ON c2.id = m.to_class_id
                WHERE m.enrollment_id = :enrollmentId
                ORDER BY m.movement_date DESC, m.id DESC
                """)
                .param("enrollmentId", enrollmentId)
                .query((rs, rowNum) -> new MovementView(
                        rs.getInt("id"),
                        rs.getInt("enrollment_id"),
                        rs.getInt("student_id"),
                        rs.getString("student_name"),
                        rs.getInt("from_class_id"),
                        rs.getString("from_class"),
                        rs.getInt("to_class_id"),
                        rs.getString("to_class"),
                        rs.getInt("from_roll_number"),
                        rs.getInt("to_roll_number"),
                        rs.getDate("movement_date").toLocalDate(),
                        rs.getString("reason"),
                        rs.getString("remarks")
                ))
                .list();
    }

    // Internal data record
    public record EnrollmentForMovement(
            Integer enrollmentId,
            Integer studentId,
            String studentName,
            Integer classId,
            Integer academicYearId,
            Integer rollNumber
    ) {}
}


