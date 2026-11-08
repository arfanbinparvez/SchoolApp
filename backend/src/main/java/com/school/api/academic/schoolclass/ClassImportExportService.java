package com.school.api.academic.schoolclass;

import com.school.api.common.BadRequestException;
import com.school.api.security.audit.AuditService;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

@Service
public class ClassImportExportService {

    private final JdbcClient jdbc;
    private final AuditService auditService;

    public ClassImportExportService() {
        this(null, null);
    }

    public ClassImportExportService(JdbcClient jdbc) {
        this(jdbc, null);
    }

    @Autowired
    public ClassImportExportService(JdbcClient jdbc, AuditService auditService) {
        this.jdbc = jdbc;
        this.auditService = auditService;
    }

    public String exportCsv(Integer yearId) {
        List<SchoolClass> classes = jdbc.sql("""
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
                WHERE c.academic_year_id = :yearId
                ORDER BY c.sort_order, c.grade, c.section
                """)
                .param("yearId", yearId)
                .query(SchoolClass.class)
                .list();

        StringBuilder csv = new StringBuilder();
        csv.append("id,grade,section,sortOrder,isActive,studentCount\n");

        for (SchoolClass schoolClass : classes) {
            csv.append(csvEscape(String.valueOf(schoolClass.id())))
                    .append(',')
                    .append(csvEscape(schoolClass.grade()))
                    .append(',')
                    .append(csvEscape(schoolClass.section()))
                    .append(',')
                    .append(csvEscape(String.valueOf(schoolClass.sortOrder())))
                    .append(',')
                    .append(csvEscape(String.valueOf(schoolClass.isActive())))
                    .append(',')
                    .append(csvEscape(String.valueOf(schoolClass.studentCount())))
                    .append('\n');
        }

        return csv.toString();
    }

    public byte[] exportXlsx(Integer yearId) {
        List<SchoolClass> classes = jdbc.sql("""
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
                WHERE c.academic_year_id = :yearId
                ORDER BY c.sort_order, c.grade, c.section
                """)
                .param("yearId", yearId)
                .query(SchoolClass.class)
                .list();

        return exportXlsx(classes);
    }

    public byte[] exportXlsx(List<SchoolClass> classes) {
        try (Workbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            Sheet sheet = workbook.createSheet("Classes");
            Row header = sheet.createRow(0);
            header.createCell(0).setCellValue("id");
            header.createCell(1).setCellValue("grade");
            header.createCell(2).setCellValue("section");
            header.createCell(3).setCellValue("sortOrder");
            header.createCell(4).setCellValue("isActive");
            header.createCell(5).setCellValue("studentCount");

            for (int i = 0; i < classes.size(); i++) {
                SchoolClass schoolClass = classes.get(i);
                Row row = sheet.createRow(i + 1);
                row.createCell(0).setCellValue(schoolClass.id() == null ? "" : String.valueOf(schoolClass.id()));
                row.createCell(1).setCellValue(schoolClass.grade() == null ? "" : schoolClass.grade());
                row.createCell(2).setCellValue(schoolClass.section() == null ? "" : schoolClass.section());
                row.createCell(3).setCellValue(schoolClass.sortOrder());
                row.createCell(4).setCellValue(schoolClass.isActive());
                row.createCell(5).setCellValue(schoolClass.studentCount());
            }

            for (int i = 0; i < 6; i++) {
                sheet.autoSizeColumn(i);
            }

            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to generate Excel export", e);
        }
    }

