
package com.school.api.security.audit;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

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
                    id,
                    occurred_at AS "occurredAt",
                    user_id AS "userId",
                    action,
                    table_name AS "tableName",
                    row_id AS "rowId",
                    old_values::text AS "oldValues",
                    new_values::text AS "newValues"
                FROM audit_log
                WHERE id = :id
                """)
                .param("id", id)
                .query(AuditResponse.class)
                .optional();
    }

    // Search audit entries
    public List<AuditResponse> findAll(AuditRequest request) {

        StringBuilder sql = new StringBuilder("""
                SELECT
                    id,
                    occurred_at AS "occurredAt",
                    user_id AS "userId",
                    action,
                    table_name AS "tableName",
                    row_id AS "rowId",
                    old_values::text AS "oldValues",
                    new_values::text AS "newValues"
                FROM audit_log
                WHERE 1 = 1
                """);

        List<Object> parameters = new ArrayList<>();

        if (request.action() != null) {
            sql.append(" AND action = ?");
            parameters.add(request.action());
        }

        if (request.tableName() != null) {
            sql.append(" AND table_name = ?");
            parameters.add(request.tableName());
        }

        if (request.rowId() != null) {
            sql.append(" AND row_id = ?");
            parameters.add(request.rowId());
        }

        if (request.userId() != null) {
            sql.append(" AND user_id = ?");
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
                    id,
                    occurred_at AS "occurredAt",
                    user_id AS "userId",
                    action,
                    table_name AS "tableName",
                    row_id AS "rowId",
                    old_values::text AS "oldValues",
                    new_values::text AS "newValues"
                FROM audit_log
                WHERE table_name = :tableName
                  AND row_id = :rowId
                ORDER BY occurred_at DESC, id DESC
                """)
                .param("tableName", tableName)
                .param("rowId", rowId)
                .query(AuditResponse.class)
                .list();
    }
}


