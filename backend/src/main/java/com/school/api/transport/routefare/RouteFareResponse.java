
package com.school.api.transport.routefare;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

public final class RouteFareResponse {

    private RouteFareResponse() {}

    public record Fare(

            long id,

            long routeId,
            String routeName,

            long academicYearId,
            String academicYearName,

            Long feeKindId,
            String feeKindName,

            BigDecimal monthlyFare

    ) {}

    public record History(

            long id,
            long routeFareId,

            BigDecimal oldAmount,
            BigDecimal newAmount,

            LocalDate effectiveDate,

            long changedBy,
            String changedByName,

            String remarks,
            OffsetDateTime createdAt

    ) {}
}


