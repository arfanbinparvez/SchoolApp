const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const { spawn, execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const net = require('net');
const { createAppServer } = require('./server');

const IS_PACKAGED = app.isPackaged;
const ROOT = path.join(__dirname, '..');
const DESK = __dirname;

// Packaged builds ship companion files (jar, frontend
// dist) via electron-builder extraResources under process.resourcesPath.
// In dev, RESOURCES is the repo root and the same relative layout is used.
const RESOURCES = IS_PACKAGED ? process.resourcesPath : ROOT;
const assetPath = (...parts) => path.join(RESOURCES, ...parts);

// Writable per-user data. In dev this stays inside desktop/; once packaged
// (possibly under Program Files) it moves to the user's app-data folder.
const USER_DATA = IS_PACKAGED ? app.getPath('userData') : DESK;
const DATA_DIR = path.join(USER_DATA, 'data');
const LOG_DIR = path.join(DATA_DIR, 'logs');
const DIST_DIR = assetPath('frontend', 'dist');
const BACKEND_DIR = assetPath('backend');
const API_JAR = path.join(BACKEND_DIR, 'api.jar');

const API_PORT = 8080;
const WEB_PORT = 47820;

// --- Runtime resolution -------------------------------------------------
// Prefer locally installed runtimes. Bundled portable runtimes are only a
// fallback for development/test builds and are never started when local
// installations are available.

function firstExisting(...candidates) {
  return candidates.find((p) => fs.existsSync(p)) || null;
}

const BUNDLED_JAVA = assetPath('runtime', 'jre', 'bin', 'java.exe');
const BUNDLED_PG_BIN = assetPath('runtime', 'pgsql', 'bin');

function installedJavaCandidates() {
  const candidates = [];
  if (process.env.JAVA_HOME) candidates.push(path.join(process.env.JAVA_HOME, 'bin', 'java.exe'));
  for (const root of ['C:\\Program Files\\Java', 'C:\\Program Files\\Eclipse Adoptium']) {
    try {
      candidates.push(
        ...fs.readdirSync(root, { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && /^(jdk|jre)-?21/i.test(entry.name))
          .map((entry) => path.join(root, entry.name, 'bin', 'java.exe'))
      );
    } catch {}
  }
  return candidates;
}

function installedPostgresCandidates() {
  const root = 'C:\\Program Files\\PostgreSQL';
  try {
    return fs.readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && /^\\d+$/.test(entry.name))
      .sort((a, b) => Number(b.name) - Number(a.name))
      .map((entry) => path.join(root, entry.name, 'bin'));
  } catch {
    return [];
  }
}

const INSTALLED_JAVA = firstExisting(
  ...installedJavaCandidates(),
  'C:\\Program Files\\Java\\jdk-21\\bin\\java.exe',
  'C:\\Program Files\\Java\\jdk-21\\bin\\javaw.exe'
);
const JAVA = INSTALLED_JAVA || firstExisting(BUNDLED_JAVA) || 'java';
const INSTALLED_PG_BIN = firstExisting(
  ...installedPostgresCandidates(),
  'C:\\Program Files\\PostgreSQL\\18\\bin',
  'C:\\Program Files\\PostgreSQL\\17\\bin',
  'C:\\Program Files\\PostgreSQL\\16\\bin'
);
const PG_BIN = INSTALLED_PG_BIN || firstExisting(BUNDLED_PG_BIN);

// Only manage a private cluster when no installed PostgreSQL runtime exists.
// Locally installed PostgreSQL services belong to the user/system and remain
// untouched when the desktop app closes.
const PG_MANAGED = !INSTALLED_PG_BIN && !!firstExisting(path.join(BUNDLED_PG_BIN, 'pg_ctl.exe'));
const PG_DATA = path.join(USER_DATA, 'pgdata');
const PG_LOG = path.join(LOG_DIR, 'postgres.log');
const PG_PORT = 5433;

// --- Configuration ------------------------------------------------------

function readDotEnv(file) {
  const env = {};
  try {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      env[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    }
  } catch {}
  return env;
}

const envFile = readDotEnv(path.join(BACKEND_DIR, '.env'));
const dbName = (!IS_PACKAGED && process.env.DB_NAME) || envFile.DB_NAME || 'school_dev';
// In managed mode the app owns its cluster on PG_PORT, so DB_URL defaults to
// it; .env / process.env DB_URL still wins when set explicitly.
const DB_URL =
  (!IS_PACKAGED && process.env.DB_URL) ||
  (PG_MANAGED
    ? `jdbc:postgresql://127.0.0.1:${PG_PORT}/${dbName}`
    : envFile.DB_URL || `jdbc:postgresql://127.0.0.1:5432/${dbName}`);
const DB_USER = (!IS_PACKAGED && process.env.DB_USER) || envFile.DB_USER || 'school_app';
const DB_PASSWORD = (!IS_PACKAGED && process.env.DB_PASSWORD) || envFile.DB_PASSWORD || '123';

// --- Process helpers ----------------------------------------------------

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { windowsHide: true, ...opts }, (err, stdout, stderr) => {
      if (err) {
        err.stdout = stdout;
        err.stderr = stderr;
        reject(err);
      } else {
        resolve({ stdout, stderr });
      }
    });
  });
}

