package com.school.api.finance.fees;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public final class FeesResponse {

    private FeesResponse() {}

    // Fee structure information
    public record Fee(

            long id,

            long classId,
            String grade,
            String section,

            long academicYearId,
            String academicYearName,

            long feeKindId,
            String feeKindName,

            BigDecimal amount

    ) {}

    // Fee structure change history
    public record History(

            long id,
            long feeStructureId,

            BigDecimal oldAmount,
            BigDecimal newAmount,

            LocalDate effectiveDate,

            long changedBy,
            String changedByName,

            String remarks,
            OffsetDateTime createdAt

    ) {}

    // Result of applying a fee to multiple classes
    public record ApplyResult(

            long academicYearId,
            long feeKindId,

            BigDecimal amount,

            int createdCount,
            int skippedCount,

            List<Long> skippedClassIds

    ) {}
}

