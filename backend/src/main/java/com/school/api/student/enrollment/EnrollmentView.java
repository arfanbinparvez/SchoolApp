package com.school.api.student.enrollment;

import java.math.BigDecimal;

public record EnrollmentView(

        Integer id,
        Integer studentId,
        String studentName,
        String admissionNumber,

        Integer classId,
        String grade,
        String section,

        Integer academicYearId,
        String academicYear,

        Integer rollNumber,

        BigDecimal concessionAmount,
        String concessionReason,
        String concessionFrequency,

        String status

) {}

