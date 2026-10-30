package com.school.api.studentroute;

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
                    end_date AS "endDate"
                FROM student_route
                WHERE enrollment_id = :enrollmentId
                ORDER BY start_date DESC, id DESC
                """)
                .param("enrollmentId", enrollmentId)
                .query(StudentRouteResponse.class)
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
                    end_date AS "endDate"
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
                    end_date AS "endDate"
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
            LocalDate startDate) {

        return jdbcClient.sql("""
                INSERT INTO student_route (
                    enrollment_id,
                    route_id,
                    start_date
                )
                VALUES (
                    :enrollmentId,
                    :routeId,
                    :startDate
                )
                RETURNING id
                """)
                .param("enrollmentId", enrollmentId)
                .param("routeId", routeId)
                .param("startDate", startDate)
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