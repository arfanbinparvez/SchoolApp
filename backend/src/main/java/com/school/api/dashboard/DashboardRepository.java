package com.school.api.dashboard;

import com.school.api.academic.year.AcademicYearRepository;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class DashboardRepository {

    private final JdbcClient jdbc;
    private final AcademicYearRepository academicYearRepository;

    public DashboardRepository(JdbcClient jdbc, AcademicYearRepository academicYearRepository) {
        this.jdbc = jdbc;
        this.academicYearRepository = academicYearRepository;
    }

    public DashboardSummary findSummary() {
        Long currentYearId = academicYearRepository.currentId()
                .orElseThrow(() -> new IllegalStateException("No current academic year is set"));

        long totalStudents = count("""
                SELECT COUNT(*)
                FROM student s
                LEFT JOIN enrollment e ON e.student_id = s.id AND e.academic_year_id = :yearId
                WHERE e.status IS NULL OR e.status = 'ACTIVE'
                  AND NOT EXISTS (
                      SELECT 1
                      FROM enrollment_discontinuation d
                      WHERE d.enrollment_id = e.id
                  )
                """, currentYearId);

        long activeStudents = count("""
                SELECT COUNT(DISTINCT s.id)
                FROM student s
                JOIN enrollment e
                  ON e.student_id = s.id
                 AND e.academic_year_id = :yearId
                 AND e.status = 'ACTIVE'
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM enrollment_discontinuation d
                    WHERE d.enrollment_id = e.id
                )
                """, currentYearId);

        long totalFamilies = count("""
                SELECT COUNT(DISTINCT f.id)
                FROM family f
                JOIN student s ON s.family_id = f.id
                JOIN enrollment e
                  ON e.student_id = s.id
                 AND e.academic_year_id = :yearId
                 AND e.status = 'ACTIVE'
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM enrollment_discontinuation d
                    WHERE d.enrollment_id = e.id
                )
                """, currentYearId);

        long totalClasses = count("SELECT COUNT(*) FROM class WHERE academic_year_id = :yearId", currentYearId);
        long totalAcademicYears = count("SELECT COUNT(*) FROM academic_year");
        long totalUsers = count("SELECT COUNT(*) FROM app_user");
        long totalRoutes = count("SELECT COUNT(*) FROM route");
        long totalFeeKinds = count("SELECT COUNT(*) FROM fee_kind");

        return new DashboardSummary(
                totalStudents,
                activeStudents,
                totalFamilies,
                totalClasses,
                totalAcademicYears,
                totalUsers,
                totalRoutes,
                totalFeeKinds
        );
    }

    private long count(String sql, Long yearId) {
        return jdbc.sql(sql)
                .param("yearId", yearId)
                .query(Long.class)
                .single();
    }

    private long count(String sql) {
        return jdbc.sql(sql)
                .query(Long.class)
                .single();
    }
}
