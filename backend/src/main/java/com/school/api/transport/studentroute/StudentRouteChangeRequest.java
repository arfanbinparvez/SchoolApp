package com.school.api.transport.studentroute;

import java.time.LocalDate;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record StudentRouteChangeRequest(
        @NotNull Long routeId,
        @NotNull LocalDate previousEndDate,
        @NotNull LocalDate newStartDate,
        @NotBlank @Size(max = 1000) String reason
) {}

