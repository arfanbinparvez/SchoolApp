package com.school.api.security;

import com.school.api.finance.FinanceController;
import com.school.api.finance.fees.FeesController;
import com.school.api.finance.fees.FeesRequest;
import com.school.api.security.audit.AuditController;
import com.school.api.security.auth.AuthPrincipal;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import java.lang.reflect.Method;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PermissionContractTest {

    @Test
    void feeStructureEndpointsUseDatabasePermissionNames() throws Exception {
        Method create = FeesController.class.getDeclaredMethod(
                "create",
                FeesRequest.Create.class
        );
        assertEquals(
                "hasAuthority('PERM_FEE_STRUCTURE_MANAGE')",
                create.getAnnotation(PreAuthorize.class).value()
        );

        Method update = FeesController.class.getDeclaredMethod(
                "update",
                long.class,
                FeesRequest.Update.class,
                AuthPrincipal.class
        );
        assertEquals(
                "hasAuthority('PERM_FEE_STRUCTURE_MANAGE')",
                update.getAnnotation(PreAuthorize.class).value()
        );

        Method apply = FeesController.class.getDeclaredMethod(
                "apply",
                FeesRequest.Apply.class
        );
        assertEquals(
                "hasAuthority('PERM_FEE_STRUCTURE_MANAGE')",
                apply.getAnnotation(PreAuthorize.class).value()
        );
    }

    @Test
    void financeEndpointsUseDatabasePermissionNames() throws Exception {
        Method generateCharges = FinanceController.class.getDeclaredMethod(
                "generateCharges",
                com.school.api.finance.FinanceRequest.GenerateCharges.class
        );
        assertEquals(
                "hasAuthority('PERM_FEE_CHARGE_MANAGE')",
                generateCharges.getAnnotation(PreAuthorize.class).value()
        );

        Method createPayment = FinanceController.class.getDeclaredMethod(
                "createPayment",
                com.school.api.finance.FinanceRequest.CreatePayment.class
        );
        assertEquals(
                "hasAuthority('PERM_PAYMENT_CREATE')",
                createPayment.getAnnotation(PreAuthorize.class).value()
        );

        Method findDues = FinanceController.class.getDeclaredMethod(
                "findDues",
                long.class,
                java.time.LocalDate.class
        );
        assertEquals(
                "hasAuthority('PERM_DUES_VIEW')",
                findDues.getAnnotation(PreAuthorize.class).value()
        );
    }

    @Test
    void auditControllerUsesDatabasePermissionName() {
        assertEquals(
                "hasAuthority('PERM_AUDIT_VIEW')",
                AuditController.class.getAnnotation(PreAuthorize.class).value()
        );
    }
}
