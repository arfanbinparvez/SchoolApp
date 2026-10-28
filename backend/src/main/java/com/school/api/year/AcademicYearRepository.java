
package com.school.api.year;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Repository
public class AcademicYearRepository {

    private static final String SELECT = """
            select
                id,
                name,
                start_date as "startDate",
                end_date as "endDate",
                is_current as "isCurrent"
            from academic_year
            """;

    private final JdbcClient jdbc;

    public AcademicYearRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<AcademicYear> findAll() {
        return jdbc.sql(SELECT + " order by start_date desc")
                .query(AcademicYear.class).list();
    }

    public Optional<AcademicYear> findById(long id) {
        return jdbc.sql(SELECT + " where id = :id")
                .param("id", id)
                .query(AcademicYear.class).optional();
    }

    public Optional<AcademicYear> findCurrent() {
        return jdbc.sql(SELECT + " where is_current limit 1")
                .query(AcademicYear.class).optional();
    }

    public Optional<Long> currentId() {
        return findCurrent().map(AcademicYear::id);
    }

    public long insert(AcademicYearRequest request) {
        return jdbc.sql("""
                insert into academic_year (name, start_date, end_date)
                values (:name, :start, :end)
                returning id
                """)
                .param("name", request.name().trim())
                .param("start", request.startDate())
                .param("end", request.endDate())
                .query(Long.class).single();
    }

    public int update(long id, AcademicYearRequest request) {
        return jdbc.sql("""
                update academic_year
                set name = :name,
                    start_date = :start,
                    end_date = :end
                where id = :id
                """)
                .param("name", request.name().trim())
                .param("start", request.startDate())
                .param("end", request.endDate())
                .param("id", id)
                .update();
    }

    @Transactional
    public void makeCurrent(long id) {
        jdbc.sql("update academic_year set is_current = false where is_current")
                .update();

        int updated = jdbc.sql("""
                update academic_year
                set is_current = true
                where id = :id
                """)
                .param("id", id)
                .update();

        if (updated == 0) {
            throw new IllegalArgumentException(
                    "Academic year not found: " + id);
        }
    }

    public int delete(long id) {
        return jdbc.sql("delete from academic_year where id = :id")
                .param("id", id)
                .update();
    }
}
