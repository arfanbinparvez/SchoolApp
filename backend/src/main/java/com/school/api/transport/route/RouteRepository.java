package com.school.api.transport.route;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class RouteRepository {

    private final JdbcClient jdbc;

    public RouteRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Get all routes so inactive routes remain identifiable in assignment history.
    public List<RouteResponse> findAll() {

        return jdbc.sql("""
                SELECT
                    id,
                    name,
                    is_active AS "isActive"
                FROM route
                ORDER BY name
                """)
                .query(RouteResponse.class)
                .list();
    }

    // Find a route by ID
    public Optional<RouteResponse> findById(long id) {

        return jdbc.sql("""
                SELECT
                    id,
                    name,
                    is_active AS "isActive"
                FROM route
                WHERE id = :id
                """)
                .param("id", id)
                .query(RouteResponse.class)
                .optional();
    }

    // Create a route
    public long insert(String name) {

        return jdbc.sql("""
                INSERT INTO route (name)
                VALUES (:name)
                RETURNING id
                """)
                .param("name", name.trim())
                .query(Long.class)
                .single();
    }

    // Update an active route
    public int update(long id, String name) {

        return jdbc.sql("""
                UPDATE route
                SET name = :name
                WHERE id = :id
                  AND is_active = true
                """)
                .param("name", name.trim())
                .param("id", id)
                .update();
    }

    // Activate a route
    public int activate(long id) {

        return jdbc.sql("""
                UPDATE route
                SET is_active = true
                WHERE id = :id
                  AND is_active = false
                """)
                .param("id", id)
                .update();
    }

    // Delete a route (hard delete). Cascades to student_route and route_fare rows.
    public int delete(long id) {

        return jdbc.sql("""
                DELETE FROM route
                WHERE id = :id
                """)
                .param("id", id)
                .update();
    }
}

