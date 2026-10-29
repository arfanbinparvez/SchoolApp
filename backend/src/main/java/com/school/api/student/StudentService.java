
package com.school.api.student;

import com.school.api.common.BadRequestException;
import com.school.api.common.NotFoundException;
import com.school.api.year.AcademicYearRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class StudentService {

    private final StudentRepository students;
    private final FamilyRepository families;
    private final AcademicYearRepository years;

    public StudentService(
            StudentRepository students,
            FamilyRepository families,
            AcademicYearRepository years) {
        this.students = students;
        this.families = families;
        this.years = years;
    }

    @Transactional
    public long create(StudentCreateRequest req) {
        long familyId;

        if (req.existingFamilyId() != null && req.family() != null) {
            throw new BadRequestException(
                    "Send either existingFamilyId or family, not both");
        }

        if (req.existingFamilyId() != null) {
            families.findById(req.existingFamilyId())
                    .orElseThrow(() ->
                            new NotFoundException("Family not found"));

            familyId = req.existingFamilyId();

        } else if (req.family() != null) {
            familyId = families.insert(req.family());

        } else {
            throw new BadRequestException(
                    "Provide existingFamilyId or family details");
        }

        return students.insert(familyId, req.details());
    }

    @Transactional
    public void update(long id, StudentInput in) {
        if (students.update(id, in) == 0) {
            throw new NotFoundException("Student not found");
        }
    }

    @Transactional
    public void updateFamily(long familyId, FamilyInput in) {
        if (families.update(familyId, in) == 0) {
            throw new NotFoundException("Family not found");
        }
    }

    public StudentDetail detail(long id) {
        StudentRow student = students.findRow(id)
                .orElseThrow(() ->
                        new NotFoundException("Student not found"));

        Family family = families.findById(student.familyId())
                .orElseThrow(() ->
                        new NotFoundException("Family not found"));

        List<SiblingView> siblings = students.findSiblings(id);

        return new StudentDetail(
                student,
                family,
                siblings,
                !siblings.isEmpty()
        );
    }

    public List<StudentListItem> search(
            String q, Long classId, Long yearId, int limit, int offset) {

        long year;

        if (yearId != null) {
            year = yearId;
        } else {
            year = years.currentId()
                    .orElseThrow(() ->
                            new BadRequestException(
                                    "No current academic year is set"));
        }

        int safeLimit = Math.max(1, Math.min(limit, 200));
        int safeOffset = Math.max(0, offset);

        return students.search(q, classId, year, safeLimit, safeOffset);
    }
}
