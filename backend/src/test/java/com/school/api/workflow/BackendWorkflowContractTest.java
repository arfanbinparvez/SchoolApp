package com.school.api.workflow;

import com.school.api.academic.year.AcademicYearController;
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

}
