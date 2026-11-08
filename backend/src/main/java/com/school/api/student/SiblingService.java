package com.school.api.student;

import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class SiblingService {

    private final FamilyRepository families;
    private final StudentRepository students;

    public SiblingService(
            FamilyRepository families,
            StudentRepository students
    ) {
        this.families = families;
        this.students = students;
    }

    public List<SiblingCandidate> candidates(FamilyInput input) {
        return families.findCandidates(input).stream()
                .map(f -> new SiblingCandidate(
                        f,
                        students.findByFamily(f.id())
                ))
                .toList();
    }
}

