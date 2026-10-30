BEGIN;

CREATE TABLE enrollment (
    id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id        INTEGER       NOT NULL REFERENCES student(id)       ON DELETE RESTRICT,
    class_id          INTEGER       NOT NULL REFERENCES class(id)         ON DELETE RESTRICT,
    academic_year_id  INTEGER       NOT NULL REFERENCES academic_year(id) ON DELETE RESTRICT,
    roll_number       INTEGER NOT NULL CHECK (roll_number > 0),
    concession_amount NUMERIC(10,2) NOT NULL DEFAULT 0
                      CHECK (concession_amount >= 0),
    concession_reason TEXT,
    UNIQUE (student_id, academic_year_id),
    UNIQUE (class_id, academic_year_id, roll_number)
);

CREATE INDEX idx_enrollment_class_year
ON enrollment (class_id, academic_year_id);

COMMIT;
