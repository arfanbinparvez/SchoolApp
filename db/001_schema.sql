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
    academic_year_id INTEGER NOT NULL REFERENCES academic_year(id) ON DELETE CASCADE,
    grade VARCHAR(20) NOT NULL,
    section VARCHAR(10),
    sort_order INTEGER NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    UNIQUE (id, academic_year_id)
);
DROP INDEX IF EXISTS class_grade_section_ci;
CREATE UNIQUE INDEX class_year_grade_section_uq
ON class (academic_year_id, lower(trim(grade)), COALESCE(lower(trim(section)), ''));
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
    is_active   BOOLEAN NOT NULL DEFAULT true,
    is_deleted  BOOLEAN NOT NULL DEFAULT false
);

-- Transport fares are recurring monthly fees and must participate in Finance.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
          FROM fee_kind
         WHERE lower(trim(name)) IN ('transport', 'transport fee')
           AND frequency = 'monthly'
           AND is_active = true
    ) THEN
        IF NOT EXISTS (
            SELECT 1 FROM fee_kind WHERE lower(trim(name)) = 'transport'
        ) THEN
            INSERT INTO fee_kind (name, frequency, description, is_compulsory, is_active)
            VALUES ('Transport', 'monthly', 'Monthly recurring transport charges', true, true);
        ELSE
            INSERT INTO fee_kind (name, frequency, description, is_compulsory, is_active)
            VALUES ('Transport Fee', 'monthly', 'Monthly recurring transport charges', true, true);
        END IF;
    END IF;
END $$;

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
