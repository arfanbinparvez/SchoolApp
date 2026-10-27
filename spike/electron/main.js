const { app, BrowserWindow } = require('electron');
const { execFileSync } = require('child_process');
const path = require('path');

const PG_CTL = path.join(__dirname, '..', 'pgsql', 'bin', 'pg_ctl.exe');
const PG_DATA = path.join(__dirname, '..', 'pgdata');
const PG_LOG = path.join(__dirname, '..', 'pg.log');

function startPostgres() {
  execFileSync(
    PG_CTL,
    ['-D', PG_DATA, '-o', '-p 5433', '-l', PG_LOG, 'start'],
    { stdio: 'inherit' }
  );
  console.log('postgres started');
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

app.whenReady().then(() => {
  try {
    startPostgres();
  } catch (e) {
    console.log('could not start postgres:', e.message);
    app.quit();
    return;
  }
  const win = new BrowserWindow({ width: 600, height: 400 });
  win.loadFile('index.html');
});

app.on('before-quit', stopPostgres);
app.on('window-all-closed', () => app.quit());