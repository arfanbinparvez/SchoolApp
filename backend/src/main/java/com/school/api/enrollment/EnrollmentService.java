package com.school.api.enrollment;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class EnrollmentService {

    private final EnrollmentRepository repository;

    public EnrollmentService(EnrollmentRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public EnrollmentView enroll(EnrollmentRequest request) {

        if (!repository.studentExists(request.studentId())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Student not found"
            );
        }

        if (!repository.classExists(request.classId())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Active class not found"
            );
        }

        if (!repository.academicYearExists(request.academicYearId())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Academic year not found"
            );
        }

        if (repository.enrollmentExists(
                request.studentId(),
                request.academicYearId()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Student is already enrolled in this academic year"
            );
        }

        Integer rollNumber = request.rollNumber();

        if (rollNumber == null) {
            rollNumber = repository.nextRollNumber(
                    request.classId(),
                    request.academicYearId()
            );
        }

        if (repository.rollNumberExists(
                request.classId(),
                request.academicYearId(),
                rollNumber
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Roll number already exists in this class and academic year"
            );
        }

        Integer enrollmentId = repository.insert(request, rollNumber);

        return getEnrollment(enrollmentId);
    }

    @Transactional
    public EnrollmentView update(
            Integer enrollmentId,
            EnrollmentUpdate request
    ) {

        Integer classId = repository.findClassId(enrollmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Enrollment not found"
                ));

        Integer yearId = repository.findYearId(enrollmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Enrollment not found"
                ));

        if (repository.rollNumberExists(
                classId,
                yearId,
                request.rollNumber()
        )) {
            EnrollmentView existing = getEnrollment(enrollmentId);

            if (!existing.rollNumber().equals(request.rollNumber())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Roll number already exists in this class and academic year"
                );
            }
        }

        repository.update(enrollmentId, request);

        return getEnrollment(enrollmentId);
    }

    public EnrollmentView getEnrollment(Integer enrollmentId) {

        return repository.findById(enrollmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Enrollment not found"
                ));
    }

    public List<EnrollmentView> getStudentEnrollments(Integer studentId) {

        if (!repository.studentExists(studentId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Student not found"
            );
        }

        return repository.findByStudent(studentId);
    }

    public List<RosterRow> getRoster(
            Integer classId,
            Integer yearId
    ) {

        if (!repository.classExists(classId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Active class not found"
            );
        }

        if (!repository.academicYearExists(yearId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Academic year not found"
            );
        }

        return repository.findRoster(classId, yearId);
    }
}