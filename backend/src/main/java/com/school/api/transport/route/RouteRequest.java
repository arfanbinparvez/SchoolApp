package com.school.api.transport.route;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RouteRequest(

        @NotBlank
        @Size(max = 100)
        String name

) {}

