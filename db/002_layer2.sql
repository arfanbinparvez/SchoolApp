BEGIN;

CREATE TABLE student (
    id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    family_id         INTEGER      NOT NULL REFERENCES family(id)   ON DELETE RESTRICT,
    category          VARCHAR(20)  NOT NULL
                      CHECK (category IN ('General', 'SC', 'ST', 'OBC', 'Other')),
    admission_number     VARCHAR(30)  NOT NULL UNIQUE,
    name              VARCHAR(100) NOT NULL,
    date_of_birth     DATE         NOT NULL,
    gender            VARCHAR(10)  NOT NULL
                      CHECK (gender IN ('Male', 'Female', 'Other')),
    religion          VARCHAR(20)  NOT NULL
                      CHECK (religion IN ('Hindu', 'Muslim', 'Christian', 'Sikh',
                                          'Buddhist', 'Jain', 'Other')),
    email             VARCHAR(120),
    aadhaar_number       VARCHAR(12)  NOT NULL UNIQUE
                      CHECK (aadhaar_number~ '^[0-9]{12}$'),
    aadhaar_shila_number VARCHAR(30)  UNIQUE,
    pen_number     VARCHAR(20)  NOT NULL UNIQUE,
    date_of_admission DATE         NOT NULL,
    remarks           TEXT,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_student_family   ON student (family_id);
CREATE INDEX idx_student_category ON student (category);

-- 2. CLASS-WISE FEE STRUCTURE
CREATE TABLE fee_structure (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    class_id         INTEGER NOT NULL
                     REFERENCES class(id) ON DELETE RESTRICT,

    academic_year_id INTEGER NOT NULL
                     REFERENCES academic_year(id) ON DELETE RESTRICT,

    fee_kind_id      INTEGER NOT NULL
                     REFERENCES fee_kind(id) ON DELETE CASCADE,

    amount           NUMERIC(10,2) NOT NULL
                     CHECK (amount >= 0),

    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (class_id, academic_year_id, fee_kind_id)
);
CREATE TABLE route_fare (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    route_id         INTEGER NOT NULL
                     REFERENCES route(id) ON DELETE CASCADE,

    academic_year_id INTEGER NOT NULL
                     REFERENCES academic_year(id) ON DELETE RESTRICT,

    monthly_fare     NUMERIC(10,2) NOT NULL
                     CHECK (monthly_fare >= 0),

    fee_kind_id      INTEGER NOT NULL REFERENCES fee_kind(id) ON DELETE CASCADE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (route_id, academic_year_id)
);

-- Keep legacy/unlinked route fares in the Finance ledger under Transport.
UPDATE route_fare rf
   SET fee_kind_id = (
       SELECT fk.id
         FROM fee_kind fk
        WHERE lower(trim(fk.name)) IN ('transport', 'transport fee')
          AND fk.frequency = 'monthly'
          AND fk.is_active = true
        ORDER BY CASE lower(trim(fk.name)) WHEN 'transport' THEN 0 ELSE 1 END, fk.id
        LIMIT 1
   )
 WHERE rf.fee_kind_id IS NULL
   AND EXISTS (
       SELECT 1
         FROM fee_kind fk
        WHERE lower(trim(fk.name)) IN ('transport', 'transport fee')
          AND fk.frequency = 'monthly'
          AND fk.is_active = true
   );

CREATE TABLE app_user (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    role_id       INTEGER NOT NULL
                  REFERENCES role(id) ON DELETE RESTRICT,

    username      VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name     VARCHAR(100) NOT NULL,

    is_active     BOOLEAN NOT NULL DEFAULT true,

    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE fee_structure_history (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    fee_structure_id INTEGER NOT NULL
                     REFERENCES fee_structure(id) ON DELETE RESTRICT,

    old_amount       NUMERIC(10,2) NOT NULL
                     CHECK (old_amount >= 0),

    new_amount       NUMERIC(10,2) NOT NULL
                     CHECK (new_amount >= 0),

    effective_date   DATE NOT NULL,

    changed_by       INTEGER NOT NULL
                     REFERENCES app_user(id) ON DELETE RESTRICT,

    remarks          TEXT NOT NULL,

    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_fee_structure_history
    ON fee_structure_history (fee_structure_id, effective_date);
CREATE TABLE route_fare_history (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    route_fare_id    INTEGER NOT NULL
                     REFERENCES route_fare(id) ON DELETE CASCADE,

    old_amount       NUMERIC(10,2) NOT NULL
                     CHECK (old_amount >= 0),

    new_amount       NUMERIC(10,2) NOT NULL
                     CHECK (new_amount >= 0),

    effective_date   DATE NOT NULL,

    changed_by       INTEGER NOT NULL
                     REFERENCES app_user(id) ON DELETE RESTRICT,

    remarks          TEXT NOT NULL,

    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_route_fare_history
    ON route_fare_history (route_fare_id, effective_date);
COMMIT;