    @Transactional
    public ClassCsvImportSummary importCsv(ClassCsvImportRequest request) {
        if (request == null || request.csvText() == null || request.csvText().isBlank()) {
            throw new BadRequestException("CSV content is required");
        }
        if (request.academicYearId() == null || !jdbc.sql("SELECT EXISTS (SELECT 1 FROM academic_year WHERE id = :id)")
                .param("id", request.academicYearId()).query(Boolean.class).single()) {
            throw new BadRequestException("A valid academic year is required to import classes");
        }

        List<String> lines = splitCsvLines(request.csvText());
        if (lines.size() <= 1) {
            return new ClassCsvImportSummary(0, 0, 0, "NO_DATA");
        }

        int imported = 0;
        int updated = 0;
        int skipped = 0;

        for (int i = 1; i < lines.size(); i++) {
            String line = lines.get(i).trim();
            if (line.isEmpty()) {
                continue;
            }

            String[] columns = parseCsvLine(line);
            if (columns.length < 4) {
                skipped++;
                continue;
            }

            String grade = columns[1].trim();
            String section = columns[2].trim();
            int sortOrder = parseInt(columns[3], 0);

            if (grade.isEmpty()) {
                skipped++;
                continue;
            }

            Long existingId = jdbc.sql("""
                    SELECT id
                    FROM class
                    WHERE academic_year_id = :academicYearId
                      AND lower(trim(grade)) = lower(trim(:grade))
                      AND COALESCE(lower(trim(section)), '') = COALESCE(lower(trim(:section)), '')
                    """)
                    .param("grade", grade)
                    .param("section", section)
                    .param("academicYearId", request.academicYearId())
                    .query(Long.class)
                    .optional()
                    .orElse(null);

            if (existingId != null && !request.overwriteExisting()) {
                skipped++;
                continue;
            }

            if (existingId != null) {
                int count = jdbc.sql("""
                        UPDATE class
                        SET section = :section,
                            sort_order = :sortOrder,
                            is_active = true
                        WHERE id = :id
                        """)
                        .param("section", section)
                        .param("sortOrder", sortOrder)
                        .param("id", existingId)
                        .update();
                if (count > 0) {
                    if (auditService != null) {
                        auditService.record(
                                "UPDATE",
                                "class",
                                existingId,
                                "{\"grade\":\"" + jsonString(grade) + "\",\"section\":\"" + jsonString(section) + "\",\"sort_order\":" + sortOrder + "}",
                                "{\"grade\":\"" + jsonString(grade) + "\",\"section\":\"" + jsonString(section) + "\",\"sort_order\":" + sortOrder + ",\"is_active\":true}"
                        );
                    }
                    updated++;
                } else {
                    skipped++;
                }
                continue;
            }

            Long insertedClassId = jdbc.sql("""
                    INSERT INTO class (academic_year_id, grade, section, sort_order)
                    VALUES (:academicYearId, :grade, :section, :sortOrder)
                    RETURNING id
                    """)
                    .param("grade", grade)
                    .param("section", section)
                    .param("sortOrder", sortOrder)
                    .param("academicYearId", request.academicYearId())
                    .query(Long.class)
                    .optional()
                    .orElseThrow(() -> new IllegalStateException("Imported class insert did not return an id"));

            if (auditService != null) {
                auditService.record(
                        "INSERT",
                        "class",
                        insertedClassId,
                        null,
                        "{\"grade\":\"" + jsonString(grade) + "\",\"section\":\"" + jsonString(section) + "\",\"sort_order\":" + sortOrder + "}"
                );
            }
            imported++;
        }

        return new ClassCsvImportSummary(imported, updated, skipped, "SUCCESS");
    }

    private List<String> splitCsvLines(String value) {
        List<String> rows = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        boolean inQuotes = false;

        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            if (c == '"') {
                if (inQuotes && i + 1 < value.length() && value.charAt(i + 1) == '"') {
                    current.append('"');
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (c == '\n' && !inQuotes) {
                rows.add(current.toString());
                current.setLength(0);
            } else {
                current.append(c);
            }
        }

        rows.add(current.toString());
        return rows;
    }

    private String[] parseCsvLine(String line) {
        List<String> result = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        boolean inQuotes = false;

        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (c == '"') {
                if (inQuotes && i + 1 < line.length() && line.charAt(i + 1) == '"') {
                    current.append('"');
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (c == ',' && !inQuotes) {
                result.add(current.toString());
                current.setLength(0);
            } else {
                current.append(c);
            }
        }

        result.add(current.toString());
        return result.toArray(new String[0]);
    }

    private int parseInt(String value, int fallback) {
        try {
            return Integer.parseInt(value.trim());
        } catch (Exception e) {
            return fallback;
        }
    }

    private String csvEscape(String value) {
        if (value == null) {
            return "";
        }
        String escaped = value.replace("\"", "\"\"");
        if (escaped.contains(",") || escaped.contains("\n") || escaped.contains("\r") || escaped.contains("\"")) {
            return '"' + escaped + '"';
        }
        return escaped;
    }

    private String jsonString(String value) {
        if (value == null) {
            return "";
        }
        StringBuilder result = new StringBuilder();
        for (int i = 0; i < value.length(); i++) {
            char character = value.charAt(i);
            switch (character) {
                case '\\' -> result.append("\\\\");
                case '"' -> result.append("\\\"");
                case '\n' -> result.append("\\n");
                case '\r' -> result.append("\\r");
                case '\t' -> result.append("\\t");
                default -> result.append(character);
            }
        }
        return result.toString();
    }
}
