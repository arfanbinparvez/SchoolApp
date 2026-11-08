package com.school.api.finance.feekind;

import java.util.List;

public record FeeKindUsageResponse(List<String> appliedMonths, List<String> appliedClasses) {}
