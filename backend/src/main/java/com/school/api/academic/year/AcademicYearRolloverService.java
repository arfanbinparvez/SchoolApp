package com.school.api.academic.year;

import com.school.api.common.BadRequestException;
import com.school.api.common.NotFoundException;
import com.school.api.security.audit.AuditService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
public class AcademicYearRolloverService {

    private final AcademicYearRepository years;
    private final JdbcClient jdbc;
    private final AuditService auditService;

    public AcademicYearRolloverService() {
        this(null, null, null);
    }

    public AcademicYearRolloverService(
            AcademicYearRepository years,
            JdbcClient jdbc) {
        this(years, jdbc, null);
    }

    @Autowired
    public AcademicYearRolloverService(
            AcademicYearRepository years,
            JdbcClient jdbc,
            AuditService auditService) {
        this.years = years;
        this.jdbc = jdbc;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public AcademicYearRolloverResult preview(long sourceYearId, long targetYearId) {
        AcademicYear source = years.findById(sourceYearId)
                .orElseThrow(() -> new NotFoundException("Source academic year not found"));

        AcademicYear target = years.findById(targetYearId)
                .orElseThrow(() -> new NotFoundException("Target academic year not found"));

        if (source.id() == target.id()) {
            throw new BadRequestException("Source and target academic years must be different");
        }

        List<EnrollmentRow> rows = jdbc.sql("""
                SELECT e.student_id AS "studentId",
                       e.class_id AS "classId",
                       e.roll_number AS "rollNumber",
                       e.concession_amount AS "concessionAmount",
                       e.concession_reason AS "concessionReason"
                FROM enrollment e
                WHERE e.academic_year_id = :sourceYearId
                  AND e.status = 'ACTIVE'
                ORDER BY e.student_id
                """)
                .param("sourceYearId", sourceYearId)
                .query((rs, rowNum) -> new EnrollmentRow(
                        rs.getLong("studentId"),
                        rs.getLong("classId"),
                        rs.getInt("rollNumber"),
                        rs.getBigDecimal("concessionAmount"),
                        rs.getString("concessionReason")
                ))
                .list();

        int skipped = 0;
        for (EnrollmentRow row : rows) {
            if (findEquivalentClassId(row.classId(), Math.toIntExact(targetYearId)) == null) {
                skipped++;
                continue;
            }
            boolean alreadyExists = jdbc.sql("""
                    SELECT 1
                    FROM enrollment
                    WHERE student_id = :studentId
                      AND academic_year_id = :targetYearId
                    LIMIT 1
                    """)
                    .param("studentId", row.studentId())
                    .param("targetYearId", targetYearId)
                    .query(Integer.class)
                    .optional()
                    .isPresent();

            if (alreadyExists) {
                skipped++;
            }
        }

        return new AcademicYearRolloverResult(
                sourceYearId,
                targetYearId,
                rows.size() - skipped,
                skipped,
                "ROLL_OVER_PREVIEW"
        );
    }

    @Transactional
    public AcademicYearRolloverResult rollover(long sourceYearId, long targetYearId) {
        AcademicYear source = years.findById(sourceYearId)
                .orElseThrow(() -> new NotFoundException("Source academic year not found"));

        AcademicYear target = years.findById(targetYearId)
                .orElseThrow(() -> new NotFoundException("Target academic year not found"));

        if (source.id() == target.id()) {
            throw new BadRequestException("Source and target academic years must be different");
        }

        List<EnrollmentRow> rows = jdbc.sql("""
                SELECT e.student_id AS "studentId",
                       e.class_id AS "classId",
                       e.roll_number AS "rollNumber",
                       e.concession_amount AS "concessionAmount",
                       e.concession_reason AS "concessionReason"
                FROM enrollment e
                WHERE e.academic_year_id = :sourceYearId
                  AND e.status = 'ACTIVE'
                ORDER BY e.student_id
                """)
                .param("sourceYearId", sourceYearId)
                .query((rs, rowNum) -> new EnrollmentRow(
                        rs.getLong("studentId"),
                        rs.getLong("classId"),
                        rs.getInt("rollNumber"),
                        rs.getBigDecimal("concessionAmount"),
                        rs.getString("concessionReason")
                ))
                .list();

        int transferred = 0;
        int skipped = 0;

        for (EnrollmentRow row : rows) {
            boolean alreadyExists = jdbc.sql("""
                    SELECT 1
                    FROM enrollment
                    WHERE student_id = :studentId
                      AND academic_year_id = :targetYearId
                    LIMIT 1
                    """)
                    .param("studentId", row.studentId())
                    .param("targetYearId", targetYearId)
                    .query(Integer.class)
                    .optional()
                    .isPresent();

            if (alreadyExists) {
                skipped++;
                continue;
            }

            Integer targetClassId = findEquivalentClassId(row.classId(), Math.toIntExact(targetYearId));
            if (targetClassId == null) {
                skipped++;
                continue;
            }

            Long insertedEnrollmentId = jdbc.sql("""
                    INSERT INTO enrollment (
                        student_id,
                        class_id,
                        academic_year_id,
                        roll_number,
                        concession_amount,
                        concession_reason,
                        status
                    )
                    VALUES (
                        :studentId,
                        :classId,
                        :targetYearId,
                        :rollNumber,
                        :concessionAmount,
                        :concessionReason,
                        'ACTIVE'
                    )
                    RETURNING id
                    """)
                    .param("studentId", row.studentId())
                    .param("classId", targetClassId)
                    .param("targetYearId", targetYearId)
                    .param("rollNumber", row.rollNumber())
                    .param("concessionAmount", row.concessionAmount())
                    .param("concessionReason", row.concessionReason())
                    .query(Long.class)
                    .optional()
                    .orElseThrow(() -> new IllegalStateException("Enrollment rollover insert did not return an id"));

            if (auditService != null) {
                auditService.record(
                        "INSERT",
                        "enrollment",
                        insertedEnrollmentId,
                        null,
                        "{\"student_id\":" + row.studentId() + ",\"class_id\":" + targetClassId + ",\"academic_year_id\":" + targetYearId + ",\"roll_number\":" + row.rollNumber() + ",\"concession_amount\":" + (row.concessionAmount() == null ? "0" : row.concessionAmount()) + "}"
                );
            }

            transferred++;
        }

        return new AcademicYearRolloverResult(
                sourceYearId,
                targetYearId,
                transferred,
                skipped,
                "ROLL_OVER_COMPLETED"
        );
    }

    private Integer findEquivalentClassId(long sourceClassId, int targetYearId) {
        return jdbc.sql("""
                SELECT target.id
                FROM class source
                JOIN class target
                  ON lower(trim(target.grade)) = lower(trim(source.grade))
                 AND coalesce(lower(trim(target.section)), '') = coalesce(lower(trim(source.section)), '')
                WHERE source.id = :sourceClassId
                  AND target.academic_year_id = :targetYearId
                  AND target.is_active = true
                """)
                .param("sourceClassId", sourceClassId)
                .param("targetYearId", targetYearId)
                .query(Integer.class)
                .optional()
                .orElse(null);
    }

    private record EnrollmentRow(
            long studentId,
            long classId,
            int rollNumber,
            BigDecimal concessionAmount,
            String concessionReason
    ) {}
}
