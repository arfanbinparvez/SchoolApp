package com.school.api.transport.studentroute;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class StudentRouteRepository {

    private final JdbcClient jdbcClient;

    public StudentRouteRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public boolean enrollmentExists(long enrollmentId) {
        Integer count = jdbcClient.sql("""
                SELECT COUNT(*)
                FROM enrollment
                WHERE id = :id
                """)
                .param("id", enrollmentId)
                .query(Integer.class)
                .single();

        return count > 0;
    }

    public boolean activeEnrollmentBelongsToCurrentYear(long enrollmentId) {
        Integer count = jdbcClient.sql("""
                SELECT COUNT(*)
                FROM enrollment e
                JOIN academic_year ay ON ay.id = e.academic_year_id
                WHERE e.id = :id
                  AND e.status = 'ACTIVE'
                  AND ay.is_current = true
                """)
                .param("id", enrollmentId)
                .query(Integer.class)
                .single();
        return count > 0;
    }

    public boolean routeExists(long routeId) {
        Integer count = jdbcClient.sql("""
                SELECT COUNT(*)
                FROM route
                WHERE id = :id
                """)
                .param("id", routeId)
                .query(Integer.class)
                .single();

        return count > 0;
    }

    public List<StudentRouteResponse> findHistoryByEnrollment(
            long enrollmentId) {

        return jdbcClient.sql("""
                SELECT
                    id,
                    enrollment_id AS "enrollmentId",
                    route_id AS "routeId",
                    start_date AS "startDate",
                    end_date AS "endDate",
                    reason
                FROM student_route
                WHERE enrollment_id = :enrollmentId
                ORDER BY start_date DESC, id DESC
                """)
                .param("enrollmentId", enrollmentId)
                .query(StudentRouteResponse.class)
                .list();
    }

    public List<RouteStudentResponse> findCurrentStudentsByRoute(long routeId) {
        return jdbcClient.sql("""
                SELECT
                    s.id AS "studentId",
                    s.name AS "studentName",
                    concat_ws(' ', c.grade, c.section) AS "className",
                    f.father_name AS "fatherName",
                    f.contact_number AS "contact",
                    f.address AS "address"
                FROM student_route sr
                JOIN enrollment e ON e.id = sr.enrollment_id
                JOIN student s ON s.id = e.student_id
                JOIN family f ON f.id = s.family_id
                JOIN class c ON c.id = e.class_id
                JOIN academic_year ay ON ay.id = e.academic_year_id
                WHERE sr.route_id = :routeId
                  AND sr.end_date IS NULL
                  AND e.status = 'ACTIVE'
                  AND ay.is_current = true
                ORDER BY s.name, s.admission_number
                """)
                .param("routeId", routeId)
                .query(RouteStudentResponse.class)
                .list();
    }

    public Optional<StudentRouteResponse> findCurrentByEnrollment(
            long enrollmentId) {

        return jdbcClient.sql("""
                SELECT
                    id,
                    enrollment_id AS "enrollmentId",
                    route_id AS "routeId",
                    start_date AS "startDate",
                    end_date AS "endDate",
                    reason
                FROM student_route
                WHERE enrollment_id = :enrollmentId
                  AND end_date IS NULL
                """)
                .param("enrollmentId", enrollmentId)
                .query(StudentRouteResponse.class)
                .optional();
    }

    public Optional<StudentRouteResponse> findById(long id) {

        return jdbcClient.sql("""
                SELECT
                    id,
                    enrollment_id AS "enrollmentId",
                    route_id AS "routeId",
                    start_date AS "startDate",
                    end_date AS "endDate",
                    reason
                FROM student_route
                WHERE id = :id
                """)
                .param("id", id)
                .query(StudentRouteResponse.class)
                .optional();
    }

    public long insert(
            long enrollmentId,
            long routeId,
            LocalDate startDate,
            String reason) {

        return jdbcClient.sql("""
                INSERT INTO student_route (
                    enrollment_id,
                    route_id,
                    start_date,
                    reason
                )
                VALUES (
                    :enrollmentId,
                    :routeId,
                    :startDate,
                    :reason
                )
                RETURNING id
                """)
                .param("enrollmentId", enrollmentId)
                .param("routeId", routeId)
                .param("startDate", startDate)
                .param("reason", reason == null ? null : reason.trim())
                .query(Long.class)
                .single();
    }

    public int endAssignment(
            long id,
            LocalDate endDate) {

        return jdbcClient.sql("""
                UPDATE student_route
                SET end_date = :endDate
                WHERE id = :id
                  AND end_date IS NULL
                  AND start_date <= :endDate
                """)
                .param("id", id)
                .param("endDate", endDate)
                .update();
    }
}

