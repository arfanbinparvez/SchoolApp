const { app, BrowserWindow, dialog } = require('electron');
const { execFileSync, spawn } = require('child_process');
const path = require('path');

const PG_CTL = path.join(__dirname, '..', 'pgsql', 'bin', 'pg_ctl.exe');
const PG_DATA = path.join(__dirname, '..', 'pgdata');
const PG_LOG = path.join(__dirname, '..', 'pg.log');
const API_JAR = path.join(__dirname, '..', 'api', 'target', 'api-0.0.1-SNAPSHOT.jar');
const JAVA = path.join(__dirname, '..', 'jre', 'bin', 'java.exe');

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
  apiProcess = spawn(JAVA, ['-jar', API_JAR], { stdio: 'inherit' });  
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
      const res = await fetch('http://localhost:8080/actuator/health');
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

app.whenReady().then(async () => {
    try {
    console.log('electron main pid', process.pid);
    cleanupLeftovers();
    startPostgres();
    startApi();
  } catch (e) {
    console.log('startup failed:', e.message);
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