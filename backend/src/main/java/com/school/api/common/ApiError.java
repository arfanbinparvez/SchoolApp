package com.school.api.common;

import java.util.Map;

public record ApiError(int status, String message, Map<String, String> fields) {
    public static ApiError of(int status, String message) {
        return new ApiError(status, message, Map.of());
    }
}

