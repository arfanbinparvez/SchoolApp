
package com.school.api.student.promotion;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.LocalDate;
import java.util.List;

public record PromotionRequest(

        @NotNull
        @Positive
        Integer sourceAcademicYearId,

        @NotNull
        @Positive
        Integer destinationAcademicYearId,

        List<@Valid ClassMapping> classMappings,

        // Classes staff has identified as graduating classes.
        List<@Positive Integer> graduatingClassIds,

        // Only these students from graduating classes are treated as graduates.
        List<@Positive Integer> passedOutStudentIds,

        // Students staff wants to leave out of this promotion.
        List<@Positive Integer> excludedStudentIds,

        // Individual destination overrides, including manual assignments.
        List<@Valid StudentAssignment> individualAssignments,

        // Null means use the source academic year's end date.
        LocalDate graduationDate,

        String graduationRemarks

) {
    public record ClassMapping(
            @NotNull @Positive Integer sourceClassId,
            @NotNull @Positive Integer destinationClassId
    ) {}

    public record StudentAssignment(
            @NotNull @Positive Integer studentId,
            @NotNull @Positive Integer destinationClassId
    ) {}
}


