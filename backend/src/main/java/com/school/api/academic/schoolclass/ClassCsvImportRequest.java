package com.school.api.academic.schoolclass;

public record ClassCsvImportRequest(
        String csvText,
        boolean overwriteExisting,
        Integer academicYearId
) {
    public ClassCsvImportRequest(String csvText, boolean overwriteExisting) {
        this(csvText, overwriteExisting, null);
    }
}
