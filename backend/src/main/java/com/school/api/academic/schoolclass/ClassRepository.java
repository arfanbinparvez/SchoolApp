
package com.school.api.academic.schoolclass;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class ClassRepository {

    private static final String SELECT = """
            SELECT c.id, c.academic_year_id AS "academicYearId", c.grade, c.section,
                   c.sort_order AS "sortOrder",
                   c.is_active AS "isActive",
                   COALESCE((
                       SELECT COUNT(*)
                       FROM enrollment e
                       WHERE e.class_id = c.id
                         AND e.status = 'ACTIVE'
                   ), 0) AS "studentCount"
            FROM class c
            """;

    private final JdbcClient jdbc;

    public ClassRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public boolean academicYearExists(Integer id) {
        return jdbc.sql("SELECT EXISTS (SELECT 1 FROM academic_year WHERE id = :id)")
                .param("id", id).query(Boolean.class).single();
    }

    // Get all classes, optionally filtered by academic year
    public List<SchoolClass> findAll(Integer academicYearId) {
        StringBuilder sql = new StringBuilder(SELECT + "WHERE is_active = true");
        java.util.Map<String, Object> params = new java.util.HashMap<>();
        if (academicYearId != null) {
            sql.append(" AND academic_year_id = :academicYearId");
            params.put("academicYearId", academicYearId);
        }
        sql.append(" ORDER BY sort_order, section NULLS FIRST");
        return jdbc.sql(sql.toString())
                .params(params)
                .query(SchoolClass.class)
                .list();
    }

    // Get all deactivated classes
    public List<SchoolClass> findDeactivated(Integer academicYearId) {
    return jdbc.sql(SELECT + """
            WHERE is_active = false AND academic_year_id = :academicYearId
            ORDER BY sort_order, section NULLS FIRST
            """)
            .param("academicYearId", academicYearId)
            .query(SchoolClass.class)
            .list();
    }

    // Find a class by grade and section (regardless of active state)
    public Optional<SchoolClass> findByGradeAndSection(String grade, String section, Integer academicYearId) {
    return jdbc.sql(SELECT + """
            WHERE academic_year_id = :academicYearId
              AND LOWER(TRIM(grade)) = LOWER(TRIM(:grade))
              AND COALESCE(LOWER(TRIM(section)), '') = COALESCE(LOWER(TRIM(:section)), '')
            ORDER BY sort_order, section NULLS FIRST
            """)
            .param("grade", grade.trim())
            .param("section", section == null ? null : section.trim())
            .param("academicYearId", academicYearId)
            .query(SchoolClass.class)
            .optional();
    }

    public boolean existsSameClass(ClassRequest request, Integer academicYearId, Long excludingId) {
        return jdbc.sql("""
                SELECT EXISTS (
                    SELECT 1
                    FROM class
                    WHERE academic_year_id = :academicYearId
                      AND (CAST(:excludingId AS BIGINT) IS NULL OR id <> CAST(:excludingId AS BIGINT))
                      AND LOWER(TRIM(grade)) = LOWER(TRIM(:grade))
                      AND (
                          (:section IS NULL AND section IS NULL)
                          OR (LOWER(TRIM(section)) = LOWER(TRIM(:section)))
                      )
                )
                """)
                .param("grade", request.grade())
                .param("section", request.cleanSection())
                .param("academicYearId", academicYearId)
                .param("excludingId", excludingId)
                .query(Boolean.class)
                .single();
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
                INSERT INTO class (academic_year_id, grade, section, sort_order)
                VALUES (
                    :academicYearId,
                    :grade,
                    :section,
                    COALESCE(
                        :sortOrder,
                        (SELECT COALESCE(MAX(sort_order), 0) + 1
                         FROM class WHERE academic_year_id = :academicYearId)
                    )
                )
                RETURNING id
                """)
                .param("grade", request.grade().trim())
                .param("academicYearId", request.academicYearId())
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
                  AND is_active = true
                """)
                .param("id", id)
                .update();
    }

    // Count active enrollments in a class (across all academic years)
    public int countActiveEnrollments(long id) {
        return jdbc.sql("""
                SELECT COUNT(*)
                FROM enrollment
                WHERE class_id = :id
                  AND status = 'ACTIVE'
                """)
                .param("id", id)
                .query(Integer.class)
                .single();
    }

    // Activate a class
    public int activate(long id) {
        return jdbc.sql("""
                UPDATE class
                SET is_active = true
                WHERE id = :id
                  AND is_active = false
                """)
                .param("id", id)
                .update();
    }
}