function logStream(name) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
  return fs.openSync(path.join(LOG_DIR, name), 'a');
}

let apiProcess = null;
let apiLogFd = null;

function startBackend() {
  const env = {
    ...process.env,
    DB_URL,
    DB_USER,
    DB_PASSWORD
  };

  if (PG_BIN) {
    env.PG_DUMP = path.join(PG_BIN, 'pg_dump.exe');
    env.PG_RESTORE = path.join(PG_BIN, 'pg_restore.exe');
    env.PSQL = path.join(PG_BIN, 'psql.exe');
  }

  if (fs.existsSync(API_JAR)) {
    apiLogFd = logStream('api.log');
    const args = [];
    if (PG_BIN) args.push(`-Dpg.bin.dir=${PG_BIN}`);
    args.push('-jar', API_JAR);
    apiProcess = spawn(JAVA, args, {
      cwd: IS_PACKAGED ? USER_DATA : BACKEND_DIR,
      env,
      stdio: ['ignore', apiLogFd, apiLogFd],
      windowsHide: true
    });
  } else {
    // No packaged jar: run through the maven wrapper instead.
    apiLogFd = logStream('api.log');
    apiProcess = spawn('cmd.exe', ['/d', '/s', '/c', 'mvnw.cmd', 'spring-boot:run'], {
      cwd: BACKEND_DIR,
      env,
      stdio: ['ignore', apiLogFd, apiLogFd],
      windowsHide: true
    });
  }

  apiProcess.on('exit', (code) => {
    if (!shuttingDown && win && !win.isDestroyed()) {
      win.webContents.send('backend-exit', code);
    }
  });
}

function stopBackend() {
  return new Promise((resolve) => {
    if (!apiProcess || !apiProcess.pid) return resolve();
    const pid = apiProcess.pid;
    execFile(
      'taskkill',
      ['/PID', String(pid), '/T', '/F'],
      { windowsHide: true },
      () => resolve()
    );
    apiProcess = null;
  });
}

// --- Database (managed mode, used once portable pgsql is bundled) --------

const PG_CTL = PG_BIN ? path.join(PG_BIN, 'pg_ctl.exe') : null;
const INITDB = PG_BIN ? path.join(PG_BIN, 'initdb.exe') : null;
const PSQL = PG_BIN ? path.join(PG_BIN, 'psql.exe') : null;
const CREATEDB = PG_BIN ? path.join(PG_BIN, 'createdb.exe') : null;

async function pgCtlStatus() {
  try {
    await run(PG_CTL, ['-D', PG_DATA, 'status']);
    return true;
  } catch {
    return false;
  }
}

