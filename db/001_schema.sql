BEGIN;
CREATE TABLE family(
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    father_name VARCHAR(100) NOT NULL,
    mother_name VARCHAR(100) NOT NULL,
    address TEXT NOT NULL,
    contact_number VARCHAR(15) NOT NULL,
    alternate_contact_number VARCHAR(15),
    created_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE TABLE category(
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE academic_year(
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(20) NOT NULL UNIQUE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_current BOOLEAN NOT NULL DEFAULT false,
    CHECK (start_date < end_date)
);
CREATE UNIQUE INDEX one_current_year
ON academic_year (is_current)
WHERE is_current;

CREATE TABLE class(
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    grade VARCHAR(20) NOT NULL,
    section VARCHAR(10),
    sort_order INTEGER NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    UNIQUE NULLS NOT DISTINCT (grade, section)
);
CREATE TABLE fee_kind (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    frequency   VARCHAR(10) NOT NULL
                CHECK (frequency IN (
                    'monthly',
                    'quarterly',
                    'yearly',
                    'one_time'
                )),
    description TEXT,
    is_compulsory BOOLEAN NOT NULL DEFAULT true,
    is_active   BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE route(
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE role(
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE
);
COMMIT;