package com.school.api.finance.feekind;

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
                WHERE is_deleted = false
                ORDER BY name
                """)
                .query(FeeKindResponse.class)
                .list();
    }

    // Find a fee kind by ID (including deleted ones)
    public Optional<FeeKindResponse> findByIdIncludingDeleted(long id) {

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

    // Get all fee kinds including deleted ones
    public List<FeeKindResponse> findAllIncludingDeleted() {

        return jdbc.sql("""
                SELECT
                    id,
                    name,
                    frequency,
                    description,
                    is_compulsory AS "isCompulsory",
                    is_active AS "isActive"
                FROM fee_kind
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
                  AND is_deleted = false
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
                  AND is_deleted = false
                """)
                .param("name", request.name().trim())
                .param("frequency", request.frequency())
                .param("description", request.description())
                .param("isCompulsory", request.isCompulsory())
                .param("id", id)
                .update();
    }

    // Activate a fee kind (also restores soft-deleted ones)
    public int activate(long id) {

        return jdbc.sql("""
                UPDATE fee_kind
                SET is_active = true,
                    is_deleted = false
                WHERE id = :id
                  AND is_active = false
                """)
                .param("id", id)
                .update();
    }

    // Hard delete a fee kind. Cascades to fee_charge, fee_payment, fee_structure, route_fare rows.
    public int delete(long id) {

        return jdbc.sql("""
                DELETE FROM fee_kind
                WHERE id = :id
                """)
                .param("id", id)
                .update();
    }

    // Count fee_charge and fee_payment rows referencing this fee kind
    public int countAssignments(long id) {

        Integer chargeCount = jdbc.sql("""
                SELECT COUNT(*)
                FROM fee_charge
                WHERE fee_kind_id = :id
                """)
                .param("id", id)
                .query(Integer.class)
                .single();

        Integer paymentCount = jdbc.sql("""
                SELECT COUNT(*)
                FROM fee_payment
                WHERE fee_kind_id = :id
                """)
                .param("id", id)
                .query(Integer.class)
                .single();

        return (chargeCount != null ? chargeCount : 0) + (paymentCount != null ? paymentCount : 0);
    }

    public List<String> findAppliedMonths(long id) {
        return jdbc.sql("""
                SELECT DISTINCT to_char(fc.charge_date, 'YYYY-MM') AS applied_month
                FROM fee_charge fc
                WHERE fc.fee_kind_id = :id
                ORDER BY applied_month DESC
                """)
                .param("id", id)
                .query(String.class)
                .list();
    }

    public List<String> findAppliedClasses(long id) {
        return jdbc.sql("""
                SELECT DISTINCT class_name
                FROM (
                    SELECT concat_ws(' ', c.grade, c.section) AS class_name
                    FROM fee_structure fs
                    JOIN class c ON c.id = fs.class_id
                    WHERE fs.fee_kind_id = :id
                    UNION
                    SELECT concat_ws(' ', c.grade, c.section) AS class_name
                    FROM fee_charge fc
                    JOIN enrollment e ON e.id = fc.enrollment_id
                    JOIN class c ON c.id = e.class_id
                    WHERE fc.fee_kind_id = :id
                ) applied
                WHERE class_name IS NOT NULL
                ORDER BY class_name
                """)
                .param("id", id)
                .query(String.class)
                .list();
    }
}

