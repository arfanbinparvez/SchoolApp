package com.school.api.academic.schoolclass;

import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.usermodel.WorkbookFactory;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ClassImportExportServiceTest {

    @Test
    void exportXlsx_createsWorkbookWithHeadersAndRows() throws Exception {
        ClassImportExportService service = new ClassImportExportService(null);

        byte[] workbookBytes = service.exportXlsx(List.of(
                new SchoolClass(1L, "1", "A", 1, true),
                new SchoolClass(2L, "2", "B", 2, false)
        ));

        assertNotNull(workbookBytes);
        assertTrue(workbookBytes.length > 0);

        try (ByteArrayInputStream in = new ByteArrayInputStream(workbookBytes);
             Workbook workbook = WorkbookFactory.create(in)) {
            assertEquals("id", workbook.getSheetAt(0).getRow(0).getCell(0).getStringCellValue());
            assertEquals("grade", workbook.getSheetAt(0).getRow(0).getCell(1).getStringCellValue());
            assertEquals("section", workbook.getSheetAt(0).getRow(0).getCell(2).getStringCellValue());
            assertEquals("sortOrder", workbook.getSheetAt(0).getRow(0).getCell(3).getStringCellValue());
            assertEquals("isActive", workbook.getSheetAt(0).getRow(0).getCell(4).getStringCellValue());
            assertEquals("1", workbook.getSheetAt(0).getRow(1).getCell(0).toString());
            assertEquals("1", workbook.getSheetAt(0).getRow(1).getCell(1).toString());
            assertEquals("A", workbook.getSheetAt(0).getRow(1).getCell(2).toString());
            assertEquals(1.0, workbook.getSheetAt(0).getRow(1).getCell(3).getNumericCellValue());
            assertEquals("TRUE", workbook.getSheetAt(0).getRow(1).getCell(4).toString());
        }
    }
}
