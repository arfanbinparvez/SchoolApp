package com.school.api.finance.feekind;

import com.school.api.common.BadRequestException;
import com.school.api.common.NotFoundException;
import com.school.api.security.audit.AuditService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class FeeKindService {

    private final FeeKindRepository repo;
    private final AuditService auditService;

    public FeeKindService(FeeKindRepository repo, AuditService auditService) {
        this.repo = repo;
        this.auditService = auditService;
    }

    // Get all active fee kinds
    @Transactional(readOnly = true)
    public List<FeeKindResponse> findAll() {
        return repo.findAll();
    }

    // Get all fee kinds including deleted ones
    @Transactional(readOnly = true)
    public List<FeeKindResponse> findAllIncludingDeleted() {
        return repo.findAllIncludingDeleted();
    }

    // Get a fee kind by ID
    @Transactional(readOnly = true)
    public FeeKindResponse findById(long id) {

        return repo.findById(id).orElseThrow(
                () -> new NotFoundException("Fee kind not found")
        );
    }

    @Transactional(readOnly = true)
    public FeeKindUsageResponse findUsage(long id) {
        findById(id);
        return new FeeKindUsageResponse(repo.findAppliedMonths(id), repo.findAppliedClasses(id));
    }

    // Create a fee kind
    @Transactional
    public FeeKindResponse create(FeeKindRequest request) {

        long id = repo.insert(request);
        auditService.record(
                "INSERT",
                "fee_kind",
                id,
                null,
                "{\"name\":\"" + jsonString(request.name()) + "\",\"frequency\":\"" + jsonString(request.frequency()) + "\"}"
        );

        return findById(id);
    }

    // Update a fee kind
    @Transactional
    public FeeKindResponse update(long id, FeeKindRequest request) {

        FeeKindResponse existing = findById(id);

        if (repo.update(id, request) == 0) {
            throw new NotFoundException("Fee kind not found or deleted");
        }

        auditService.record(
                "UPDATE",
                "fee_kind",
                id,
                "{\"name\":\"" + jsonString(existing.name()) + "\",\"frequency\":\"" + jsonString(existing.frequency()) + "\"}",
                "{\"name\":\"" + jsonString(request.name()) + "\",\"frequency\":\"" + jsonString(request.frequency()) + "\"}"
        );

        return findById(id);
    }

    // Activate a fee kind (also restores soft-deleted ones)
    @Transactional
    public FeeKindResponse activate(long id) {

        if (repo.findByIdIncludingDeleted(id).isEmpty()) {
            throw new NotFoundException("Fee kind not found");
        }

        int updated = repo.activate(id);
        if (updated == 0) {
            throw new BadRequestException("Fee kind is already active");
        }

        auditService.record(
                "UPDATE",
                "fee_kind",
                id,
                null,
                "{\"is_active\":true}"
        );

        return findById(id);
    }

    // Count fee_charge and fee_payment rows referencing this fee kind
    @Transactional(readOnly = true)
    public int countAssignments(long id) {
        return repo.countAssignments(id);
    }

    // Hard delete a fee kind. Cascades to fee_charge, fee_payment, fee_structure, route_fare rows.
    @Transactional
    public void delete(long id) {

        if (repo.findByIdIncludingDeleted(id).isEmpty()) {
            throw new NotFoundException("Fee kind not found");
        }

        repo.delete(id);
        auditService.record(
                "DELETE",
                "fee_kind",
                id,
                null,
                "{\"hard_deleted\":true}"
        );
    }

    private String jsonString(String value) {
        if (value == null) {
            return "null";
        }
        StringBuilder result = new StringBuilder();
        for (char ch : value.toCharArray()) {
            switch (ch) {
                case '\\' -> result.append("\\\\");
                case '"' -> result.append("\\\"");
                case '\n' -> result.append("\\n");
                case '\r' -> result.append("\\r");
                case '\t' -> result.append("\\t");
                default -> result.append(ch);
            }
        }
        return result.toString();
    }
}

