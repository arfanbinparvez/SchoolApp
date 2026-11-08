const { app, BrowserWindow, dialog } = require('electron');
const { execFileSync, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');


const ROOT = path.join(__dirname, '..');
const PG_BIN = path.join(ROOT, 'runtime', 'pgsql', 'bin');
const PG_CTL = path.join(PG_BIN, 'pg_ctl.exe');
const INITDB = path.join(PG_BIN, 'initdb.exe');
const PSQL = path.join(PG_BIN, 'psql.exe');
const CREATEDB = path.join(PG_BIN, 'createdb.exe');
const PG_DATA = path.join(ROOT, 'data', 'pgdata');
const PG_LOG = path.join(ROOT, 'data', 'pg.log');
const JAVA = path.join(ROOT, 'runtime', 'jre', 'bin', 'java.exe');
const API_JAR = path.join(ROOT, 'backend', 'target', 'api-0.0.1-SNAPSHOT.jar');

let apiProcess = null;

function startPostgres() {
  execFileSync(
    PG_CTL,
    ['-D', PG_DATA, '-o', '-p 5433', '-l', PG_LOG, 'start'],
    { stdio: 'inherit' }
  );
  console.log('postgres started');
}

function startApi() {
  const env = {
    ...process.env,
    DB_URL: 'jdbc:postgresql://127.0.0.1:5432/school_dev',
    DB_USER: 'school_app',
    DB_PASSWORD: '123'
  };

  apiProcess = spawn(JAVA, ['-jar', API_JAR], {
    stdio: 'inherit',
    env
  });
  console.log('api started, pid', apiProcess.pid);
  apiProcess.on('exit', (code) => console.log('api exited, code', code));
}

function stopApi() {
  if (apiProcess && apiProcess.pid) {
    try {
      execFileSync('taskkill', ['/PID', String(apiProcess.pid), '/T', '/F'], { stdio: 'ignore' });
      console.log('api tree stopped');
    } catch (e) {
      console.log('api already gone');
    }
  }
}

let stopped = false;
function stopPostgres() {
  if (stopped) return;
  stopped = true;
  try {
    execFileSync(PG_CTL, ['-D', PG_DATA, 'stop', '-m', 'fast'], { stdio: 'inherit' });
    console.log('postgres stopped');
  } catch (e) {
    console.log('stop failed:', e.message);
  }
}

function stopAll() {
  stopApi();      // the app stops first
  stopPostgres(); // the database stops last
}

async function waitForApi(timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch('http://127.0.0.1:8080/actuator/health');
      if (res.ok) return true;
    } catch (e) {
      // not listening yet, try again
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

function postgresIsRunning() {
  try {
    execFileSync(PG_CTL, ['-D', PG_DATA, 'status'], { stdio: 'ignore' });
    return true;
  } catch (e) {
    return false;
  }
}

function findListeningPid(port) {
  const out = execFileSync('netstat', ['-ano'], { encoding: 'utf8' });
  for (const line of out.split(/\r?\n/)) {
    if (line.includes('LISTENING') && line.includes(':' + port + ' ')) {
      const parts = line.trim().split(/\s+/);
      return parts[parts.length - 1];
    }
  }
  return null;
}

function isJava(pid) {
  const out = execFileSync(
    'tasklist',
    ['/FI', 'PID eq ' + pid, '/FO', 'CSV', '/NH'],
    { encoding: 'utf8' }
  );
  return out.toLowerCase().startsWith('"java.exe"');
}

function cleanupLeftovers() {
  const pid = findListeningPid(8080);
  if (pid && isJava(pid)) {
    execFileSync('taskkill', ['/PID', pid, '/T', '/F'], { stdio: 'ignore' });
    console.log('cleanup: stopped leftover api, pid', pid);
  }
  if (postgresIsRunning()) {
    execFileSync(PG_CTL, ['-D', PG_DATA, 'stop', '-m', 'fast'], { stdio: 'inherit' });
    console.log('cleanup: stopped leftover postgres');
  }
}

function ensureDataDir() {
  fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
  if (!fs.existsSync(path.join(PG_DATA, 'PG_VERSION'))) {
    console.log('first run: creating data folder');
    execFileSync(
      INITDB,
      ['-D', PG_DATA, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8'],
      { stdio: 'inherit' }
    );
  }
}

function ensureDatabase() {
  const out = execFileSync(
    PSQL,
    ['-h', 'localhost', '-p', '5432', '-U', 'school_app', '-tAc',
     "SELECT 1 FROM pg_database WHERE datname='school_dev'"],
    { encoding: 'utf8' }
  );
  if (out.trim() !== '1') {
    console.log('first run: creating database');
    execFileSync(
      CREATEDB,
      ['-h', 'localhost', '-p', '5432', '-U', 'school_app', 'school_dev'],
      { stdio: 'inherit' }
    );
  }
}

app.whenReady().then(async () => {
    try {
    console.log('electron main pid', process.pid);
    cleanupLeftovers();
    ensureDataDir();
    startPostgres();
    ensureDatabase();
    startApi();
   } catch (e) {
    console.log('startup failed:', e.message);
    dialog.showErrorBox('School App', 'Startup failed: ' + e.message);
    stopAll();
    app.quit();
    return;
  }

  const ready = await waitForApi(60000);
  if (!ready) {
    dialog.showErrorBox('School App', 'The application did not start in time.');
    stopAll();
    app.quit();
    return;
  }

  const win = new BrowserWindow({ width: 600, height: 400 });
  win.loadFile('index.html');
});
app.on('before-quit', stopAll);
app.on('window-all-closed', () => app.quit());