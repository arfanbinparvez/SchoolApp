# SchoolApp

A school management backend built with Spring Boot and PostgreSQL. Handles students, enrollment, fees, transport, users and roles, audit logging, and database backup/restore.

## Tech stack

- Java 21
- React + Vite
- Spring Boot 4.1.1
- Spring Security
- Spring JDBC with HikariCP
- Flyway for database migrations
- PostgreSQL


## Backend setup

1. Copy `backend/.env.example` to `backend/.env` and fill in your own database connection details:

```
DB_URL=jdbc_database_connection_url
DB_USER=your_db_role
DB_PASSWORD=your_local_password
```

2. Make sure a PostgreSQL database exists and that the configured user can connect to it.

3. Run the backend:

```
./mvnw spring-boot:run
```

Flyway runs automatically on startup and applies the database migrations under `backend/src/main/resources/db/migration/`. If your database already has tables from an older version, `spring.flyway.baseline-on-migrate` is set to true so Flyway will baseline against the existing schema.

## Frontend

```
cd frontend
npm install
npm run dev -- --host 0.0.0.0
```

## Windows desktop installer

The Electron desktop app can bundle its own Temurin Java 21 runtime and PostgreSQL 18 runtime. It starts those services with the desktop app, keeps its database under the current Windows user's app-data directory, and shuts the services down when the app closes.

From `desktop`, run `npm install` once and then `npm run dist:win`. The build downloads the portable runtimes from Adoptium and EDB, builds the frontend and Spring Boot JAR, and creates an NSIS installer under `desktop/release`. Installing it creates Start menu and desktop shortcuts; launch School App from either shortcut. Node.js 22.12+, Java 21/JDK, and network access are needed on the build machine. The installed app does not require Node.js, Java, or PostgreSQL to be installed separately.

## Database migrations

Migrations are versioned SQL files in `backend/src/main/resources/db/migration/`:

- `V1__schema.sql`: core tables (family, academic year, class, fee kind, route, role)
- `V2__layer2.sql`: students, fee structure, route fare, users, history tables
- `V3__enrollment.sql`: enrollment, movement, discontinuation
- `V4__layer4.sql`: student routes, fee charges, payments, audit log
- `V5__workflow_extensions.sql`: school profile, backup/restore records, rollover, notes, previous balance
- `V6__security_schema.sql`: permissions, roles, account security

## Endpoints

The backend runs on `http://127.0.0.1:8080`. Most endpoints require authentication.

- `/actuator/health`: health check (auth protected)
- `/api/auth/*`: login and setup
- `/api/students/*`: student records
- `/api/enrollment/*`: enrollments
- `/api/finance/*`: fees, charges, payments
- `/api/transport/*`: routes and fares
- `/api/security/*`: users, roles, permissions
- `/api/audit/*`: audit log
- `/api/backup/*`: database backup and restore
- `/api/dashboard/*`: dashboard data
- `/api/reporting/*`: reports

## Notes
- The backend uses Spring Security. Admin role and permissions are seeded by the `V6__security_schema.sql` migration.
