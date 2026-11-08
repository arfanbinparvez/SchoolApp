package com.school.api.student.admission;

import com.school.api.student.enrollment.EnrollmentView;

public record AdmissionResult(

        Integer studentId,

        boolean newStudentCreated,

        EnrollmentView enrollment

) {}

