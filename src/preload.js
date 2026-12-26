const { contextBridge, ipcRenderer } = require('electron');
const invoke = async (channel, ...args) => {
  const r = await ipcRenderer.invoke(channel, ...args);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
contextBridge.exposeInMainWorld('api', {
  call: (name, ...args) => invoke('call', name, ...args),
  app: (name, ...args) => invoke('app', name, ...args),
  onTracking: fn => ipcRenderer.on('tracking-changed', () => fn()),
});
