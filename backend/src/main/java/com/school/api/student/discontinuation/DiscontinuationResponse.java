
package com.school.api.student.discontinuation;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

public record DiscontinuationResponse(

        long id,
        long enrollmentId,

        LocalDate discontinuationDate,
        String reason,
        String remarks,

        BigDecimal outstandingDuesAtExit,
        String duesStatus,
        LocalDate resolvedOn,

        boolean duesCleared,
        BigDecimal duesAmount,

        OffsetDateTime createdAt

) {}


