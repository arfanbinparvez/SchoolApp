const { app, BrowserWindow } = require('electron');
const { spawn } = require('child_process');

let child = null;

function startDummy() {
  child = spawn('ping', ['-n', '100000', '127.0.0.1'], { windowsHide: true });
  console.log('dummy started, pid', child.pid);
  child.on('exit', (code) => console.log('dummy exited, code', code));
}

function stopDummy() {
  if (child && !child.killed) {
    child.kill();
    console.log('dummy stop requested');
  }
}

app.whenReady().then(() => {
  const win = new BrowserWindow({ width: 600, height: 400 });
  win.loadFile('index.html');
  startDummy();
});

app.on('before-quit', stopDummy);
app.on('window-all-closed', () => app.quit());