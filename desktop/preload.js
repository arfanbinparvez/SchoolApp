const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  onStatus: (cb) => ipcRenderer.on('status', (_e, msg) => cb(msg)),
  onError: (cb) => ipcRenderer.on('error', (_e, msg) => cb(msg)),
  onClosing: (cb) => ipcRenderer.on('closing', cb),
  onBackendExit: (cb) => ipcRenderer.on('backend-exit', (_e, code) => cb(code)),
  retry: () => ipcRenderer.send('retry-startup')
});
