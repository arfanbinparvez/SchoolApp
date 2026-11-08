BEGIN;

CREATE TABLE enrollment (
    id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id        INTEGER       NOT NULL REFERENCES student(id)       ON DELETE RESTRICT,
    class_id          INTEGER       NOT NULL REFERENCES class(id)         ON DELETE RESTRICT,
    academic_year_id  INTEGER       NOT NULL REFERENCES academic_year(id) ON DELETE RESTRICT,
    roll_number       INTEGER       NOT NULL CHECK (roll_number > 0),
    concession_amount NUMERIC(10,2) NOT NULL DEFAULT 0
                      CHECK (concession_amount >= 0),
    concession_reason TEXT,
    concession_frequency VARCHAR(10)
                        CHECK (concession_frequency IN ('monthly', 'annually', 'one_time')),

    status            VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
                      CHECK (status IN ('ACTIVE', 'DISCONTINUED')),

    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (student_id, academic_year_id),
    UNIQUE (class_id, academic_year_id, roll_number)
);

CREATE INDEX idx_enrollment_class_year
    ON enrollment (class_id, academic_year_id);

CREATE INDEX idx_enrollment_student
    ON enrollment (student_id);

CREATE TABLE enrollment_movement (
    id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    enrollment_id     INTEGER NOT NULL
                      REFERENCES enrollment(id) ON DELETE RESTRICT,
    from_class_id     INTEGER NOT NULL
                      REFERENCES class(id) ON DELETE RESTRICT,
    to_class_id       INTEGER NOT NULL
                      REFERENCES class(id) ON DELETE RESTRICT,
    from_roll_number  INTEGER NOT NULL CHECK (from_roll_number > 0),
    to_roll_number    INTEGER NOT NULL CHECK (to_roll_number > 0),
    movement_date     DATE NOT NULL,
    reason            TEXT NOT NULL,
    remarks           TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),

    CHECK (from_class_id <> to_class_id)
);

CREATE INDEX idx_enrollment_movement_enrollment_date
    ON enrollment_movement (enrollment_id, movement_date);

CREATE TABLE enrollment_discontinuation (
    id                    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    enrollment_id         INTEGER NOT NULL UNIQUE
                          REFERENCES enrollment(id) ON DELETE RESTRICT,
    discontinuation_date  DATE NOT NULL,
    reason                TEXT NOT NULL,
    remarks               TEXT,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_discontinuation_date
    ON enrollment_discontinuation (discontinuation_date);

COMMIT;
