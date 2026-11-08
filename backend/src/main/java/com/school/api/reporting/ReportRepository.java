package com.school.api.reporting;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class ReportRepository {

    private final JdbcClient jdbc;

    public ReportRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public ReportSummary findAdminSummary() {
        return new ReportSummary(
                "admin",
                "Operational dashboard summary",
                "Generated from the current operational data",
                count("SELECT COUNT(*) FROM student"),
                count("SELECT COUNT(*) FROM enrollment WHERE status = 'ACTIVE'"),
                count("SELECT COUNT(*) FROM family"),
                count("SELECT COUNT(*) FROM class WHERE academic_year_id = (SELECT id FROM academic_year WHERE is_current)"),
                count("SELECT COUNT(*) FROM academic_year"),
                count("SELECT COUNT(*) FROM app_user"),
                count("SELECT COUNT(*) FROM route"),
                count("SELECT COUNT(*) FROM fee_kind")
        );
    }

    private long count(String sql) {
        return jdbc.sql(sql)
                .query(Long.class)
                .single();
    }
}
