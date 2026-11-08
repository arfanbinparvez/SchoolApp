package com.school.api.student.enrollment;

import com.school.api.common.BadRequestException;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.CellValue;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.FormulaEvaluator;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Reads and writes the roster worksheet. The header row matches the roster CSV
 * export, so an exported workbook can be edited and imported back unchanged.
 */
@Service
public class RosterExcelService {

    private static final String SHEET_NAME = "Roster";

    private static final String COLUMN_ADMISSION_NUMBER = "admissionnumber";
    private static final String COLUMN_ROLL_NUMBER = "rollnumber";
    private static final String COLUMN_CONCESSION_AMOUNT = "concessionamount";
    private static final String COLUMN_CONCESSION_REASON = "concessionreason";
    private static final String COLUMN_CONCESSION_FREQUENCY = "concessionfrequency";

    private static final List<String> HEADERS = List.of(
            "enrollmentId",
            "studentId",
            "studentName",
            "admissionNumber",
            "gender",
            "dateOfBirth",
            "category",
            "religion",
            "email",
            "dateOfAdmission",
            "remarks",
            "fatherName",
            "motherName",
            "address",
            "contactNumber",
            "alternateContactNumber",
            "rollNumber",
            "concessionAmount",
            "concessionReason",
            "concessionFrequency",
            "status"
    );

    public byte[] write(List<RosterRow> roster) {

        try (Workbook workbook = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            Sheet sheet = workbook.createSheet(SHEET_NAME);
            sheet.createFreezePane(0, 1);

            CellStyle headerStyle = workbook.createCellStyle();
            Font headerFont = workbook.createFont();
            headerFont.setBold(true);
            headerStyle.setFont(headerFont);

            Row header = sheet.createRow(0);
            for (int column = 0; column < HEADERS.size(); column++) {
                Cell cell = header.createCell(column);
                cell.setCellValue(HEADERS.get(column));
                cell.setCellStyle(headerStyle);
            }

            for (int i = 0; i < roster.size(); i++) {
                RosterRow row = roster.get(i);
                Row sheetRow = sheet.createRow(i + 1);

                writeText(sheetRow, 0, row.enrollmentId());
                writeText(sheetRow, 1, row.studentId());
                writeText(sheetRow, 2, row.studentName());
                writeText(sheetRow, 3, row.admissionNumber());
                writeText(sheetRow, 4, row.gender());
                writeText(sheetRow, 5, row.dateOfBirth());
                writeText(sheetRow, 6, row.category());
                writeText(sheetRow, 7, row.religion());
                writeText(sheetRow, 8, row.email());
                writeText(sheetRow, 9, row.dateOfAdmission());
                writeText(sheetRow, 10, row.remarks());
                writeText(sheetRow, 11, row.fatherName());
                writeText(sheetRow, 12, row.motherName());
                writeText(sheetRow, 13, row.address());
                writeText(sheetRow, 14, row.contactNumber());
                writeText(sheetRow, 15, row.alternateContactNumber());
                writeNumber(sheetRow, 16, row.rollNumber());
                writeNumber(sheetRow, 17, row.concessionAmount());
                writeText(sheetRow, 18, row.concessionReason());
                writeText(sheetRow, 19, row.concessionFrequency());
                writeText(sheetRow, 20, row.status());
            }

            for (int column = 0; column < HEADERS.size(); column++) {
                sheet.autoSizeColumn(column);
            }

            workbook.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Failed to generate the roster workbook", e);
        }
    }

