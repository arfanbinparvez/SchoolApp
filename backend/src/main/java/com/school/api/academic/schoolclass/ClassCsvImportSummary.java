package com.school.api.academic.schoolclass;

public record ClassCsvImportSummary(
        int imported,
        int updated,
        int skipped,
        String status
) {}
