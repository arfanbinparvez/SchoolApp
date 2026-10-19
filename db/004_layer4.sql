BEGIN;

CREATE TABLE student_route (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    enrollment_id INTEGER NOT NULL REFERENCES enrollment(id) ON DELETE RESTRICT,
    route_id      INTEGER NOT NULL REFERENCES route(id)      ON DELETE RESTRICT,
    start_date    DATE    NOT NULL,
    end_date      DATE,
    CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE UNIQUE INDEX uq_student_route_current
    ON student_route (enrollment_id) WHERE end_date IS NULL;
CREATE INDEX idx_student_route_route ON student_route (route_id);

CREATE TABLE fee_payment (
    id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    enrollment_id  INTEGER       NOT NULL REFERENCES enrollment(id) ON DELETE RESTRICT,
    fee_kind_id    INTEGER       NOT NULL REFERENCES fee_kind(id)   ON DELETE RESTRICT,
    amount         NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    paid_on        DATE          NOT NULL,
    receipt_number VARCHAR(30)   UNIQUE,
    payment_mode   VARCHAR(10)   NOT NULL
                   CHECK (payment_mode IN ('cash', 'upi', 'cheque', 'bank')),
    remarks        TEXT,
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX idx_fee_payment_enrollment ON fee_payment (enrollment_id);

CREATE TABLE audit_log (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    user_id     INTEGER REFERENCES app_user(id) ON DELETE RESTRICT,
    action      VARCHAR(10) NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
    table_name  VARCHAR(50) NOT NULL,
    row_id      BIGINT      NOT NULL,
    old_values  JSONB,
    new_values  JSONB
);

CREATE INDEX idx_audit_table_row ON audit_log (table_name, row_id);

-- search support for the potential-sibling check
CREATE INDEX idx_family_contact     ON family (contact_number);
CREATE INDEX idx_family_alt_contact ON family (alternate_contact_number);

COMMIT;