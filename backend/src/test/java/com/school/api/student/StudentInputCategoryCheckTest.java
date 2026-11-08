package com.school.api.student;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;

class StudentInputCategoryCheckTest {

    @Test
    void acceptsCheckConstraintCategoryValues() {
        StudentInput input = new StudentInput(
                "ADM-1001",
                "Aisha Khan",
                "123456789012",
                null,
                "PEN-101",
                "Female",
                LocalDate.of(2012, 6, 3),
                "General",
                "Muslim",
                "aisha@example.com",
                LocalDate.of(2024, 4, 2),
                "Active"
        );

        assertEquals("General", input.category());
    }
}
