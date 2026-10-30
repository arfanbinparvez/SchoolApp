package com.school.api.feekind;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class FeeKindRepository {

    private final JdbcClient jdbc;

    public FeeKindRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Get all active fee kinds
    public List<FeeKindResponse> findAll() {

        return jdbc.sql("""
                SELECT
                    id,
                    name,
                    frequency,
                    description,
                    is_compulsory AS "isCompulsory",
                    is_active AS "isActive"
                FROM fee_kind
                WHERE is_active = true
                ORDER BY name
                """)
                .query(FeeKindResponse.class)
                .list();
    }

    // Find a fee kind by ID
    public Optional<FeeKindResponse> findById(long id) {

        return jdbc.sql("""
                SELECT
                    id,
                    name,
                    frequency,
                    description,
                    is_compulsory AS "isCompulsory",
                    is_active AS "isActive"
                FROM fee_kind
                WHERE id = :id
                """)
                .param("id", id)
                .query(FeeKindResponse.class)
                .optional();
    }

    // Create a fee kind
    public long insert(FeeKindRequest request) {

        return jdbc.sql("""
                INSERT INTO fee_kind (
                    name,
                    frequency,
                    description,
                    is_compulsory
                )
                VALUES (
                    :name,
                    :frequency,
                    :description,
                    :isCompulsory
                )
                RETURNING id
                """)
                .param("name", request.name().trim())
                .param("frequency", request.frequency())
                .param("description", request.description())
                .param("isCompulsory", request.isCompulsory())
                .query(Long.class)
                .single();
    }

    // Update a fee kind
    public int update(long id, FeeKindRequest request) {

        return jdbc.sql("""
                UPDATE fee_kind
                SET
                    name = :name,
                    frequency = :frequency,
                    description = :description,
                    is_compulsory = :isCompulsory
                WHERE id = :id
                  AND is_active = true
                """)
                .param("name", request.name().trim())
                .param("frequency", request.frequency())
                .param("description", request.description())
                .param("isCompulsory", request.isCompulsory())
                .param("id", id)
                .update();
    }

    // Activate a fee kind
    public int activate(long id) {

        return jdbc.sql("""
                UPDATE fee_kind
                SET is_active = true
                WHERE id = :id
                  AND is_active = false
                """)
                .param("id", id)
                .update();
    }

    // Deactivate a fee kind
    public int deactivate(long id) {

        return jdbc.sql("""
                UPDATE fee_kind
                SET is_active = false
                WHERE id = :id
                  AND is_active = true
                """)
                .param("id", id)
                .update();
    }
}