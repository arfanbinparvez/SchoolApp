BEGIN;

ALTER TABLE student_route
    ADD COLUMN IF NOT EXISTS reason TEXT;

CREATE TABLE IF NOT EXISTS school_profile (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    school_name VARCHAR(150) NOT NULL,
    school_code VARCHAR(50),
    address TEXT,
    phone VARCHAR(30),
    email VARCHAR(120),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS backup_record (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    file_name VARCHAR(200) NOT NULL,
    file_path TEXT NOT NULL,
    database_name VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    checksum VARCHAR(128),
    status VARCHAR(30) NOT NULL DEFAULT 'COMPLETED',
    created_by INTEGER REFERENCES app_user(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS restore_record (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    backup_id INTEGER REFERENCES backup_record(id) ON DELETE RESTRICT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at TIMESTAMPTZ,
    status VARCHAR(30) NOT NULL DEFAULT 'VALIDATED',
    restored_by INTEGER REFERENCES app_user(id) ON DELETE SET NULL,
    notes TEXT
);

CREATE TABLE IF NOT EXISTS payment_reversal (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    payment_id INTEGER NOT NULL REFERENCES fee_payment(id) ON DELETE RESTRICT,
    amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    reason VARCHAR(500) NOT NULL,
    reversed_by INTEGER REFERENCES app_user(id) ON DELETE SET NULL,
    reversed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (payment_id, amount)
);

CREATE TABLE IF NOT EXISTS rollover_event (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source_year_id INTEGER NOT NULL REFERENCES academic_year(id) ON DELETE RESTRICT,
    target_year_id INTEGER NOT NULL REFERENCES academic_year(id) ON DELETE RESTRICT,
    status VARCHAR(30) NOT NULL DEFAULT 'PREVIEW',
    created_by INTEGER REFERENCES app_user(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    summary JSONB,
    CHECK (source_year_id <> target_year_id)
);

CREATE TABLE IF NOT EXISTS setup_state (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    setup_completed BOOLEAN NOT NULL DEFAULT false,
    setup_completed_at TIMESTAMPTZ,
    last_school_profile_id INTEGER REFERENCES school_profile(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_backup_created_at
    ON backup_record (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_restore_status
    ON restore_record (status);

CREATE INDEX IF NOT EXISTS idx_payment_reversal_payment
    ON payment_reversal (payment_id);

CREATE INDEX IF NOT EXISTS idx_rollover_event_years
    ON rollover_event (source_year_id, target_year_id);

WITH duplicate_classes AS (
    SELECT id,
           ROW_NUMBER() OVER (
               PARTITION BY LOWER(TRIM(grade)),
                            COALESCE(LOWER(TRIM(section)), '')
               ORDER BY id
           ) AS row_num
    FROM class
)
DELETE FROM class
WHERE id IN (
    SELECT id
    FROM duplicate_classes
    WHERE row_num > 1
);

CREATE UNIQUE INDEX IF NOT EXISTS class_grade_section_ci
    ON class (LOWER(TRIM(grade)), COALESCE(LOWER(TRIM(section)), ''));

-- DISCONTINUATION DUES TRACKING (cleared vs pending)
ALTER TABLE enrollment_discontinuation
    ADD COLUMN IF NOT EXISTS dues_cleared BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE enrollment_discontinuation
    ADD COLUMN IF NOT EXISTS dues_amount NUMERIC(10,2) NOT NULL DEFAULT 0
                      CHECK (dues_amount >= 0);

-- Soft deletion keeps financial history intact while removing a fee kind
-- from current dues and future billing.
ALTER TABLE fee_kind
    ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT false;

-- Allow promotion carry-forward charges (and other ad-hoc charges) to have
-- neither a fee structure nor a route fare source. The previous fee_charge
-- table required exactly one source (fee_charge XOR route_fare), which caused
-- "value is not in the allowed list (fee_charge_check)" when carrying forward
-- outstanding dues during student promotion. Relax to "at most one source."
DO $$
DECLARE
    rec RECORD;
BEGIN
    FOR rec IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'fee_charge'::regclass
          AND contype = 'c'
    LOOP
        EXECUTE format('ALTER TABLE fee_charge DROP CONSTRAINT %I', rec.conname);
    END LOOP;
END $$;

ALTER TABLE fee_charge
    ADD CONSTRAINT fee_charge_amount_positive CHECK (amount > 0),
    ADD CONSTRAINT fee_charge_single_source
        CHECK (fee_structure_id IS NULL OR route_fare_id IS NULL);

COMMIT;
