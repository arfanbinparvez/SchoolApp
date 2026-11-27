
package com.school.api.security.audit;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Repository
public class AuditRepository {

    private final JdbcClient jdbc;

    public AuditRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Insert an audit entry
    public long insert(
            Integer userId,
            String action,
            String tableName,
            long rowId,
            String oldValues,
            String newValues) {

        return jdbc.sql("""
                INSERT INTO audit_log (
                    user_id,
                    action,
                    table_name,
                    row_id,
                    old_values,
                    new_values
                )
                VALUES (
                    :userId,
                    :action,
                    :tableName,
                    :rowId,
                    CAST(:oldValues AS jsonb),
                    CAST(:newValues AS jsonb)
                )
                RETURNING id
                """)
                .param("userId", userId)
                .param("action", action)
                .param("tableName", tableName)
                .param("rowId", rowId)
                .param("oldValues", oldValues)
                .param("newValues", newValues)
                .query(Long.class)
                .single();
    }

    // Find one audit entry
    public Optional<AuditResponse> findById(long id) {

        return jdbc.sql("""
                SELECT
                    a.id,
                    a.occurred_at AS "occurredAt",
                    a.user_id AS "userId",
                    COALESCE(u.full_name, u.username) AS "userName",
                    a.action,
                    a.table_name AS "tableName",
                    a.row_id AS "rowId",
                    a.old_values::text AS "oldValues",
                    a.new_values::text AS "newValues",
                    NULL::text AS "recordLabel"
                FROM audit_log a
                LEFT JOIN app_user u ON u.id = a.user_id
                WHERE a.id = :id
                """)
                .param("id", id)
                .query(AuditResponse.class)
                .optional();
    }

    // Search audit entries
    public List<AuditResponse> findAll(AuditRequest request) {

        StringBuilder sql = new StringBuilder("""
                SELECT
                    a.id,
                    a.occurred_at AS "occurredAt",
                    a.user_id AS "userId",
                    COALESCE(u.full_name, u.username) AS "userName",
                    a.action,
                    a.table_name AS "tableName",
                    a.row_id AS "rowId",
                    a.old_values::text AS "oldValues",
                    a.new_values::text AS "newValues",
                    NULL::text AS "recordLabel"
                FROM audit_log a
                LEFT JOIN app_user u ON u.id = a.user_id
                WHERE 1 = 1
                """);

        List<Object> parameters = new ArrayList<>();

        if (request.action() != null) {
            sql.append(" AND a.action = ?");
            parameters.add(request.action());
        }

        if (request.tableName() != null) {
            sql.append(" AND a.table_name = ?");
            parameters.add(request.tableName());
        }

        if (request.rowId() != null) {
            sql.append(" AND a.row_id = ?");
            parameters.add(request.rowId());
        }

        if (request.userId() != null) {
            sql.append(" AND a.user_id = ?");
            parameters.add(request.userId());
        }

        sql.append("""
                ORDER BY occurred_at DESC, id DESC
                LIMIT ? OFFSET ?
                """);

        parameters.add(request.limit());
        parameters.add(request.offset());

        var query = jdbc.sql(sql.toString());

        for (int i = 0; i < parameters.size(); i++) {
            query = query.param(i + 1, parameters.get(i));
        }

        return query.query(AuditResponse.class).list();
    }

    // Get the complete history of one database record
    public List<AuditResponse> findByTableAndRow(
            String tableName,
            long rowId) {

        return jdbc.sql("""
                SELECT
                    a.id,
                    a.occurred_at AS "occurredAt",
                    a.user_id AS "userId",
                    COALESCE(u.full_name, u.username) AS "userName",
                    a.action,
                    a.table_name AS "tableName",
                    a.row_id AS "rowId",
                    a.old_values::text AS "oldValues",
                    a.new_values::text AS "newValues",
                    NULL::text AS "recordLabel"
                FROM audit_log a
                LEFT JOIN app_user u ON u.id = a.user_id
                WHERE a.table_name = :tableName
                  AND a.row_id = :rowId
                ORDER BY occurred_at DESC, id DESC
                """)
                .param("tableName", tableName)
                .param("rowId", rowId)
                .query(AuditResponse.class)
                .list();
    }

    // Resolve display names for audit record labels
    public Map<Long, String> findIdNames(String table, Collection<Long> ids) {
        if (ids.isEmpty()) {
            return Map.of();
        }
        String inClause = ids.stream().map(id -> "?").collect(Collectors.joining(","));
        return jdbc.sql("SELECT id, name FROM " + table + " WHERE id IN (" + inClause + ")")
                .params(ids.toArray())
                .query((rs, rowNum) -> Map.entry(rs.getLong(1), rs.getString(2)))
                .list()
                .stream()
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }

    public Map<Long, String> findEnrollmentLabels(Collection<Long> ids) {
        if (ids.isEmpty()) {
            return Map.of();
        }
        String inClause = ids.stream().map(id -> "?").collect(Collectors.joining(","));
        return jdbc.sql("""
                SELECT e.id, s.name, c.grade, c.section, y.name
                FROM enrollment e
                JOIN student s ON s.id = e.student_id
                JOIN class c ON c.id = e.class_id
                JOIN academic_year y ON y.id = e.academic_year_id
                WHERE e.id IN (%s)
                """.formatted(inClause))
                .params(ids.toArray())
                .query((rs, rowNum) -> {
                    String className = rs.getString(3)
                            + (rs.getString(4) == null || rs.getString(4).isBlank() ? "" : "-" + rs.getString(4));
                    String label = rs.getString(2) + ", " + className + ", " + rs.getString(5);
                    return Map.entry(rs.getLong(1), label);
                })
                .list()
                .stream()
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }

    public Map<Long, String> findClassLabels(Collection<Long> ids) {
        if (ids.isEmpty()) {
            return Map.of();
        }
        String inClause = ids.stream().map(id -> "?").collect(Collectors.joining(","));
        return jdbc.sql("""
                SELECT c.id, c.grade, c.section, y.name
                FROM class c
                JOIN academic_year y ON y.id = c.academic_year_id
                WHERE c.id IN (%s)
                """.formatted(inClause))
                .params(ids.toArray())
                .query((rs, rowNum) -> {
                    String section = rs.getString(3);
                    String label = rs.getString(2)
                            + (section == null || section.isBlank() ? "" : "-" + section)
                            + ", " + rs.getString(4);
                    return Map.entry(rs.getLong(1), label);
                })
                .list()
                .stream()
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }
}


