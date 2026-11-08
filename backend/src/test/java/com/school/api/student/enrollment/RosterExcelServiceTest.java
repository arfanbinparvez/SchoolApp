package com.school.api.student.enrollment;

import com.school.api.common.BadRequestException;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

class RosterExcelServiceTest {

    private final RosterExcelService service = new RosterExcelService();

    @Test
    void exportedWorkbookImportsBackWithTheSameRosterValues() {

        RosterRow row = new RosterRow(
                1, 10, "Aarav Sharma", "ADM-118", 7, "ACTIVE",
                "Male", "2012-04-08", "OBC", "Hindu", "aarav@example.com", "2024-06-01", null,
                "Ramesh Sharma", "Sunita Sharma", "12 MG Road", "9876543210", null,
                1500.0, "sibling discount", "monthly"
        );

        List<RosterImportRow> imported = this.service.read(this.service.write(List.of(row)));

        assertEquals(1, imported.size());
        assertEquals("ADM-118", imported.get(0).admissionNumber());
        assertEquals(Integer.valueOf(7), imported.get(0).rollNumber());
        assertEquals(Double.valueOf(1500), imported.get(0).concessionAmount());
        assertEquals("sibling discount", imported.get(0).concessionReason());
        assertEquals("monthly", imported.get(0).concessionFrequency());
    }

    @Test
    void columnOrderAndHeaderFormatDoNotMatter() {

        byte[] workbook = sheet(new String[][]{
                {"Roll Number", "Admission Number", "Concession Amount"},
                {"12", "ADM-9", "500"}
        });

        List<RosterImportRow> imported = this.service.read(workbook);

        assertEquals(1, imported.size());
        assertEquals("ADM-9", imported.get(0).admissionNumber());
        assertEquals(Integer.valueOf(12), imported.get(0).rollNumber());
        assertEquals(Double.valueOf(500), imported.get(0).concessionAmount());
    }

    @Test
    void blankCellsStayNullSoStoredValuesAreKept() {

        byte[] workbook = sheet(new String[][]{
                {"admissionNumber", "rollNumber", "concessionAmount"},
                {"ADM-7", "", ""}
        });

        List<RosterImportRow> imported = this.service.read(workbook);

        assertEquals(1, imported.size());
        assertEquals("ADM-7", imported.get(0).admissionNumber());
        assertNull(imported.get(0).rollNumber());
        assertNull(imported.get(0).concessionAmount());
    }

    @Test
    void sheetWithoutAdmissionNumberColumnIsRejected() {

        byte[] workbook = sheet(new String[][]{
                {"rollNumber"},
                {"12"}
        });

        assertThrows(BadRequestException.class, () -> this.service.read(workbook));
    }

    @Test
    void sheetWithoutAnyRosterColumnToFillIsRejected() {

        byte[] workbook = sheet(new String[][]{
                {"admissionNumber"},
                {"ADM-9"}
        });

        assertThrows(BadRequestException.class, () -> this.service.read(workbook));
    }

    @Test
    void nonExcelPayloadIsRejected() {

        byte[] payload = "admissionNumber,rollNumber".getBytes(StandardCharsets.UTF_8);

        assertThrows(BadRequestException.class, () -> this.service.read(payload));
    }

    private byte[] sheet(String[][] values) {

        try (Workbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            Sheet sheet = workbook.createSheet("Roster");

            for (int rowIndex = 0; rowIndex < values.length; rowIndex++) {
                Row row = sheet.createRow(rowIndex);
                for (int columnIndex = 0; columnIndex < values[rowIndex].length; columnIndex++) {
                    row.createCell(columnIndex).setCellValue(values[rowIndex][columnIndex]);
                }
            }

            workbook.write(out);
            return out.toByteArray();

        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }
}