async function ensureDatabaseCluster() {
  if (!fs.existsSync(path.join(PG_DATA, 'PG_VERSION'))) {
    await run(INITDB, ['-D', PG_DATA, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8']);
    fs.appendFileSync(
      path.join(PG_DATA, 'postgresql.conf'),
      `\nport = ${PG_PORT}\nlisten_addresses = '127.0.0.1'\n`
    );
  }
  if (!(await pgCtlStatus())) {
    await run(PG_CTL, ['-D', PG_DATA, '-l', PG_LOG, '-w', '-t', '60', 'start']);
  }
  await ensureDatabase();
}

function psqlAs(user, database, args) {
  return run(PSQL, [
    '-h', '127.0.0.1', '-p', String(PG_PORT), '-U', user,
    '-d', database, '-v', 'ON_ERROR_STOP=1', ...args
  ]);
}

const psqlAdmin = (sql) => psqlAs('postgres', 'postgres', ['-tAc', sql]);

async function ensureDatabase() {
  // Role ---------------------------------------------------------------
  const role = await psqlAdmin(`SELECT 1 FROM pg_roles WHERE rolname='${DB_USER}'`);
  if (role.stdout.trim() !== '1') {
    await psqlAdmin(`CREATE ROLE "${DB_USER}" LOGIN PASSWORD '${DB_PASSWORD}'`);
  }

  // Database -------------------------------------------------------------
  const db = await psqlAdmin(`SELECT 1 FROM pg_database WHERE datname='${dbName}'`);
  if (db.stdout.trim() !== '1') {
    await run(CREATEDB, [
      '-h', '127.0.0.1', '-p', String(PG_PORT), '-U', 'postgres',
      '-O', DB_USER, dbName
    ]);
  }

}

async function startDatabase() {
  if (!PG_MANAGED) return; // external postgres is expected to already be running
  await ensureDatabaseCluster();
}

function stopDatabase() {
  if (!PG_MANAGED || !PG_CTL) return Promise.resolve();
  return run(PG_CTL, ['-D', PG_DATA, '-m', 'fast', '-w', '-t', '30', 'stop'])
    .catch(() => {});
}

// --- Readiness checks ---------------------------------------------------

function checkTcp(host, port, timeoutMs = 3000) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    const done = (ok) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

async function waitForApi(timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (!shuttingDown && Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${API_PORT}/api/auth/setup-status`);
      if (res.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

// Vite may bind to ::1, 127.0.0.1, or both depending on how `npm run dev`
// was started, and auto-increments the port when 5173 is busy — probe the
// common loopback/port combinations and keep the first that serves our app.
const VITE_DEV_CANDIDATES = ['localhost', '127.0.0.1', '[::1]'].flatMap((host) =>
  [5173, 5174, 5175].map((port) => `http://${host}:${port}/`)
);

// Returns the Vite dev server URL when `npm run dev` is running, else null.
// Loading it instead of the embedded server makes frontend edits hot-reload
// inside the app window during development.
async function findDevServer() {
  for (const url of VITE_DEV_CANDIDATES) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (!res.ok) continue;
      const html = await res.text();
      if (html.includes('<div id="root"')) return url;
    } catch {}
  }
  return null;
}

// --- Window & boot sequence ----------------------------------------------

let win = null;
let webServer = null;
let webPort = null;
let shuttingDown = false;
let booting = false;
let bootTask = null;

function abortIfClosing() {
  if (shuttingDown) throw new Error('__closing__');
}

function sendStatus(message) {
  if (win && !win.isDestroyed()) {
    win.webContents.send('status', message);
  }
}

function sendError(message) {
  if (win && !win.isDestroyed()) {
    win.webContents.send('error', message);
  }
}

async function boot() {
  if (booting) return;
  booting = true;
  shuttingDown = false;

  try {
    if (IS_PACKAGED) {
      const requiredFiles = [
        API_JAR,
        path.join(DIST_DIR, 'index.html')
      ];
      const missingFiles = requiredFiles.filter((file) => !fs.existsSync(file));
      if (missingFiles.length) {
        throw new Error(`The installation is missing required app files: ${missingFiles.join(', ')}`);
      }
      if (!fs.existsSync(JAVA) && JAVA === 'java') {
        throw new Error('Java 21 is required. Install a local JDK 21, then start School App again.');
      }
      if (!PG_MANAGED && !PG_BIN) {
        throw new Error('PostgreSQL is required. Install PostgreSQL locally, start its service, then start School App again.');
      }
    }

    sendStatus('Starting database…');
    await startDatabase();
    abortIfClosing();

    if (!PG_MANAGED) {
      // External postgres: fail fast with a clear message if it is down.
      const m = DB_URL.match(/jdbc:postgresql:\/\/([^:/]+)(?::(\d+))?/);
      const host = m ? m[1] : '127.0.0.1';
      const port = m && m[2] ? Number(m[2]) : 5432;
      if (!(await checkTcp(host, port))) {
        throw new Error(`Cannot reach PostgreSQL at ${host}:${port}. Is the database service running?`);
      }
    }

    sendStatus('Starting backend…');
    startBackend();
    abortIfClosing();

    sendStatus('Almost ready…');
    const ready = await waitForApi(120000);
    abortIfClosing();
    if (!ready) {
      throw new Error(`The backend did not become ready in time. Check ${path.join(LOG_DIR, 'api.log')} for details.`);
    }

    // When the Vite dev server is running, load it so frontend source edits
    // appear live; it proxies /api to the backend on 8080 just like the
    // embedded server does. Otherwise serve the production build.
    const devUrl = await findDevServer();
    if (devUrl) {
      sendStatus('Ready');
      win.loadURL(devUrl);
      return;
    }

    sendStatus('Starting interface…');
    if (!webServer) {
      const created = await createAppServer(DIST_DIR, WEB_PORT);
      webServer = created.server;
      webPort = created.port;
    }

    sendStatus('Ready');
    win.loadURL(`http://127.0.0.1:${webPort}/`);
  } catch (err) {
    if (err && err.message === '__closing__') return;
    sendError(err.message || String(err));
  } finally {
    booting = false;
  }
}

function startBoot() {
  bootTask = boot().finally(() => {
    bootTask = null;
  });
  return bootTask;
}

async function shutdown() {
  shuttingDown = true;
  if (bootTask) await bootTask.catch(() => {});
  await stopBackend();
  if (webServer) {
    webServer.closeAllConnections?.();
    await new Promise((resolve) => webServer.close(() => resolve()));
    webServer = null;
  }
  await stopDatabase();
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    autoHideMenuBar: true,
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(DESK, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  // F11 toggles fullscreen; Ctrl+R / F5 reloads the page.
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
    } else if (
      input.key === 'r' && (input.control || input.meta) ||
      input.key === 'F5'
    ) {
      if (!shuttingDown) win.webContents.reload();
    }
  });

  win.loadFile(path.join(DESK, 'index.html'));

  win.on('close', (e) => {
    if (shuttingDown) return;
    e.preventDefault();
    shuttingDown = true;
    win.webContents.send('closing');
    shutdown().finally(() => app.quit());
  });

  win.on('closed', () => {
    win = null;
  });
}

