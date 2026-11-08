package com.school.api.student.enrollment;

/**
 * One row of an imported roster sheet. Null fields mean "leave the stored value
 * alone", so a sheet only needs to carry the columns the school wants to change.
 */
public record RosterImportRow(

        String admissionNumber,
        Integer rollNumber,
        Double concessionAmount,
        String concessionReason,
        String concessionFrequency

) {}
