package com.school.api.enrollment;

public record RosterRow(

        Integer enrollmentId,
        Integer studentId,
        String studentName,
        String admissionNumber,
        Integer rollNumber,
        String status

) {}