package com.school.api.studentroute;

import java.time.LocalDate;

import jakarta.validation.constraints.NotNull;

public record StudentRouteChangeRequest(
        @NotNull Long routeId,
        @NotNull LocalDate previousEndDate,
        @NotNull LocalDate newStartDate
) {}