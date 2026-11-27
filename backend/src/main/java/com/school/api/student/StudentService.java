
package com.school.api.student;

import com.school.api.common.BadRequestException;
import com.school.api.common.NotFoundException;
import com.school.api.academic.year.AcademicYearRepository;
import com.school.api.security.audit.AuditService;
import com.school.api.security.auth.AuthPrincipal;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class StudentService {

    private final StudentRepository students;
    private final FamilyRepository families;
    private final AcademicYearRepository years;
    private final AuditService auditService;

    public StudentService(
            StudentRepository students,
            FamilyRepository families,
            AcademicYearRepository years,
            AuditService auditService) {
        this.students = students;
        this.families = families;
        this.years = years;
        this.auditService = auditService;
    }

    @Transactional
    public long create(StudentCreateRequest req) {
        long familyId;

        if (req.existingFamilyId() != null && req.family() != null) {
            throw new BadRequestException(
                    "Send either existingFamilyId or family, not both");
        }

        if (req.existingFamilyId() != null) {
            families.findById(req.existingFamilyId())
                    .orElseThrow(() ->
                            new NotFoundException("Family not found"));

            familyId = req.existingFamilyId();

        } else if (req.family() != null) {
            familyId = families.insert(req.family());

        } else {
            throw new BadRequestException(
                    "Provide existingFamilyId or family details");
        }

        long studentId = students.insert(familyId, req.details());
        auditService.record(
                "INSERT",
                "student",
                studentId,
                null,
                "{\"family_id\":" + familyId + ",\"admission_number\":\"" + jsonString(req.details().admissionNumber()) + "\",\"name\":\"" + jsonString(req.details().name()) + "\"}"
        );
        return studentId;
    }

    @Transactional
    public void update(long id, StudentInput in) {
        StudentRow existing = students.findRow(id)
                .orElseThrow(() -> new NotFoundException("Student not found"));
        if (students.update(id, in) == 0) {
            throw new NotFoundException("Student not found");
        }
        auditService.record(
                "UPDATE",
                "student",
                id,
                "{\"name\":\"" + jsonString(existing.name()) + "\",\"admission_number\":\"" + jsonString(existing.admissionNumber()) + "\"}",
                "{\"name\":\"" + jsonString(in.name()) + "\",\"admission_number\":\"" + jsonString(in.admissionNumber()) + "\"}"
        );
    }

    @Transactional
    public void updateFamily(long familyId, FamilyInput in) {
        Family existing = families.findById(familyId)
                .orElseThrow(() -> new NotFoundException("Family not found"));
        if (families.update(familyId, in) == 0) {
            throw new NotFoundException("Family not found");
        }
        auditService.record(
                "UPDATE",
                "family",
                familyId,
                "{\"father_name\":\"" + jsonString(existing.fatherName()) + "\",\"mother_name\":\"" + jsonString(existing.motherName()) + "\"}",
                "{\"father_name\":\"" + jsonString(in.fatherName()) + "\",\"mother_name\":\"" + jsonString(in.motherName()) + "\"}"
        );
    }

    public StudentDetail detail(long id) {
        return detail(id, null, false);
    }

    public StudentDetail detail(long id, AuthPrincipal principal, boolean viewSensitive) {
        StudentRow student = students.findRow(id)
                .orElseThrow(() ->
                        new NotFoundException("Student not found"));

        Family family = families.findById(student.familyId())
                .orElseThrow(() ->
                        new NotFoundException("Family not found"));

        List<SiblingView> siblings = students.findSiblings(id);

        if (viewSensitive) {
            if (!canViewSensitiveData(principal)) {
                throw new AccessDeniedException(
                        "You do not have permission to view sensitive student information.");
            }
            return new StudentDetail(student, family, siblings, !siblings.isEmpty());
        }

        return new StudentDetail(
                maskSensitiveData(student),
                family,
                siblings,
                !siblings.isEmpty()
        );
    }

    public List<StudentListItem> search(
            String q, Long classId, Long yearId, int limit, int offset) {
        return search(q, classId, yearId, null, null, null, null, null, limit, offset, false);
    }

    public List<StudentListItem> search(
            String q, Long classId, Long yearId, String name, String admissionNumber,
            int limit, int offset) {
        return search(q, classId, yearId, null, null, name, admissionNumber, null, limit, offset, false);
    }

    public List<StudentListItem> search(
            String q, Long classId, Long yearId, String grade, String section,
            String name, String admissionNumber,
            String fatherName, int limit, int offset, boolean includeDiscontinued) {

        // When searching discontinued / pass-out students across all sessions,
        // do not default to the current academic year; search every academic year.
        Long year = yearId;
        if (year == null && !includeDiscontinued) {
            year = years.currentId()
                    .orElseThrow(() ->
                            new BadRequestException(
                                    "No current academic year is set"));
        }

        int safeLimit = Math.max(1, Math.min(limit, 200));
        int safeOffset = Math.max(0, offset);

        return students.search(q, classId, year, grade, section, name, admissionNumber, fatherName,
                safeLimit, safeOffset, includeDiscontinued);
    }
    public long countActive() {
        long yearId = years.currentId()
                .orElseThrow(() ->
                        new BadRequestException("No current academic year is set"));
        return students.countActive(yearId);
    }

    public Integer findStudentIdByAdmissionNumber(String admissionNumber) {
        return students.findStudentIdByAdmissionNumber(admissionNumber);
    }

    private StudentRow maskSensitiveData(StudentRow student) {
        return new StudentRow(
                student.id(),
                student.familyId(),
                student.admissionNumber(),
                student.name(),
                maskSensitiveValue(student.aadhaarNumber()),
                maskSensitiveValue(student.aadhaarShilaNumber()),
                student.penNumber(),
                student.gender(),
                student.dateOfBirth(),
                student.category(),
                student.religion(),
                student.email(),
                student.dateOfAdmission(),
                student.remarks()
        );
    }

    private String maskSensitiveValue(String value) {
        if (value == null || value.isBlank()) {
            return value;
        }

        String digitsOnly = value.replaceAll("\\D", "");
        if (digitsOnly.isEmpty()) {
            return value;
        }

        int visibleLength = Math.min(4, digitsOnly.length());
        int maskedLength = Math.max(0, digitsOnly.length() - visibleLength);
        return "*".repeat(maskedLength) + digitsOnly.substring(digitsOnly.length() - visibleLength);
    }

    private boolean canViewSensitiveData(AuthPrincipal principal) {
        return principal != null
                && principal.permissions() != null
                && principal.permissions().contains("STUDENT_SENSITIVE_VIEW");
    }

    private String jsonString(String value) {
        if (value == null) {
            return "null";
        }
        StringBuilder result = new StringBuilder();
        for (char ch : value.toCharArray()) {
            switch (ch) {
                case '\\' -> result.append("\\\\");
                case '"' -> result.append("\\\"");
                case '\n' -> result.append("\\n");
                case '\r' -> result.append("\\r");
                case '\t' -> result.append("\\t");
                default -> result.append(ch);
            }
        }
        return result.toString();
    }
}


