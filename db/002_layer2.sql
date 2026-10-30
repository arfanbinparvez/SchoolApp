BEGIN;

CREATE TABLE student (
    id                INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    family_id         INTEGER      NOT NULL REFERENCES family(id)   ON DELETE RESTRICT,
    category_id       INTEGER      NOT NULL REFERENCES category(id) ON DELETE RESTRICT,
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
CREATE INDEX idx_student_category ON student (category_id);

CREATE TABLE fee_structure (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    class_id         INTEGER       NOT NULL REFERENCES class(id)         ON DELETE RESTRICT,
    academic_year_id INTEGER       NOT NULL REFERENCES academic_year(id) ON DELETE RESTRICT,
    fee_kind_id      INTEGER       NOT NULL REFERENCES fee_kind(id)      ON DELETE RESTRICT,
    amount           NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
    UNIQUE (class_id, academic_year_id, fee_kind_id)
);

CREATE TABLE route_fare (
    id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    route_id         INTEGER       NOT NULL REFERENCES route(id)         ON DELETE RESTRICT,
    academic_year_id INTEGER       NOT NULL REFERENCES academic_year(id) ON DELETE RESTRICT,
    monthly_fare     NUMERIC(10,2) NOT NULL CHECK (monthly_fare >= 0),
    UNIQUE (route_id, academic_year_id)
);

CREATE TABLE app_user (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    role_id       INTEGER      NOT NULL REFERENCES role(id) ON DELETE RESTRICT,
    username      VARCHAR(50)  NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name     VARCHAR(100) NOT NULL,
    is_active     BOOLEAN      NOT NULL DEFAULT true,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

COMMIT;