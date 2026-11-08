
BEGIN;
CREATE TABLE student_route (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    enrollment_id INTEGER NOT NULL
                  REFERENCES enrollment(id) ON DELETE RESTRICT,

    route_id      INTEGER NOT NULL
                  REFERENCES route(id) ON DELETE CASCADE,

    start_date    DATE NOT NULL,
    end_date      DATE,

    CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE UNIQUE INDEX uq_student_route_current
    ON student_route (enrollment_id)
    WHERE end_date IS NULL;

CREATE INDEX idx_student_route_route
    ON student_route (route_id);

CREATE TABLE fee_charge (
    id                       INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    enrollment_id            INTEGER NOT NULL
                             REFERENCES enrollment(id) ON DELETE RESTRICT,

    fee_kind_id              INTEGER NOT NULL
                             REFERENCES fee_kind(id) ON DELETE CASCADE,

    fee_structure_id         INTEGER
                             REFERENCES fee_structure(id) ON DELETE RESTRICT,

    route_fare_id            INTEGER
                             REFERENCES route_fare(id) ON DELETE CASCADE,

    charge_reference         VARCHAR(60) NOT NULL,

    amount                   NUMERIC(10,2) NOT NULL
                             CONSTRAINT fee_charge_amount_positive CHECK (amount > 0),

    charge_date              DATE NOT NULL,

    remarks                  TEXT,

    created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- A charge references at most one source: a fee structure or a route fare.
    -- Ad-hoc charges (e.g. promotion carry-forward of outstanding dues) have
    -- neither source, so both columns may be NULL. Both columns may never be
    -- set at the same time.
    CONSTRAINT fee_charge_single_source
    CHECK (fee_structure_id IS NULL OR route_fare_id IS NULL),

    -- Prevent duplicate charge generation.
    UNIQUE (enrollment_id, fee_kind_id, charge_reference)
);

CREATE INDEX idx_fee_charge_enrollment
    ON fee_charge (enrollment_id);

CREATE INDEX idx_fee_charge_enrollment_kind
    ON fee_charge (enrollment_id, fee_kind_id);

CREATE INDEX idx_fee_charge_date
    ON fee_charge (charge_date);

CREATE TABLE fee_payment (
    id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    enrollment_id  INTEGER NOT NULL
                   REFERENCES enrollment(id) ON DELETE RESTRICT,

    fee_kind_id    INTEGER NOT NULL
                   REFERENCES fee_kind(id) ON DELETE CASCADE,

    amount         NUMERIC(10,2) NOT NULL
                   CHECK (amount > 0),

    paid_on        DATE NOT NULL,

    receipt_number VARCHAR(30) UNIQUE,

    payment_mode   VARCHAR(10) NOT NULL
                   CHECK (payment_mode IN (
                       'cash', 'upi', 'cheque', 'bank'
                   )),

    remarks        TEXT,

    concession_amount  NUMERIC(10,2) NOT NULL DEFAULT 0
                       CHECK (concession_amount >= 0),

    concession_reason  TEXT,

    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_fee_payment_enrollment
    ON fee_payment (enrollment_id);

CREATE INDEX idx_fee_payment_enrollment_kind
    ON fee_payment (enrollment_id, fee_kind_id);

CREATE TABLE discontinuation_fee_summary (
    id                       INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    discontinuation_id       INTEGER NOT NULL UNIQUE
                             REFERENCES enrollment_discontinuation(id)
                             ON DELETE RESTRICT,

    outstanding_dues_at_exit NUMERIC(10,2) NOT NULL
                             CHECK (outstanding_dues_at_exit >= 0),

    dues_status              VARCHAR(10) NOT NULL
                             CHECK (dues_status IN (
                                 'CLEARED', 'PENDING', 'WAIVED'
                             )),

    resolved_on              DATE,

    remarks                  TEXT,

    created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),

    CHECK (
        (dues_status = 'PENDING' AND resolved_on IS NULL)
        OR
        (dues_status IN ('CLEARED', 'WAIVED')
            AND resolved_on IS NOT NULL)
    )
);

CREATE TABLE audit_log (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    user_id     INTEGER
                REFERENCES app_user(id) ON DELETE RESTRICT,

    action      VARCHAR(10) NOT NULL
                CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),

    table_name  VARCHAR(50) NOT NULL,

    row_id      BIGINT NOT NULL,

    old_values  JSONB,

    new_values  JSONB
);

CREATE INDEX idx_audit_table_row
    ON audit_log (table_name, row_id);

CREATE INDEX idx_audit_occurred_at
    ON audit_log (occurred_at);


-- 6. FAMILY CONTACT SEARCH INDEXES

CREATE INDEX idx_family_contact
    ON family (contact_number);

CREATE INDEX idx_family_alt_contact
    ON family (alternate_contact_number);


COMMIT;
