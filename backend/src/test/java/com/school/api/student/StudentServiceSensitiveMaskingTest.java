package com.school.api.student;

import com.school.api.academic.year.AcademicYearRepository;
import com.school.api.security.audit.AuditService;
import com.school.api.security.auth.AuthPrincipal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StudentServiceSensitiveMaskingTest {

    @Mock
    private StudentRepository students;

    @Mock
    private FamilyRepository families;

    @Mock
    private AcademicYearRepository years;

    @Mock
    private AuditService auditService;

    @InjectMocks
    private StudentService service;

    @Test
    void detail_masksSensitiveIdentifiers_byDefault() {
        StudentRow student = new StudentRow(
                12L,
                99L,
                "ADM-1001",
                "Aisha Khan",
                "123456789012",
                "987654321098",
                "PEN-101",
                "F",
                LocalDate.of(2012, 6, 3),
                "General",
                "Islam",
                "aisha@example.com",
                LocalDate.of(2024, 4, 2),
                "Active"
        );
        when(students.findRow(12L)).thenReturn(Optional.of(student));
        when(families.findById(99L)).thenReturn(Optional.of(new Family(
                99L,
                "Father Khan",
                "Mother Khan",
                "Main Road",
                "9876543210",
                "9123456789",
                null
        )));
        when(students.findSiblings(12L)).thenReturn(List.of());

        StudentDetail result = service.detail(
                12L,
                new AuthPrincipal(1L, "admin", "Admin User", "Admin", List.of("STUDENT_VIEW")),
                false
        );

        assertEquals("********9012", result.student().aadhaarNumber());
        assertEquals("********1098", result.student().aadhaarShilaNumber());
    }

    @Test
    void detail_returnsFullSensitiveIdentifiers_whenExplicitlyRequestedAndAllowed() {
        StudentRow student = new StudentRow(
                12L,
                99L,
                "ADM-1001",
                "Aisha Khan",
                "123456789012",
                "987654321098",
                "PEN-101",
                "F",
                LocalDate.of(2012, 6, 3),
                "General",
                "Islam",
                "aisha@example.com",
                LocalDate.of(2024, 4, 2),
                "Active"
        );
        when(students.findRow(12L)).thenReturn(Optional.of(student));
        when(families.findById(99L)).thenReturn(Optional.of(new Family(
                99L,
                "Father Khan",
                "Mother Khan",
                "Main Road",
                "9876543210",
                "9123456789",
                null
        )));
        when(students.findSiblings(12L)).thenReturn(List.of());

        StudentDetail result = service.detail(
                12L,
                new AuthPrincipal(1L, "admin", "Admin User", "Admin", List.of("STUDENT_SENSITIVE_VIEW", "STUDENT_VIEW")),
                true
        );

        assertEquals("123456789012", result.student().aadhaarNumber());
        assertEquals("987654321098", result.student().aadhaarShilaNumber());
    }
}
