package com.school.api.finance;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public final class FinanceRequest {

    private FinanceRequest() {}

    public enum ChargeType {
        FEE_STRUCTURE,
        TRANSPORT
    }

    public enum ProrationMethod {
        FULL_MONTH,
        PRORATED
    }

    public record GenerateCharges(
            @NotNull @Positive Long academicYearId,
            @NotNull @Positive Long feeKindId,
            @NotNull ChargeType chargeType,
            @NotNull LocalDate periodStart,
            ProrationMethod prorationMethod
    ) {}

    public record CreatePayment(
            @NotNull @Positive Long enrollmentId,
            @NotNull @Positive Long feeKindId,

            @NotNull
            @DecimalMin("0.01")
            @Digits(integer = 8, fraction = 2)
            BigDecimal amount,

            @NotNull LocalDate paidOn,

            @Size(max = 30)
            String receiptNumber,

            @NotNull
            @Pattern(
                    regexp = "cash|upi|cheque|bank",
                    message = "Payment mode must be cash, upi, cheque or bank"
            )
            String paymentMode,

            @Size(max = 2000)
            String remarks,

            @DecimalMin("0")
            @Digits(integer = 8, fraction = 2)
            BigDecimal concessionAmount,

            @Size(max = 2000)
            String concessionReason
    ) {}

    public record ReversePayment(
            @NotNull
            @DecimalMin("0.01")
            @Digits(integer = 8, fraction = 2)
            BigDecimal amount,

            @NotNull
            @Size(max = 500)
            String reason
    ) {}
}

