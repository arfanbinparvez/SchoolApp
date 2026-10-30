package com.school.api.admission;

import com.school.api.enrollment.EnrollmentView;

public record AdmissionResult(

        Integer studentId,

        boolean newStudentCreated,

        EnrollmentView enrollment

) {}