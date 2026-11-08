package com.school.api.student;

import java.util.List;

public record StudentDetail(
        StudentRow student,
        Family family,
        List<SiblingView> siblings,
        boolean hasSiblings
) {}

