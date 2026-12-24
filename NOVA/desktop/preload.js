'use strict'
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('novaTabs', {
  send: (action, key) => ipcRenderer.send('tabs:click', action, key),
  onState: fn => ipcRenderer.on('tabs:state', (_e, state) => fn(state))
})
