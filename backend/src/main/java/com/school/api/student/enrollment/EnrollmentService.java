package com.school.api.student.enrollment;

import com.school.api.common.BadRequestException;
import com.school.api.finance.fees.FeesService;
import com.school.api.security.audit.AuditService;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
public class EnrollmentService {

    private static final Set<String> CONCESSION_FREQUENCIES =
            Set.of("monthly", "annually", "one_time");

    private final EnrollmentRepository repository;
    private final AuditService auditService;
    private final FeesService feesService;
    private final RosterExcelService rosterExcelService;

    public EnrollmentService(
            EnrollmentRepository repository,
            AuditService auditService,
            FeesService feesService,
            RosterExcelService rosterExcelService) {
        this.repository = repository;
        this.auditService = auditService;
        this.feesService = feesService;
        this.rosterExcelService = rosterExcelService;
    }

    @Transactional
    public EnrollmentView enroll(EnrollmentRequest request) {

        if (!repository.studentExists(request.studentId())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Student not found"
            );
        }

        if (!repository.academicYearExists(request.academicYearId())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Academic year not found"
            );
        }

        if (!repository.classExists(request.classId(), request.academicYearId())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Active class not found in the selected academic year"
            );
        }

        if (repository.enrollmentExists(
                request.studentId(),
                request.academicYearId()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Student is already enrolled in this academic year"
            );
        }

        Integer rollNumber = request.rollNumber();

        if (rollNumber == null) {
            rollNumber = repository.nextRollNumber(
                    request.classId(),
                    request.academicYearId()
            );
        }

        if (repository.rollNumberExists(
                request.classId(),
                request.academicYearId(),
                rollNumber
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Roll number already exists in this class and academic year"
            );
        }

        Integer enrollmentId = repository.insert(request, rollNumber);
        auditService.record(
                "INSERT",
                "enrollment",
                enrollmentId,
                null,
                "{\"student_id\":" + request.studentId() + ",\"class_id\":" + request.classId() + ",\"academic_year_id\":" + request.academicYearId() + ",\"roll_number\":" + rollNumber + ",\"concession_amount\":" + (request.concessionAmount() == null ? "0" : request.concessionAmount()) + ",\"concession_frequency\":\"" + (request.concessionFrequency() == null ? "" : request.concessionFrequency()) + "\"}"
        );

        feesService.syncEnrollmentFees(enrollmentId.longValue());

        return getEnrollment(enrollmentId);
    }

    @Transactional
    public EnrollmentView update(
            Integer enrollmentId,
            EnrollmentUpdate request
    ) {

        EnrollmentView existing = getEnrollment(enrollmentId);

        Integer existingClassId = existing.classId();
        Integer existingYearId = existing.academicYearId();

        Integer targetClassId = request.classId() != null ? request.classId() : existingClassId;
        Integer targetYearId = request.academicYearId() != null ? request.academicYearId() : existingYearId;

        boolean classChanged = request.classId() != null && !request.classId().equals(existingClassId);
        boolean yearChanged = request.academicYearId() != null && !request.academicYearId().equals(existingYearId);

        if (classChanged || yearChanged) {
            if (!repository.academicYearExists(targetYearId)) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Academic year not found"
                );
            }

            if (!repository.classExists(targetClassId, targetYearId)) {
                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Active class not found in the selected academic year"
                );
            }
        }

        if (request.rollNumber() == null) {
            request = new EnrollmentUpdate(
                    repository.nextRollNumber(targetClassId, targetYearId),
                    request.concessionAmount(),
                    request.concessionReason(),
                    request.concessionFrequency(),
                    request.classId(),
                    request.academicYearId(),
                    request.movementType(),
                    request.movementNote()
            );
        }

        if (repository.rollNumberExists(
                targetClassId,
                targetYearId,
                request.rollNumber()
        )) {
            boolean unchanged = !classChanged && !yearChanged && existing.rollNumber().equals(request.rollNumber());
            if (!unchanged) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Roll number already exists in this class and academic year"
                );
            }
        }

        repository.update(enrollmentId, request);

        if (classChanged && request.movementType() != null) {
            String movementNote = request.movementNote() != null
                    ? request.movementNote()
                    : "";
            repository.insertMovement(
                    enrollmentId,
                    targetYearId,
                    existingClassId,
                    targetClassId,
                    existing.rollNumber(),
                    request.rollNumber(),
                    LocalDate.now(),
                    request.movementType(),
                    movementNote
            );
        }

        auditService.record(
                "UPDATE",
                "enrollment",
                enrollmentId,
                "{\"roll_number\":" + existing.rollNumber() + ",\"class_id\":" + existingClassId + ",\"academic_year_id\":" + existingYearId + ",\"concession_amount\":" + existing.concessionAmount() + ",\"concession_reason\":\"" + (existing.concessionReason() == null ? "" : existing.concessionReason()) + "\",\"concession_frequency\":\"" + (existing.concessionFrequency() == null ? "" : existing.concessionFrequency()) + "\"}",
                "{\"roll_number\":" + request.rollNumber() + ",\"class_id\":" + targetClassId + ",\"academic_year_id\":" + targetYearId + ",\"concession_amount\":" + request.concessionAmount() + ",\"concession_reason\":\"" + (request.concessionReason() == null ? "" : request.concessionReason()) + "\",\"concession_frequency\":\"" + (request.concessionFrequency() == null ? "" : request.concessionFrequency()) + "\"}"
        );

        return getEnrollment(enrollmentId);
    }

    public EnrollmentView getEnrollment(Integer enrollmentId) {

        return repository.findById(enrollmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Enrollment not found"
                ));
    }

    public Integer findEnrollmentId(Integer studentId, Integer yearId) {
        return repository.findEnrollmentId(studentId, yearId);
    }

    public List<EnrollmentView> getStudentEnrollments(Integer studentId) {

        if (!repository.studentExists(studentId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Student not found"
            );
        }

        return repository.findByStudent(studentId);
    }

    public List<EnrollmentRepository.MovementView> getMovements(Integer studentId) {

        return repository.findMovementsByStudent(studentId);
    }

    public List<RosterRow> getRoster(
            Integer classId,
            Integer yearId
    ) {

        requireRosterScope(classId, yearId);

        return repository.findRosterWithDetails(classId, yearId);
    }

    public Integer getNextRollNumber(Integer classId, Integer yearId) {

        requireRosterScope(classId, yearId);

        return repository.nextRollNumber(classId, yearId);
    }

    // Export roster with full student + enrollment details as CSV
    public String exportRosterCsv(Integer classId, Integer yearId) {

        requireRosterScope(classId, yearId);

        List<RosterRow> roster = repository.findRosterWithDetails(classId, yearId);

        StringBuilder csv = new StringBuilder();
        csv.append("enrollmentId,studentId,studentName,admissionNumber,gender,dateOfBirth,category,religion,email,dateOfAdmission,remarks,fatherName,motherName,address,contactNumber,alternateContactNumber,rollNumber,concessionAmount,concessionReason,concessionFrequency,status\n");

        for (RosterRow row : roster) {
            csv.append(csvEscape(String.valueOf(row.enrollmentId())))
                    .append(',')
                    .append(csvEscape(String.valueOf(row.studentId())))
                    .append(',')
                    .append(csvEscape(row.studentName()))
                    .append(',')
                    .append(csvEscape(row.admissionNumber()))
                    .append(',')
                    .append(csvEscape(row.gender() == null ? "" : row.gender()))
                    .append(',')
                    .append(csvEscape(row.dateOfBirth() == null ? "" : row.dateOfBirth()))
                    .append(',')
                    .append(csvEscape(row.category() == null ? "" : row.category()))
                    .append(',')
                    .append(csvEscape(row.religion() == null ? "" : row.religion()))
                    .append(',')
                    .append(csvEscape(row.email() == null ? "" : row.email()))
                    .append(',')
                    .append(csvEscape(row.dateOfAdmission() == null ? "" : row.dateOfAdmission()))
                    .append(',')
                    .append(csvEscape(row.remarks() == null ? "" : row.remarks()))
                    .append(',')
                    .append(csvEscape(row.fatherName() == null ? "" : row.fatherName()))
                    .append(',')
                    .append(csvEscape(row.motherName() == null ? "" : row.motherName()))
                    .append(',')
                    .append(csvEscape(row.address() == null ? "" : row.address()))
                    .append(',')
                    .append(csvEscape(row.contactNumber() == null ? "" : row.contactNumber()))
                    .append(',')
                    .append(csvEscape(row.alternateContactNumber() == null ? "" : row.alternateContactNumber()))
                    .append(',')
                    .append(csvEscape(row.rollNumber() == null ? "" : String.valueOf(row.rollNumber())))
                    .append(',')
                    .append(csvEscape(row.concessionAmount() == null ? "" : String.valueOf(row.concessionAmount())))
                    .append(',')
                    .append(csvEscape(row.concessionReason() == null ? "" : row.concessionReason()))
                    .append(',')
                    .append(csvEscape(row.concessionFrequency() == null ? "" : row.concessionFrequency()))
                    .append(',')
                    .append(csvEscape(row.status()))
                    .append('\n');
        }

        return csv.toString();
    }

    // Export roster as an editable Excel workbook with the same columns as the CSV
    public byte[] exportRosterXlsx(Integer classId, Integer yearId) {

        requireRosterScope(classId, yearId);

        return rosterExcelService.write(repository.findRosterWithDetails(classId, yearId));
    }

    // Import roster CSV: match by admissionNumber, fill roll number and concession
    @Transactional
    public int importRosterCsv(Integer classId, Integer yearId, String csvText) {

        requireRosterScope(classId, yearId);

        if (csvText == null || csvText.isBlank()) {
            throw new BadRequestException("CSV content is required");
        }

        return applyRosterRows(classId, yearId, parseCsvRows(csvText));
    }

    // Import roster Excel: same columns as the export, matched by admissionNumber
    @Transactional
    public int importRosterXlsx(Integer classId, Integer yearId, byte[] workbookBytes) {

        requireRosterScope(classId, yearId);

        if (workbookBytes == null || workbookBytes.length == 0) {
            throw new BadRequestException("Attach an Excel workbook to import");
        }

        return applyRosterRows(classId, yearId, rosterExcelService.read(workbookBytes));
    }

    private void requireRosterScope(Integer classId, Integer yearId) {

        if (!repository.academicYearExists(yearId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Academic year not found"
            );
        }

        if (!repository.classExists(classId, yearId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Active class not found in the selected academic year"
            );
        }
    }

    // CSV keeps the positional layout this service has always exported.
    private List<RosterImportRow> parseCsvRows(String csvText) {

        List<RosterImportRow> rows = new ArrayList<>();
        List<String> lines = splitCsvLines(csvText);

        if (lines.size() <= 1) {
            return rows;
        }

        for (int i = 1; i < lines.size(); i++) {
            String line = lines.get(i).trim();
            if (line.isEmpty()) {
                continue;
            }

            String[] columns = parseCsvLine(line);
            if (columns.length < 20) {
                continue;
            }

            String admissionNumber = columns[3].trim();
            if (admissionNumber.isEmpty()) {
                continue;
            }

            rows.add(new RosterImportRow(
                    admissionNumber,
                    parseInteger(columns[16]),
                    parseDouble(columns[17]),
                    blankToNull(columns[18]),
                    blankToNull(columns[19])
            ));
        }

        return rows;
    }

    /**
     * Writes the rows of an import onto the roster of exactly this class and year.
     * Rows that cannot be matched, or that would break a uniqueness or check rule,
     * keep their stored values instead of failing the whole file.
     */
    private int applyRosterRows(
            Integer classId,
            Integer yearId,
            List<RosterImportRow> rows
    ) {

        Map<Integer, RosterImportRow> pending = new LinkedHashMap<>();

        for (RosterImportRow row : rows) {
            if (row == null || row.admissionNumber() == null || row.admissionNumber().isBlank()) {
                continue;
            }

            Integer studentId = repository.findStudentIdByAdmissionNumber(row.admissionNumber().trim());
            if (studentId == null) {
                continue;
            }

            Integer enrollmentId = repository.findEnrollmentIdInClass(studentId, classId, yearId);
            if (enrollmentId == null) {
                continue;
            }

            pending.put(enrollmentId, mergeRows(pending.get(enrollmentId), row));
        }

        if (pending.isEmpty()) {
            return 0;
        }

        List<Integer> targets = new ArrayList<>(pending.keySet());
        Map<Integer, Integer> storedRollNumbers = repository.findRollNumbers(targets);
        repository.parkRollNumbersForReorder(targets);

        Set<Integer> claimedRollNumbers = new HashSet<>();
        int updated = 0;

        for (Map.Entry<Integer, RosterImportRow> entry : pending.entrySet()) {

            Integer enrollmentId = entry.getKey();
            RosterImportRow row = entry.getValue();
            Integer storedRollNumber = storedRollNumbers.get(enrollmentId);

            Integer rollNumber = row.rollNumber();
            if (rollNumber != null && rollNumber > 0) {
                boolean duplicateInSheet = claimedRollNumbers.contains(rollNumber);
                if (!duplicateInSheet) {
                    claimedRollNumbers.add(rollNumber);
                }
                if (duplicateInSheet
                        || repository.rollNumberInUse(classId, yearId, rollNumber, enrollmentId)) {
                    rollNumber = null;
                }
            } else {
                rollNumber = null;
            }

            Double concessionAmount = row.concessionAmount() == null || row.concessionAmount() < 0
                    ? null
                    : row.concessionAmount();

            String concessionFrequency = normalizeFrequency(row.concessionFrequency());

            repository.updateEnrollmentRoster(
                    enrollmentId,
                    rollNumber == null ? storedRollNumber : rollNumber,
                    concessionAmount,
                    row.concessionReason(),
                    concessionFrequency
            );
            updated++;
        }

        return updated;
    }

    private RosterImportRow mergeRows(RosterImportRow existing, RosterImportRow incoming) {

        if (existing == null) {
            return incoming;
        }

        return new RosterImportRow(
                incoming.admissionNumber() != null ? incoming.admissionNumber() : existing.admissionNumber(),
                incoming.rollNumber() != null ? incoming.rollNumber() : existing.rollNumber(),
                incoming.concessionAmount() != null ? incoming.concessionAmount() : existing.concessionAmount(),
                incoming.concessionReason() != null ? incoming.concessionReason() : existing.concessionReason(),
                incoming.concessionFrequency() != null ? incoming.concessionFrequency() : existing.concessionFrequency()
        );
    }

    private String normalizeFrequency(String value) {

        if (value == null || value.isBlank()) {
            return null;
        }

        String frequency = value.trim().toLowerCase(Locale.ROOT);
        return CONCESSION_FREQUENCIES.contains(frequency) ? frequency : null;
    }

    private Integer parseInteger(String value) {

        if (value == null || value.trim().isEmpty()) {
            return null;
        }

        try {
            return Integer.valueOf(value.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Double parseDouble(String value) {

        if (value == null || value.trim().isEmpty()) {
            return null;
        }

        try {
            return Double.valueOf(value.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private String blankToNull(String value) {
        return value == null || value.trim().isEmpty() ? null : value.trim();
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
}
