package com.school.api.transport.studentroute;

import java.time.LocalDate;

public record StudentRouteResponse(
        Long id,
        Long enrollmentId,
        Long routeId,
        LocalDate startDate,
        LocalDate endDate,
        String reason
) {}

