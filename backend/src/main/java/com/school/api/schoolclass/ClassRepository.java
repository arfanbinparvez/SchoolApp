
package com.school.api.schoolclass;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class ClassRepository {

    private static final String SELECT = """
            SELECT id, grade, section,
                   sort_order AS "sortOrder",
                   is_active AS "isActive"
            FROM class
            """;

    private final JdbcClient jdbc;

    public ClassRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Get all classes
    public List<SchoolClass> findAll() {
    return jdbc.sql(SELECT + """
            WHERE is_active = true
            ORDER BY sort_order, section NULLS FIRST
            """)
            .query(SchoolClass.class)
            .list();
}

    // Find a class by ID
    public Optional<SchoolClass> findById(long id) {
        return jdbc.sql(SELECT + " WHERE id = :id")
                .param("id", id)
                .query(SchoolClass.class)
                .optional();
    }

    // Create a new class
    public long insert(ClassRequest request) {
        return jdbc.sql("""
                INSERT INTO class (grade, section, sort_order)
                VALUES (
                    :grade,
                    :section,
                    COALESCE(
                        :sortOrder,
                        (SELECT COALESCE(MAX(sort_order), 0) + 1
                         FROM class)
                    )
                )
                RETURNING id
                """)
                .param("grade", request.grade().trim())
                .param("section", request.cleanSection())
                .param("sortOrder", request.sortOrder())
                .query(Long.class)
                .single();
    }

    // Update an existing class
    public int update(long id, ClassRequest request) {
    return jdbc.sql("""
            UPDATE class
            SET grade = :grade,
                section = :section,
                sort_order = COALESCE(:sortOrder, sort_order)
            WHERE id = :id AND is_active = true
            """)
            .param("grade", request.grade().trim())
            .param("section", request.cleanSection())
            .param("sortOrder", request.sortOrder())
            .param("id", id)
            .update();
    }

    // Deactivate a class instead of permanently deleting it
    public int deactivate(long id) {
        return jdbc.sql("""
                UPDATE class
                SET is_active = false
                WHERE id = :id
                """)
                .param("id", id)
                .update();
    }
}
