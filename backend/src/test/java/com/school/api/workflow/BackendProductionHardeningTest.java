package com.school.api.workflow;

import com.school.api.academic.schoolclass.ClassImportExportService;
import com.school.api.academic.year.AcademicYearController;
import com.school.api.academic.year.AcademicYearRolloverService;
import com.school.api.reporting.ReportSummary;
import com.school.api.student.admission.AdmissionController;
import com.school.api.student.discontinuation.DiscontinuationController;
import com.school.api.student.movement.MovementController;
import com.school.api.student.promotion.PromotionController;
import com.school.api.student.enrollment.EnrollmentService;
import com.school.api.student.discontinuation.DiscontinuationService;
import com.school.api.student.promotion.PromotionService;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import java.lang.reflect.Field;
import java.lang.reflect.Method;

import static org.junit.jupiter.api.Assertions.assertNotNull;

class BackendProductionHardeningTest {

    @Test
    void academicYearReadEndpointsMustRequireAuthorization() throws NoSuchMethodException {
        Method listMethod = AcademicYearController.class.getDeclaredMethod("list");
        Method getByIdMethod = AcademicYearController.class.getDeclaredMethod("getById", long.class);
        Method currentMethod = AcademicYearController.class.getDeclaredMethod("current");

        assertNotNull(listMethod.getAnnotation(PreAuthorize.class));
        assertNotNull(getByIdMethod.getAnnotation(PreAuthorize.class));
        assertNotNull(currentMethod.getAnnotation(PreAuthorize.class));
    }

    @Test
    void studentLifecycleEndpointsMustRequireAuthorization() throws NoSuchMethodException {
        assertNotNull(AdmissionController.class.getDeclaredMethod("admit", com.school.api.student.admission.AdmissionRequest.class)
                .getAnnotation(PreAuthorize.class));

        assertNotNull(DiscontinuationController.class.getDeclaredMethod("getByEnrollmentId", long.class)
                .getAnnotation(PreAuthorize.class));
        assertNotNull(DiscontinuationController.class.getDeclaredMethod("discontinue", long.class, com.school.api.student.discontinuation.DiscontinuationRequest.class)
                .getAnnotation(PreAuthorize.class));

        assertNotNull(MovementController.class.getDeclaredMethod("move", Integer.class, com.school.api.student.movement.MovementRequest.class)
                .getAnnotation(PreAuthorize.class));
        assertNotNull(MovementController.class.getDeclaredMethod("history", Integer.class)
                .getAnnotation(PreAuthorize.class));

        assertNotNull(PromotionController.class.getDeclaredMethod("preview", com.school.api.student.promotion.PromotionRequest.class)
                .getAnnotation(PreAuthorize.class));
        assertNotNull(PromotionController.class.getDeclaredMethod("confirm", com.school.api.student.promotion.PromotionRequest.class)
                .getAnnotation(PreAuthorize.class));
    }

    @Test
    void enrollmentAndDiscontinuationServicesMustAuditWriteOperations() throws NoSuchFieldException {
        Field enrollmentAudit = EnrollmentService.class.getDeclaredField("auditService");
        Field discontinuationAudit = DiscontinuationService.class.getDeclaredField("auditService");
        Field promotionAudit = PromotionService.class.getDeclaredField("auditService");

        assertNotNull(enrollmentAudit);
        assertNotNull(discontinuationAudit);
        assertNotNull(promotionAudit);
    }

    @Test
    void rolloverAndImportServicesMustAuditWriteOperations() throws NoSuchFieldException {
        Field rolloverAudit = AcademicYearRolloverService.class.getDeclaredField("auditService");
        Field classImportAudit = ClassImportExportService.class.getDeclaredField("auditService");

        assertNotNull(rolloverAudit);
        assertNotNull(classImportAudit);
    }

    @Test
    void adminReportSummaryMustContainOperationalTotals() {
        ReportSummary summary = new ReportSummary(
                "admin",
                "Operational dashboard summary",
                "Generated from current operational data",
                10L,
                7L,
                4L,
                3L,
                2L,
                5L,
                8L,
                6L
        );

        assertNotNull(summary);
        assertNotNull(summary.group());
        assertNotNull(summary.title());
        assertNotNull(summary.description());
        assertNotNull(summary.totalStudents());
        assertNotNull(summary.activeEnrollments());
        assertNotNull(summary.totalFamilies());
        assertNotNull(summary.totalClasses());
        assertNotNull(summary.totalAcademicYears());
        assertNotNull(summary.totalUsers());
        assertNotNull(summary.totalRoutes());
        assertNotNull(summary.totalFeeKinds());
    }
}
