package com.school.api.studentroute;

import java.time.LocalDate;

import jakarta.validation.constraints.NotNull;

public record StudentRouteEndRequest(
        @NotNull LocalDate endDate
) {}