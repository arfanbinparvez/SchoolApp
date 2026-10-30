package com.school.api.studentroute;

import java.time.LocalDate;

public record StudentRouteResponse(
        Long id,
        Long enrollmentId,
        Long routeId,
        LocalDate startDate,
        LocalDate endDate
) {}