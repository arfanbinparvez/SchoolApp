package com.school.api.academic.schoolclass;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ClassRequestTest {
    @Test
    void comparisonKeyIgnoresCaseAndWhitespace() {
        var request = new ClassRequest("  lkg  ", " a ", null);

        assertEquals("lkg", request.normalizedGrade());
        assertEquals("a", request.normalizedSection());
    }
}