    public List<RosterImportRow> read(byte[] workbookBytes) {

        try (Workbook workbook = new XSSFWorkbook(new ByteArrayInputStream(workbookBytes))) {

            if (workbook.getNumberOfSheets() == 0) {
                throw new BadRequestException("The workbook has no worksheet to import");
            }

            Sheet sheet = workbook.getSheetAt(0);
            Map<String, Integer> columns = headerColumns(sheet.getRow(sheet.getFirstRowNum()));

            if (!columns.containsKey(COLUMN_ADMISSION_NUMBER)) {
                throw new BadRequestException(
                        "The header row needs an admissionNumber column to match students");
            }

            boolean editableColumnPresent = columns.containsKey(COLUMN_ROLL_NUMBER)
                    || columns.containsKey(COLUMN_CONCESSION_AMOUNT)
                    || columns.containsKey(COLUMN_CONCESSION_REASON)
                    || columns.containsKey(COLUMN_CONCESSION_FREQUENCY);

            if (!editableColumnPresent) {
                throw new BadRequestException(
                        "The header row needs at least one of rollNumber, concessionAmount, concessionReason or concessionFrequency");
            }

            FormulaEvaluator evaluator = workbook.getCreationHelper().createFormulaEvaluator();
            List<RosterImportRow> rows = new ArrayList<>();

            for (int index = sheet.getFirstRowNum() + 1; index <= sheet.getLastRowNum(); index++) {
                Row sheetRow = sheet.getRow(index);
                if (sheetRow == null) {
                    continue;
                }

                String admissionNumber = textValue(sheetRow, columns.get(COLUMN_ADMISSION_NUMBER), evaluator);
                if (admissionNumber.isBlank()) {
                    continue;
                }

                rows.add(new RosterImportRow(
                        admissionNumber.trim(),
                        integerValue(sheetRow, columns.get(COLUMN_ROLL_NUMBER), evaluator),
                        decimalValue(sheetRow, columns.get(COLUMN_CONCESSION_AMOUNT), evaluator),
                        blankToNull(textValue(sheetRow, columns.get(COLUMN_CONCESSION_REASON), evaluator)),
                        blankToNull(textValue(sheetRow, columns.get(COLUMN_CONCESSION_FREQUENCY), evaluator))
                ));
            }

            return rows;
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            throw new BadRequestException("The file could not be read as an Excel (.xlsx) roster workbook");
        }
    }

    private Map<String, Integer> headerColumns(Row header) {

        Map<String, Integer> columns = new HashMap<>();
        if (header == null) {
            return columns;
        }

        for (Cell cell : header) {
            String name = normalizeHeader(textValue(cell));
            if (!name.isEmpty()) {
                columns.putIfAbsent(name, cell.getColumnIndex());
            }
        }

        return columns;
    }

    // "Admission Number", "admission_number" and "admissionNumber" all map together.
    private String normalizeHeader(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }

    private Integer integerValue(Row row, Integer column, FormulaEvaluator evaluator) {

        if (column == null) {
            return null;
        }

        String value = textValue(row, column, evaluator).trim();
        if (value.isEmpty()) {
            return null;
        }

        try {
            return Integer.valueOf(value);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Double decimalValue(Row row, Integer column, FormulaEvaluator evaluator) {

        if (column == null) {
            return null;
        }

        String value = textValue(row, column, evaluator).trim();
        if (value.isEmpty()) {
            return null;
        }

        try {
            return Double.valueOf(value);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private String textValue(Row row, Integer column, FormulaEvaluator evaluator) {
        return column == null ? "" : textValue(cellAt(row, column), evaluator);
    }

    private String textValue(Cell cell) {
        return textValue(cell, null);
    }

    private String textValue(Cell cell, FormulaEvaluator evaluator) {

        if (cell == null) {
            return "";
        }

        CellType type = cell.getCellType();

        if (type == CellType.FORMULA) {
            if (evaluator == null) {
                return cell.getCellFormula();
            }
            CellValue evaluated = evaluator.evaluate(cell);
            if (evaluated == null) {
                return "";
            }
            return switch (evaluated.getCellType()) {
                case STRING -> evaluated.getStringValue();
                case NUMERIC -> numberText(evaluated.getNumberValue());
                case BOOLEAN -> String.valueOf(evaluated.getBooleanValue());
                default -> "";
            };
        }

        return switch (type) {
            case STRING -> cell.getStringCellValue();
            case NUMERIC -> numberText(cell.getNumericCellValue());
            case BOOLEAN -> String.valueOf(cell.getBooleanCellValue());
            default -> "";
        };
    }

    // Excel hands back 5.0 for a whole number; keep it as "5" for id parsing.
    private String numberText(double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) {
            return "";
        }
        return BigDecimal.valueOf(value).stripTrailingZeros().toPlainString();
    }

    private Cell cellAt(Row row, int column) {
        return row == null ? null : row.getCell(column, Row.MissingCellPolicy.RETURN_BLANK_AS_NULL);
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private void writeText(Row row, int column, Object value) {
        Cell cell = row.createCell(column);
        if (value == null) {
            cell.setBlank();
            return;
        }
        cell.setCellValue(String.valueOf(value));
    }

    private void writeNumber(Row row, int column, Integer value) {
        Cell cell = row.createCell(column);
        if (value == null) {
            cell.setBlank();
            return;
        }
        cell.setCellValue(value);
    }

    private void writeNumber(Row row, int column, Double value) {
        Cell cell = row.createCell(column);
        if (value == null) {
            cell.setBlank();
            return;
        }
        cell.setCellValue(value);
    }
}
