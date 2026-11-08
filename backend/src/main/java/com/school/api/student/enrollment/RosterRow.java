package com.school.api.student.enrollment;

public record RosterRow(

        Integer enrollmentId,
        Integer studentId,
        String studentName,
        String admissionNumber,
        Integer rollNumber,
        String status,
        String gender,
        String dateOfBirth,
        String category,
        String religion,
        String email,
        String dateOfAdmission,
        String remarks,
        String fatherName,
        String motherName,
        String address,
        String contactNumber,
        String alternateContactNumber,
        Double concessionAmount,
        String concessionReason,
        String concessionFrequency

) {}

