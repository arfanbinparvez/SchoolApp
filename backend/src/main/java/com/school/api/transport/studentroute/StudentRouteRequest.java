package com.school.api.transport.studentroute;

import java.time.LocalDate;

import jakarta.validation.constraints.NotNull;

public record StudentRouteRequest(
        @NotNull Long routeId,
        @NotNull LocalDate startDate
) {}