// --- App lifecycle --------------------------------------------------------

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    createWindow();
    startBoot();
  });

  ipcMain.on('retry-startup', () => {
    shutdown().finally(startBoot);
  });

  ipcMain.handle('pick-backup-folder', async () => {
    if (!win || win.isDestroyed()) return null;
    const result = await dialog.showOpenDialog(win, {
      title: 'Choose backup folder',
      properties: ['openDirectory', 'createDirectory']
    });
    return result.canceled ? null : result.filePaths[0];
  });

  ipcMain.handle('pick-backup-file', async () => {
    if (!win || win.isDestroyed()) return null;
    const result = await dialog.showOpenDialog(win, {
      title: 'Choose backup file',
      properties: ['openFile'],
      filters: [{ name: 'Backup files', extensions: ['sql', 'dump', 'backup'] }]
    });
    return result.canceled ? null : result.filePaths[0];
  });

  app.on('before-quit', () => {
    // Last-resort synchronous cleanup; the close handler normally beats us here.
    if (apiProcess && apiProcess.pid) {
      try {
        require('child_process').execFileSync(
          'taskkill', ['/PID', String(apiProcess.pid), '/T', '/F'],
          { windowsHide: true, timeout: 10000 }
        );
      } catch {}
    }
    if (PG_MANAGED && PG_CTL) {
      try {
        require('child_process').execFileSync(
          PG_CTL, ['-D', PG_DATA, '-m', 'fast', '-w', '-t', '15', 'stop'],
          { windowsHide: true, timeout: 20000 }
        );
      } catch {}
    }
  });

  app.on('window-all-closed', () => app.quit());
}
