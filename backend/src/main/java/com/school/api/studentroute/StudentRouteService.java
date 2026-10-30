package com.school.api.studentroute;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.school.api.common.ConflictException;
import com.school.api.common.NotFoundException;

@Service
public class StudentRouteService {

    private final StudentRouteRepository repository;

    public StudentRouteService(StudentRouteRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<StudentRouteResponse> findHistory(long enrollmentId) {

        checkEnrollment(enrollmentId);

        return repository.findHistoryByEnrollment(enrollmentId);
    }

    @Transactional(readOnly = true)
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
        checkRoute(request.routeId());

        if (repository.findCurrentByEnrollment(enrollmentId).isPresent()) {
            throw new ConflictException(
                    "This enrollment already has a current route assignment");
        }

        long id = repository.insert(
                enrollmentId,
                request.routeId(),
                request.startDate());

        return getById(id);
    }

    @Transactional
    public StudentRouteResponse changeRoute(
            long enrollmentId,
            StudentRouteChangeRequest request) {

        checkEnrollment(enrollmentId);
        checkRoute(request.routeId());

        StudentRouteResponse current = repository
                .findCurrentByEnrollment(enrollmentId)
                .orElseThrow(() ->
                        new NotFoundException(
                                "Current route assignment not found"));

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
                request.newStartDate());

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
    }

    private void checkEnrollment(long enrollmentId) {

        if (!repository.enrollmentExists(enrollmentId)) {
            throw new NotFoundException("Enrollment not found");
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