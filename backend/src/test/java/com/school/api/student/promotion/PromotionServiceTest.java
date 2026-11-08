package com.school.api.student.promotion;

import com.school.api.finance.FinanceRepository;
import com.school.api.finance.FinanceResponse;
import com.school.api.security.audit.AuditService;
import com.school.api.student.discontinuation.DiscontinuationRequest;
import com.school.api.student.discontinuation.DiscontinuationService;
import com.school.api.transport.studentroute.StudentRouteRepository;
import com.school.api.transport.studentroute.StudentRouteResponse;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class PromotionServiceTest {

    private static final PromotionRepository.AcademicYearInfo SOURCE_YEAR =
            new PromotionRepository.AcademicYearInfo(
                    26, "2026-27", LocalDate.parse("2026-04-01"), LocalDate.parse("2027-03-31"));
    private static final PromotionRepository.AcademicYearInfo DESTINATION_YEAR =
            new PromotionRepository.AcademicYearInfo(
                    27, "2027-28", LocalDate.parse("2027-04-01"), LocalDate.parse("2028-03-31"));

    @Test
    void previewPromotesByClassMappingAndPassesOutSelectedClassTwelveStudents() {
        PromotionRepository repo = mock(PromotionRepository.class);
        DiscontinuationService discontinuation = mock(DiscontinuationService.class);
        PromotionService service = serviceWithYears(repo, discontinuation);
        List<PromotionRepository.SourceStudent> sourceStudents = List.of(
                student(101, 1001, 1, "Pre Nursery", "A"),
                student(102, 1002, 2, "Nursery", "A"),
                student(103, 1003, 3, "LKG", "A"),
                student(104, 1004, 4, "UKG", "A"),
                student(105, 1005, 5, "1st", "A"),
                student(112, 1012, 12, "12 - PCM", "A"));
        when(repo.findActiveStudents(26)).thenReturn(sourceStudents);
        when(repo.activeClassExists(any(), eq(27))).thenReturn(true);
        when(repo.enrollmentExists(any(), eq(27))).thenReturn(false);
        when(repo.findClass(eq(11), eq(27))).thenReturn(Optional.of(new PromotionRepository.ClassInfo(11, "Nursery", "A")));
        when(repo.findClass(eq(12), eq(27))).thenReturn(Optional.of(new PromotionRepository.ClassInfo(12, "LKG", "A")));
        when(repo.findClass(eq(13), eq(27))).thenReturn(Optional.of(new PromotionRepository.ClassInfo(13, "UKG", "A")));
        when(repo.findClass(eq(14), eq(27))).thenReturn(Optional.of(new PromotionRepository.ClassInfo(14, "1st", "A")));
        when(repo.findClass(eq(15), eq(27))).thenReturn(Optional.of(new PromotionRepository.ClassInfo(15, "2nd", "A")));

        PromotionRequest request = new PromotionRequest(
                26, 27,
                List.of(mapping(1, 11), mapping(2, 12), mapping(3, 13), mapping(4, 14), mapping(5, 15)),
                List.of(12), List.of(1012), null, null, null, null);

        PromotionResponse response = service.preview(request);

        assertTrue(response.readyToConfirm());
        assertEquals(5, response.toPromote());
        assertEquals(1, response.toGraduate());
        assertEquals("PROMOTE", decision(response, 1001).decision());
        assertEquals(11, decision(response, 1001).destinationClassId());
        assertEquals("Nursery", decision(response, 1001).destinationGrade());
        assertEquals("A", decision(response, 1001).destinationSection());
        assertEquals("PROMOTE", decision(response, 1005).decision());
        assertEquals(15, decision(response, 1005).destinationClassId());
        assertEquals("GRADUATE", decision(response, 1012).decision());
        assertEquals(null, decision(response, 1012).destinationClassId());
        verify(repo, never()).findClass(eq(16), eq(27)); // No Class 13 destination is requested.
    }

    @Test
    void previewAllowsPromotionWhenDestinationClassesMustBeCreatedAutomatically() {
        PromotionRepository repo = mock(PromotionRepository.class);
        PromotionService service = serviceWithYears(repo, mock(DiscontinuationService.class));
        when(repo.findActiveStudents(26)).thenReturn(List.of(student(101, 1001, 1, "Nursery", null)));
        when(repo.enrollmentExists(1001, 27)).thenReturn(false);

        PromotionResponse response = service.preview(new PromotionRequest(
                26, 27, List.of(), List.of(), List.of(), null, null, null, null));

        assertTrue(response.readyToConfirm());
        assertEquals(1, response.toPromote());
        assertEquals(0, response.toGraduate());
        assertEquals("LKG", decision(response, 1001).destinationGrade());
        assertEquals(null, decision(response, 1001).destinationClassId());
    }

    @Test
    void confirmCreatesMissingDestinationClassesBeforeEnrollment() {
        PromotionRepository repo = mock(PromotionRepository.class);
        DiscontinuationService discontinuation = mock(DiscontinuationService.class);
        PromotionService service = serviceWithYears(repo, discontinuation);
        when(repo.findActiveStudents(26)).thenReturn(List.of(student(101, 1001, 1, "Nursery", null)));
        when(repo.enrollmentExists(1001, 27)).thenReturn(false);
        when(repo.findClassByGradeAndSection("LKG", null, 27)).thenReturn(Optional.empty());
        when(repo.insertClass(27, "LKG", null)).thenReturn(11);
        when(repo.activeClassExists(11, 27)).thenReturn(true);
        when(repo.nextRollNumber(11, 27)).thenReturn(1);
        when(repo.insertEnrollment(any(), eq(11), eq(27), eq(1))).thenReturn(900);

        PromotionResponse response = service.confirm(new PromotionRequest(
                26, 27, List.of(), List.of(), List.of(), null, null, null, null));

        assertTrue(response.readyToConfirm());
        verify(repo).insertClass(27, "LKG", null);
        verify(repo).insertEnrollment(any(), eq(11), eq(27), eq(1));
    }

    @Test
    void confirmRejectsWhenTargetDestinationClassWasNotCreated() {
        PromotionRepository repo = mock(PromotionRepository.class);
        DiscontinuationService discontinuation = mock(DiscontinuationService.class);
        PromotionService service = serviceWithYears(repo, discontinuation);
        when(repo.findActiveStudents(26)).thenReturn(List.of(student(101, 1001, 1, "Nursery", null)));
        when(repo.enrollmentExists(1001, 27)).thenReturn(false);
        when(repo.findClassByGradeAndSection("LKG", null, 27)).thenReturn(Optional.empty());
        when(repo.insertClass(27, "LKG", null)).thenReturn(11);
        when(repo.activeClassExists(11, 27)).thenReturn(false);

        org.springframework.web.server.ResponseStatusException exception = assertThrows(
                org.springframework.web.server.ResponseStatusException.class,
                () -> service.confirm(new PromotionRequest(
                        26, 27, List.of(), List.of(), List.of(), null, null, null, null))
        );

        assertTrue(exception.getReason().contains("destination class"));
    }

    @Test
    void confirmCarriesForwardActiveRouteToNewEnrollment() {
        PromotionRepository repo = mock(PromotionRepository.class);
        DiscontinuationService discontinuation = mock(DiscontinuationService.class);
        StudentRouteRepository studentRouteRepository = mock(StudentRouteRepository.class);
        FinanceRepository financeRepository = mock(FinanceRepository.class);
        PromotionService service = new PromotionService(
                repo,
                discontinuation,
                mock(AuditService.class),
                studentRouteRepository,
                financeRepository
        );

        when(repo.findAcademicYear(26)).thenReturn(Optional.of(SOURCE_YEAR));
        when(repo.findAcademicYear(27)).thenReturn(Optional.of(DESTINATION_YEAR));
        when(repo.findActiveStudents(26)).thenReturn(List.of(student(101, 1001, 1, "Nursery", null)));
        when(repo.enrollmentExists(1001, 27)).thenReturn(false);
        when(repo.findClassByGradeAndSection("LKG", null, 27)).thenReturn(Optional.empty());
        when(repo.insertClass(27, "LKG", null)).thenReturn(11);
        when(repo.activeClassExists(11, 27)).thenReturn(true);
        when(repo.nextRollNumber(11, 27)).thenReturn(1);
        when(repo.insertEnrollment(any(), eq(11), eq(27), eq(1))).thenReturn(900);
        when(studentRouteRepository.findCurrentByEnrollment(101L)).thenReturn(Optional.of(new StudentRouteResponse(5L, 101L, 22L, LocalDate.parse("2026-04-01"), null, "Main route")));
        when(studentRouteRepository.insert(900L, 22L, LocalDate.parse("2027-04-01"), "Promoted from previous enrollment 101")).thenReturn(77L);

        PromotionResponse response = service.confirm(new PromotionRequest(
                26, 27, List.of(), List.of(), List.of(), null, null, null, null));

        assertTrue(response.readyToConfirm());
        verify(studentRouteRepository).insert(900L, 22L, LocalDate.parse("2027-04-01"), "Promoted from previous enrollment 101");
    }

    @Test
    void confirmCarriesForwardOutstandingDuesToNewEnrollment() {
        PromotionRepository repo = mock(PromotionRepository.class);
        DiscontinuationService discontinuation = mock(DiscontinuationService.class);
        StudentRouteRepository studentRouteRepository = mock(StudentRouteRepository.class);
        FinanceRepository financeRepository = mock(FinanceRepository.class);
        PromotionService service = new PromotionService(
                repo,
                discontinuation,
                mock(AuditService.class),
                studentRouteRepository,
                financeRepository
        );

        when(repo.findAcademicYear(26)).thenReturn(Optional.of(SOURCE_YEAR));
        when(repo.findAcademicYear(27)).thenReturn(Optional.of(DESTINATION_YEAR));
        when(repo.findActiveStudents(26)).thenReturn(List.of(student(101, 1001, 1, "Nursery", null)));
        when(repo.enrollmentExists(1001, 27)).thenReturn(false);
        when(repo.findClassByGradeAndSection("LKG", null, 27)).thenReturn(Optional.empty());
        when(repo.insertClass(27, "LKG", null)).thenReturn(11);
        when(repo.activeClassExists(11, 27)).thenReturn(true);
        when(repo.nextRollNumber(11, 27)).thenReturn(1);
        when(repo.insertEnrollment(any(), eq(11), eq(27), eq(1))).thenReturn(900);
        when(studentRouteRepository.findCurrentByEnrollment(101L)).thenReturn(Optional.empty());
        when(financeRepository.findFeeKindBalances(101L, LocalDate.now())).thenReturn(List.of(
                new FinanceResponse.FeeKindBalance(1L, "Tuition Fee", new BigDecimal("5000.00"), new BigDecimal("2000.00"), BigDecimal.ZERO, new BigDecimal("3000.00")),
                new FinanceResponse.FeeKindBalance(2L, "Transport Fee", new BigDecimal("1000.00"), new BigDecimal("1000.00"), BigDecimal.ZERO, BigDecimal.ZERO)
        ));
        when(financeRepository.insertCharge(
                900L, 1L, null, null,
                "PROMOTION_CARRY_FORWARD:101:1",
                new BigDecimal("3000.00"),
                LocalDate.parse("2027-04-01"),
                "Carry-forward due from previous enrollment 101"
        )).thenReturn(Optional.of(500L));

        PromotionResponse response = service.confirm(new PromotionRequest(
                26, 27, List.of(), List.of(), List.of(), null, null, null, null));

        assertTrue(response.readyToConfirm());
        verify(financeRepository).insertCharge(
                900L, 1L, null, null,
                "PROMOTION_CARRY_FORWARD:101:1",
                new BigDecimal("3000.00"),
                LocalDate.parse("2027-04-01"),
                "Carry-forward due from previous enrollment 101"
        );
    }

    @Test
    void previewAllowsPromotionWhenThereAreNoActiveClassTwelveStudents() {
        PromotionRepository repo = mock(PromotionRepository.class);
        PromotionService service = serviceWithYears(repo, mock(DiscontinuationService.class));
        when(repo.findActiveStudents(26)).thenReturn(List.of(student(101, 1001, 1, "Nursery", null)));
        when(repo.activeClassExists(11, 27)).thenReturn(true);
        when(repo.enrollmentExists(1001, 27)).thenReturn(false);
        when(repo.findClass(11, 27)).thenReturn(Optional.of(new PromotionRepository.ClassInfo(11, "LKG", null)));

        PromotionResponse response = service.preview(new PromotionRequest(
                26, 27, List.of(mapping(1, 11)), List.of(), List.of(), null, null, null, null));

        assertTrue(response.readyToConfirm());
        assertEquals(1, response.toPromote());
        assertEquals(0, response.toGraduate());
        assertEquals("LKG", decision(response, 1001).destinationGrade());
    }

    private static PromotionService serviceWithYears(
            PromotionRepository repo,
            DiscontinuationService discontinuation) {
        when(repo.findAcademicYear(26)).thenReturn(Optional.of(SOURCE_YEAR));
        when(repo.findAcademicYear(27)).thenReturn(Optional.of(DESTINATION_YEAR));
        return new PromotionService(
                repo,
                discontinuation,
                mock(AuditService.class),
                mock(StudentRouteRepository.class),
                mock(FinanceRepository.class)
        );
    }

    private static PromotionRepository.SourceStudent student(
            int enrollmentId, int studentId, int classId, String grade, String section) {
        return new PromotionRepository.SourceStudent(
                enrollmentId, studentId, "Student " + studentId, "ADM" + studentId,
                classId, grade, section, 1, BigDecimal.ZERO, null);
    }

    private static PromotionRequest.ClassMapping mapping(int sourceClassId, int destinationClassId) {
        return new PromotionRequest.ClassMapping(sourceClassId, destinationClassId);
    }

    private static PromotionResponse.StudentDecision decision(PromotionResponse response, int studentId) {
        return response.students().stream()
                .filter(student -> student.studentId() == studentId)
                .findFirst()
                .orElseThrow();
    }
}
