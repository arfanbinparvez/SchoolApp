package com.school.api.transport.studentroute;

public record RouteStudentResponse(
        long studentId,
        String studentName,
        String className,
        String fatherName,
        String contact,
        String address
) {}
