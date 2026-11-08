package com.school.api.student;

import java.util.List;

public record SiblingCandidate(
        Family family,
        List<SiblingView> students
) {}

