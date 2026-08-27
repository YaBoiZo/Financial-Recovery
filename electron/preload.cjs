const { contextBridge, ipcRenderer } = require('electron')

// The renderer can ask the main process to make an outbound request on its
// behalf. This exists because the model providers are not all CORS-friendly:
// a browser fetch to some of them dies on preflight. The main process isn't
// subject to CORS, and it enforces its own host allowlist (see main.cjs), so
// this is a narrow relay to the AI providers rather than a general proxy.
contextBridge.exposeInMainWorld('fridayBridge', {
    request: (options) => ipcRenderer.invoke('friday:request', options),
})
