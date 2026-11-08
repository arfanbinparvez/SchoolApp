BEGIN;

CREATE TABLE permission (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    code VARCHAR(80) NOT NULL UNIQUE,

    description VARCHAR(200) NOT NULL
);

CREATE TABLE role_permission (
    role_id INTEGER NOT NULL
        REFERENCES role(id) ON DELETE RESTRICT,

    permission_id INTEGER NOT NULL
        REFERENCES permission(id) ON DELETE RESTRICT,

    PRIMARY KEY (role_id, permission_id)
);

CREATE INDEX idx_role_permission_permission
    ON role_permission (permission_id);

CREATE TABLE account_security (
    user_id INTEGER PRIMARY KEY
        REFERENCES app_user(id) ON DELETE CASCADE,

    failed_login_attempts INTEGER NOT NULL DEFAULT 0
        CHECK (failed_login_attempts >= 0),

    locked_until TIMESTAMPTZ,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE account_recovery (
    user_id INTEGER PRIMARY KEY
        REFERENCES app_user(id) ON DELETE CASCADE,

    recovery_key_hash VARCHAR(255) NOT NULL,

    failed_attempts INTEGER NOT NULL DEFAULT 0
        CHECK (failed_attempts >= 0),

    locked_until TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO permission (code, description) VALUES

-- Dashboard
('DASHBOARD_VIEW',
 'View the dashboard'),

-- Students
('STUDENT_VIEW',
 'View student records'),

('STUDENT_CREATE',
 'Create student records'),

('STUDENT_UPDATE',
 'Update student records'),

('STUDENT_SENSITIVE_VIEW',
 'View full sensitive student information'),

-- Enrollment
('ENROLLMENT_VIEW',
 'View student enrollments'),

('ENROLLMENT_CREATE',
 'Create student enrollments'),

('ENROLLMENT_UPDATE',
 'Update enrollments and student movements'),

-- Categories and classes
('CATEGORY_MANAGE',
 'Manage student categories'),

('CLASS_MANAGE',
 'Manage classes and sections'),

('ACADEMIC_YEAR_MANAGE',
 'Manage academic years'),

-- Transport
('ROUTE_VIEW',
 'View transport routes and assignments'),

('ROUTE_MANAGE',
 'Manage routes and student route assignments'),

-- Fees
('FEE_STRUCTURE_VIEW',
 'View fee structures'),

('FEE_STRUCTURE_MANAGE',
 'Manage fee structures'),

('FEE_CHARGE_VIEW',
 'View fee charges'),

('FEE_CHARGE_MANAGE',
 'Manage fee charges'),

('CONCESSION_VIEW',
 'View student concessions'),

('CONCESSION_MANAGE',
 'Manage student concessions'),

('PAYMENT_VIEW',
 'View payments and receipts'),

('PAYMENT_CREATE',
 'Record payments'),

('DUES_VIEW',
 'View outstanding dues and dues reports'),

-- Users and roles
('USER_MANAGE',
 'Create and manage application users'),

('ROLE_VIEW',
 'View roles and assigned permissions'),

('ROLE_MANAGE',
 'Create roles and assign permissions'),

-- Import and export
('IMPORT',
 'Import school records'),

('EXPORT',
 'Export school records'),

-- Audit and backup
('AUDIT_VIEW',
 'View audit logs'),

('BACKUP_MANAGE',
 'Create and restore database backups')

ON CONFLICT (code) DO NOTHING;

INSERT INTO role (name)
VALUES ('Admin')
ON CONFLICT (name) DO NOTHING;

INSERT INTO role_permission (role_id, permission_id)

SELECT
    r.id,
    p.id

FROM role r
CROSS JOIN permission p

WHERE r.name = 'Admin'

ON CONFLICT (role_id, permission_id) DO NOTHING;


COMMIT;
