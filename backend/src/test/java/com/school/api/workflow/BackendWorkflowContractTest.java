package com.school.api.workflow;

import com.school.api.academic.year.AcademicYearController;
import com.school.api.academic.year.AcademicYearRepository;
import com.school.api.academic.year.AcademicYearRolloverResult;
import com.school.api.academic.year.AcademicYearRolloverService;
import com.school.api.backup.BackupController;
import com.school.api.finance.FinanceController;
import com.school.api.finance.FinanceRequest;
import com.school.api.security.audit.AuditService;
import com.school.api.security.auth.AuthPrincipal;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;

import java.lang.reflect.Method;
import java.lang.reflect.Parameter;
import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.*;

class BackendWorkflowContractTest {

    @Test
    void financeControllerExposesPaymentReversalFlow() {
        Method[] methods = FinanceController.class.getDeclaredMethods();
        Method reverseMethod = Arrays.stream(methods)
                .filter(m -> m.getName().equals("reversePayment"))
                .findFirst()
                .orElseThrow(() -> new AssertionError("reversePayment endpoint is missing"));

        assertNotNull(reverseMethod.getAnnotation(PostMapping.class));
        assertTrue(Arrays.stream(reverseMethod.getAnnotationsByType(PostMapping.class))
                .anyMatch(a -> Arrays.asList(a.path()).contains("/payments/{id}/reverse")));
        assertNotNull(reverseMethod.getAnnotation(PreAuthorize.class));

        Parameter[] params = reverseMethod.getParameters();
        assertTrue(Arrays.stream(params)
                .anyMatch(p -> p.isAnnotationPresent(org.springframework.web.bind.annotation.PathVariable.class)));
    }

    @Test
    void backupControllerExposesRestoreFlow() {
        Method[] methods = BackupController.class.getDeclaredMethods();
        Method restoreMethod = Arrays.stream(methods)
                .filter(m -> m.getName().equals("restore"))
                .findFirst()
                .orElseThrow(() -> new AssertionError("restore endpoint is missing"));

        assertNotNull(restoreMethod.getAnnotation(PostMapping.class));
        assertTrue(Arrays.stream(restoreMethod.getAnnotationsByType(PostMapping.class))
                .anyMatch(a -> Arrays.asList(a.path()).contains("/restore")));
        assertNotNull(restoreMethod.getAnnotation(PreAuthorize.class));
        assertNotNull(restoreMethod.getAnnotation(ResponseStatus.class));
    }

    @Test
    void academicYearPreviewEndpointUsesPreviewLogic() {
        AcademicYearRepository repo = org.mockito.Mockito.mock(AcademicYearRepository.class);
        AcademicYearRolloverService rolloverService = org.mockito.Mockito.mock(AcademicYearRolloverService.class);
        AuditService auditService = org.mockito.Mockito.mock(AuditService.class);
        AcademicYearController controller = new AcademicYearController(repo, rolloverService, auditService);

        AcademicYearRolloverResult expected = new AcademicYearRolloverResult(1L, 2L, 5, 1, "ROLL_OVER_PREVIEW");
        org.mockito.Mockito.when(rolloverService.preview(1L, 2L)).thenReturn(expected);

        AcademicYearRolloverResult result = controller.rolloverPreview(1L, 2L);

        assertEquals(expected, result);
        org.mockito.Mockito.verify(rolloverService).preview(1L, 2L);
        org.mockito.Mockito.verify(rolloverService, org.mockito.Mockito.never()).rollover(org.mockito.ArgumentMatchers.anyLong(), org.mockito.ArgumentMatchers.anyLong());
    }
}
