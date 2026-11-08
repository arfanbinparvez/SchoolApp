package com.school.api.student.admission;

import com.school.api.student.StudentService;
import com.school.api.student.enrollment.EnrollmentService;
import com.school.api.student.enrollment.EnrollmentRequest;
import com.school.api.student.enrollment.EnrollmentView;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AdmissionService {

    private final StudentService students;
    private final EnrollmentService enrollments;

    public AdmissionService(
            StudentService students,
            EnrollmentService enrollments) {

        this.students = students;
        this.enrollments = enrollments;
    }

    @Transactional
    public AdmissionResult admit(AdmissionRequest request) {

        boolean isNewStudent = request.newStudent() != null;
        boolean isMovement = request.movementStudentId() != null;

        // Exactly one student option must be provided.
        if (isNewStudent == isMovement) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Provide either newStudent details or movementStudentId"
            );
        }

        Integer studentId;

        if (isNewStudent) {

            // Create the student and family.
            long createdStudentId =
                    students.create(request.newStudent());

            studentId = Math.toIntExact(createdStudentId);

        } else {

            // Move an existing student internally.
            studentId = request.movementStudentId();
        }

        // Create enrollment.
        EnrollmentRequest enrollmentRequest =
                new EnrollmentRequest(
                        studentId,
                        request.classId(),
                        request.academicYearId(),
                        request.rollNumber(),
                        request.concessionAmount(),
                        request.concessionReason(),
                        request.concessionFrequency()
                );

        EnrollmentView enrollment =
                enrollments.enroll(enrollmentRequest);

        return new AdmissionResult(
                studentId,
                isNewStudent,
                enrollment
        );
    }
}

