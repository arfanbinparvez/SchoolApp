package com.school.api.security.auth;

import com.school.api.academic.schoolclass.ClassImportExportController;
import com.school.api.student.StudentController;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertTrue;

class AuthorityPrefixContractTest {

    @Test
    void studentController_usesPrefixedPermissions() {
        assertHasPrefixedAuthorities(StudentController.class, List.of(
                "PERM_STUDENT_CREATE",
                "PERM_STUDENT_VIEW",
                "PERM_STUDENT_UPDATE"
        ));
    }

    @Test
    void classImportExportController_usesPrefixedPermissions() {
        assertHasPrefixedAuthorities(ClassImportExportController.class, List.of(
                "PERM_EXPORT",
                "PERM_IMPORT"
        ));
    }

    private void assertHasPrefixedAuthorities(Class<?> controllerClass, List<String> expectedAuthorities) {
        List<String> actualAuthorities = Arrays.stream(controllerClass.getDeclaredMethods())
                .map(this::readPreAuthorize)
                .filter(value -> value != null)
                .map(value -> value
                        .replace("hasAuthority('", "")
                        .replace("hasAuthority(\"", "")
                        .replace("')", "")
                        .replace("\")", "")
                        .replace("'", "")
                        .replace("\"", ""))
                .filter(value -> value.contains("PERM_"))
                .toList();

        for (String authority : expectedAuthorities) {
            assertTrue(actualAuthorities.contains(authority),
                    "Expected authority " + authority + " in controller methods; actual: " + actualAuthorities);
        }
    }

    private String readPreAuthorize(Method method) {
        PreAuthorize annotation = method.getAnnotation(PreAuthorize.class);
        return annotation == null ? null : annotation.value();
    }
}
