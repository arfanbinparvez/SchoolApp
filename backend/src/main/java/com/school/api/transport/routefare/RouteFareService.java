
package com.school.api.transport.routefare;

import com.school.api.common.NotFoundException;
import com.school.api.common.BadRequestException;
import com.school.api.security.audit.AuditService;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
public class RouteFareService {

    private final RouteFareRepository repo;
    private final AuditService auditService;

    public RouteFareService(RouteFareRepository repo, AuditService auditService) {
        this.repo = repo;
        this.auditService = auditService;
    }

    // List fares, optionally filtered by route and academic year
    @Transactional(readOnly = true)
    public List<RouteFareResponse.Fare> findAll(
            Long routeId,
            Long academicYearId) {

        return repo.findAll(routeId, academicYearId);
    }

    // Get one route fare
    @Transactional(readOnly = true)
    public RouteFareResponse.Fare findById(long id) {

        return getFare(id);
    }

    // Create a fare for an active route and existing academic year
    @Transactional
    public RouteFareResponse.Fare create(
            RouteFareRequest.Create request) {

        checkActiveRoute(request.routeId());
        checkAcademicYear(request.academicYearId());
        checkMonthlyFeeKind(request.feeKindId());

        long id = repo.insert(
                request.routeId(),
                request.academicYearId(),
                request.feeKindId(),
                request.monthlyFare()
        );
        auditService.record(
                "INSERT",
                "route_fare",
                id,
                null,
                "{\"route_id\":" + request.routeId() + ",\"academic_year_id\":" + request.academicYearId() + ",\"monthly_fare\":\"" + request.monthlyFare() + "\"}"
        );

        return getFare(id);
    }

    // Update fare and record history when the amount changes
    @Transactional
    public RouteFareResponse.Fare update(
            long id,
            RouteFareRequest.Update request,
            long changedBy) {

        checkMonthlyFeeKind(request.feeKindId());
        BigDecimal oldAmount = repo.findAmountForUpdate(id)
                .orElseThrow(() ->
                        new NotFoundException("Route fare not found"));

        BigDecimal newAmount = request.monthlyFare();

        if (oldAmount.compareTo(newAmount) != 0) {

            repo.updateAmount(id, request.feeKindId(), newAmount);

            repo.insertHistory(
                    id,
                    oldAmount,
                    newAmount,
                    request.effectiveDate(),
                    changedBy,
                    request.remarks().trim()
            );
        }
        if (oldAmount.compareTo(newAmount) == 0) {
            repo.updateAmount(id, request.feeKindId(), newAmount);
        }

        auditService.record(
                "UPDATE",
                "route_fare",
                id,
                "{\"monthly_fare\":\"" + oldAmount + "\"}",
                "{\"monthly_fare\":\"" + newAmount + "\"}"
        );

        return getFare(id);
    }

    // Get fare change history
    @Transactional(readOnly = true)
    public List<RouteFareResponse.History> findHistory(long id) {

        getFare(id);

        return repo.findHistory(id);
    }

    private void checkActiveRoute(long routeId) {

        if (!repo.activeRouteExists(routeId)) {
            throw new NotFoundException(
                    "Active route not found");
        }
    }

    private void checkAcademicYear(long academicYearId) {

        if (!repo.academicYearExists(academicYearId)) {
            throw new NotFoundException(
                    "Academic year not found");
        }
    }

    private void checkMonthlyFeeKind(long feeKindId) {
        if (!repo.activeMonthlyFeeKindExists(feeKindId)) {
            throw new BadRequestException("Select an active monthly fee kind for transport fares");
        }
    }

    private RouteFareResponse.Fare getFare(long id) {

        return repo.findById(id)
                .orElseThrow(() ->
                        new NotFoundException("Route fare not found"));
    }
}


