# Phase 2 findings: desktop shell spike

## Result
Electron (desktop/) starts a portable Postgres (port 5433) and the Spring Boot jar
(backend/), waits for /actuator/health to report UP, opens the window, and stops
both on quit. Tested on a clean Windows 11 VM (VirtualBox, snapshot "clean"), not
Windows Sandbox, because the dev PC runs Windows Home.

## Layout
- backend/  Spring Boot app
- desktop/  Electron shell (main.js)
- runtime/  Postgres binaries and Java (ignored by Git; kept outside the repo in
            C:\My_Files\SchoolApp-scratch\runtime, copy back to run the shell)
- data/     generated Postgres data and log (ignored by Git)

## What the clean machine showed
- Postgres needs the Microsoft Visual C++ runtime (vcruntime140.dll). The installer
  must install it (vc_redist.x64.exe, silent) or ship the DLLs.
- Electron showed a "network service terminated, restarted" message once on the
  first launch in the VM. No visible effect. Re-check on a real PC.

## Lessons
- Stopping a parent does not stop its children: use taskkill /T, and test it.
- The "java" on PATH was a launcher; killing it left Java running on 8080.
- A command that returns is not proof the service is ready: poll the health URL.
- On startup, clean up leftovers from a crashed run (own Postgres, java on 8080).
- First-run setup (initdb, create database) must be safe to repeat.
- Spring Boot must listen on 127.0.0.1 only.

## For later phases
- Phase 3: run the db/ scripts against the real database (school_dev in development).
- Phase 9: replace "trust" authentication with a password.
- Phase 10: free-port search, language-independent netstat check, a freely
  redistributable trimmed Java, code signing, VC++ runtime install.