package com.school.api.transport.studentroute;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.school.api.common.ConflictException;
import com.school.api.common.NotFoundException;
import com.school.api.security.audit.AuditService;

@Service
public class StudentRouteService {

    private final StudentRouteRepository repository;
    private final AuditService auditService;

    public StudentRouteService(StudentRouteRepository repository, AuditService auditService) {
        this.repository = repository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<StudentRouteResponse> findHistory(long enrollmentId) {

        checkEnrollment(enrollmentId);

        return repository.findHistoryByEnrollment(enrollmentId);
    }

    @Transactional(readOnly = true)
    public List<RouteStudentResponse> findCurrentStudentsByRoute(long routeId) {
        checkRoute(routeId);
        return repository.findCurrentStudentsByRoute(routeId);
    }

    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    public StudentRouteResponse findCurrent(long enrollmentId) {

        checkEnrollment(enrollmentId);

        return repository.findCurrentByEnrollment(enrollmentId)
                .orElseThrow(() ->
                        new NotFoundException(
                                "Current route assignment not found"));
    }

    @Transactional
    public StudentRouteResponse assign(
            long enrollmentId,
            StudentRouteRequest request) {

        checkEnrollment(enrollmentId);
        checkCurrentYearEnrollment(enrollmentId);
        checkRoute(request.routeId());

        if (repository.findCurrentByEnrollment(enrollmentId).isPresent()) {
            throw new ConflictException(
                    "This enrollment already has a current route assignment");
        }

        long id = repository.insert(
                enrollmentId,
                request.routeId(),
                request.startDate(),
                null);

        auditService.record(
                "INSERT",
                "student_route",
                id,
                null,
                "{\"enrollment_id\":" + enrollmentId + ",\"route_id\":" + request.routeId() + ",\"start_date\":\"" + request.startDate() + "\"}"
        );

        return getById(id);
    }

    @Transactional
    public StudentRouteResponse changeRoute(
            long enrollmentId,
            StudentRouteChangeRequest request) {

        checkEnrollment(enrollmentId);
        checkCurrentYearEnrollment(enrollmentId);
        checkRoute(request.routeId());

        StudentRouteResponse current = repository
                .findCurrentByEnrollment(enrollmentId)
                .orElseThrow(() ->
                        new NotFoundException(
                                "Current route assignment not found"));

        if (current.routeId().equals(request.routeId())) {
            throw new ConflictException("Same route already assigned to this enrollment");
        }

        if (request.previousEndDate().isBefore(current.startDate())) {
            throw new ConflictException(
                    "Previous route end date cannot be before its start date");
        }

        if (!request.previousEndDate().isBefore(request.newStartDate())) {
            throw new ConflictException(
                    "Previous route must end before the new route starts");
        }

        int updated = repository.endAssignment(
                current.id(),
                request.previousEndDate());

        if (updated == 0) {
            throw new ConflictException(
                    "Could not end the current route assignment");
        }

        long newId = repository.insert(
                enrollmentId,
                request.routeId(),
                request.newStartDate(),
                request.reason());

        auditService.record(
                "INSERT",
                "student_route",
                newId,
                null,
                "{\"enrollment_id\":" + enrollmentId + ",\"route_id\":" + request.routeId() + ",\"start_date\":\"" + request.newStartDate() + "\",\"reason\":\"" + request.reason().replace("\\", "\\\\").replace("\"", "\\\"") + "\"}"
        );

        return getById(newId);
    }

    @Transactional
    public void endAssignment(
            long assignmentId,
            StudentRouteEndRequest request) {

        StudentRouteResponse assignment = repository.findById(assignmentId)
                .orElseThrow(() ->
                        new NotFoundException(
                                "Route assignment not found"));

        if (assignment.endDate() != null) {
            throw new ConflictException(
                    "This route assignment has already ended");
        }

        if (request.endDate().isBefore(assignment.startDate())) {
            throw new ConflictException(
                    "End date cannot be before start date");
        }

        int updated = repository.endAssignment(
                assignmentId,
                request.endDate());

        if (updated == 0) {
            throw new ConflictException(
                    "Could not end the route assignment");
        }

        auditService.record(
                "UPDATE",
                "student_route",
                assignmentId,
                null,
                "{\"end_date\":\"" + request.endDate() + "\"}"
        );
    }

    private void checkEnrollment(long enrollmentId) {

        if (!repository.enrollmentExists(enrollmentId)) {
            throw new NotFoundException("Enrollment not found");
        }
    }

    private void checkCurrentYearEnrollment(long enrollmentId) {
        if (!repository.activeEnrollmentBelongsToCurrentYear(enrollmentId)) {
            throw new ConflictException("Routes can only be assigned to active enrollments in the current academic year");
        }
    }

    private void checkRoute(long routeId) {

        if (!repository.routeExists(routeId)) {
            throw new NotFoundException("Route not found");
        }
    }

    private StudentRouteResponse getById(long id) {

        return repository.findById(id)
                .orElseThrow(() ->
                        new NotFoundException(
                                "Route assignment not found"));
    }
}

