
package com.school.api.transport.routefare;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Repository
public class RouteFareRepository {

    private final JdbcClient jdbc;

    public RouteFareRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    private static final String FARE_SELECT = """
            SELECT
                rf.id,

                rf.route_id AS "routeId",
                r.name AS "routeName",

                rf.academic_year_id AS "academicYearId",
                ay.name AS "academicYearName",

                rf.fee_kind_id AS "feeKindId",
                fk.name AS "feeKindName",

                rf.monthly_fare AS "monthlyFare"

            FROM route_fare rf

            JOIN route r
                ON r.id = rf.route_id

            JOIN academic_year ay
                ON ay.id = rf.academic_year_id

            LEFT JOIN fee_kind fk
                ON fk.id = rf.fee_kind_id
            """;

    public List<RouteFareResponse.Fare> findAll(
            Long routeId,
            Long academicYearId) {

        StringBuilder sql = new StringBuilder(FARE_SELECT);
        sql.append(" WHERE 1 = 1 ");

        if (routeId != null) {
            sql.append(" AND rf.route_id = :routeId ");
        }

        if (academicYearId != null) {
            sql.append(" AND rf.academic_year_id = :academicYearId ");
        }

        sql.append("""
                ORDER BY
                    ay.start_date DESC,
                    r.name
                """);

        var statement = jdbc.sql(sql.toString());

        if (routeId != null) {
            statement.param("routeId", routeId);
        }

        if (academicYearId != null) {
            statement.param("academicYearId", academicYearId);
        }

        return statement
                .query(RouteFareResponse.Fare.class)
                .list();
    }

    public Optional<RouteFareResponse.Fare> findById(long id) {

        return jdbc.sql(FARE_SELECT + """
                WHERE rf.id = :id
                """)
                .param("id", id)
                .query(RouteFareResponse.Fare.class)
                .optional();
    }

    public boolean activeRouteExists(long routeId) {

        Integer count = jdbc.sql("""
                SELECT COUNT(*)
                FROM route
                WHERE id = :id
                  AND is_active = true
                """)
                .param("id", routeId)
                .query(Integer.class)
                .single();

        return count > 0;
    }

    public boolean academicYearExists(long academicYearId) {

        Integer count = jdbc.sql("""
                SELECT COUNT(*)
                FROM academic_year
                WHERE id = :id
                """)
                .param("id", academicYearId)
                .query(Integer.class)
                .single();

        return count > 0;
    }

    public boolean activeMonthlyFeeKindExists(long feeKindId) {
        return Boolean.TRUE.equals(jdbc.sql("""
                SELECT EXISTS (
                    SELECT 1 FROM fee_kind
                    WHERE id = :id AND is_active = true AND frequency = 'monthly'
                )
                """)
                .param("id", feeKindId)
                .query(Boolean.class)
                .single());
    }

    public Optional<BigDecimal> findAmountForUpdate(long id) {

        return jdbc.sql("""
                SELECT monthly_fare
                FROM route_fare
                WHERE id = :id
                FOR UPDATE
                """)
                .param("id", id)
                .query(BigDecimal.class)
                .optional();
    }

    public long insert(
            long routeId,
            long academicYearId,
            long feeKindId,
            BigDecimal monthlyFare) {

        return jdbc.sql("""
                INSERT INTO route_fare (
                    route_id,
                    academic_year_id,
                    fee_kind_id,
                    monthly_fare
                )
                VALUES (
                    :routeId,
                    :academicYearId,
                    :feeKindId,
                    :monthlyFare
                )
                RETURNING id
                """)
                .param("routeId", routeId)
                .param("academicYearId", academicYearId)
                .param("feeKindId", feeKindId)
                .param("monthlyFare", monthlyFare)
                .query(Long.class)
                .single();
    }

    public void updateAmount(
            long id,
            long feeKindId,
            BigDecimal monthlyFare) {

        jdbc.sql("""
                UPDATE route_fare
                SET fee_kind_id = :feeKindId,
                    monthly_fare = :monthlyFare
                WHERE id = :id
                """)
                .param("feeKindId", feeKindId)
                .param("monthlyFare", monthlyFare)
                .param("id", id)
                .update();
    }

    public void insertHistory(
            long routeFareId,
            BigDecimal oldAmount,
            BigDecimal newAmount,
            java.time.LocalDate effectiveDate,
            long changedBy,
            String remarks) {

        jdbc.sql("""
                INSERT INTO route_fare_history (
                    route_fare_id,
                    old_amount,
                    new_amount,
                    effective_date,
                    changed_by,
                    remarks
                )
                VALUES (
                    :routeFareId,
                    :oldAmount,
                    :newAmount,
                    :effectiveDate,
                    :changedBy,
                    :remarks
                )
                """)
                .param("routeFareId", routeFareId)
                .param("oldAmount", oldAmount)
                .param("newAmount", newAmount)
                .param("effectiveDate", effectiveDate)
                .param("changedBy", changedBy)
                .param("remarks", remarks)
                .update();
    }

    public List<RouteFareResponse.History> findHistory(
            long routeFareId) {

        return jdbc.sql("""
                SELECT
                    h.id,
                    h.route_fare_id AS "routeFareId",

                    h.old_amount AS "oldAmount",
                    h.new_amount AS "newAmount",

                    h.effective_date AS "effectiveDate",

                    h.changed_by AS "changedBy",
                    u.full_name AS "changedByName",

                    h.remarks,
                    h.created_at AS "createdAt"

                FROM route_fare_history h

                JOIN app_user u
                    ON u.id = h.changed_by

                WHERE h.route_fare_id = :routeFareId

                ORDER BY
                    h.effective_date DESC,
                    h.created_at DESC
                """)
                .param("routeFareId", routeFareId)
                .query(RouteFareResponse.History.class)
                .list();
    }
}


