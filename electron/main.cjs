const { app, BrowserWindow, Menu, shell, ipcMain } = require('electron')
const path = require('path')
const isMac = process.platform === 'darwin'

function createWindow() {
    const win = new BrowserWindow({
        width: 1440,
        height: 900,
        minWidth: 960,
        minHeight: 640,
        title: 'Financial Recovery',
        ...(isMac ? {
            titleBarStyle: 'hiddenInset',
            trafficLightPosition: { x: 20, y: 20 },
        } : {
            titleBarStyle: 'default',
        }),
        backgroundColor: '#0f1117',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.cjs'),
        },
        show: true,
    })

    if (app.isPackaged) {
        win.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'))
    } else {
        win.loadURL('http://localhost:5173')
        win.webContents.openDevTools({ mode: 'detach' })
    }

    win.webContents.on('console-message', (event, level, message, line, sourceId) => {
        if (level >= 2) console.error('[RENDERER]', message, 'at', sourceId, ':', line);
    })
    win.webContents.on('render-process-gone', (event, details) => {
        console.error('[CRASH]', details);
    })

    win.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url)
        return { action: 'deny' }
    })
}

function buildMenu() {
    const template = [
        ...(isMac ? [{
            label: 'Financial Recovery',
            submenu: [
                { role: 'about' },
                { type: 'separator' },
                { role: 'hide' },
                { role: 'hideOthers' },
                { type: 'separator' },
                { role: 'quit' },
            ],
        }] : []),
        {
            label: 'Edit',
            submenu: [
                { role: 'undo' }, { role: 'redo' },
                { type: 'separator' },
                { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' },
            ],
        },
        {
            label: 'View',
            submenu: [
                { role: 'reload' }, { role: 'forceReload' },
                { type: 'separator' },
                { role: 'togglefullscreen' },
            ],
        },
        {
            label: 'Window',
            submenu: [
                { role: 'minimize' },
                { role: 'zoom' },
                ...(isMac ? [{ type: 'separator' }, { role: 'front' }] : [{ role: 'close' }]),
            ],
        },
    ]
    Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

// ── AI provider relay ────────────────────────────────────────────────────────
// Only these hosts are reachable through the relay. Without the allowlist this
// would be an open proxy that any code running in the renderer could aim
// anywhere, which is not a trade worth making to dodge a CORS preflight.
const ALLOWED_HOSTS = new Set([
    'generativelanguage.googleapis.com',  // Google Gemini
    'api.groq.com',                       // Groq
    'openrouter.ai',                      // OpenRouter
    'localhost',                          // Ollama
    '127.0.0.1',
])

ipcMain.handle('friday:request', async (_event, options = {}) => {
    let url
    try {
        url = new URL(options.url)
    } catch {
        return { error: 'Invalid URL' }
    }
    if (!ALLOWED_HOSTS.has(url.hostname)) {
        return { error: `Host not allowed: ${url.hostname}` }
    }
    if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
        return { error: 'Only HTTPS is allowed for remote providers' }
    }

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), options.timeoutMs || 120000)
    try {
        const res = await fetch(url, {
            method: options.method || 'GET',
            headers: options.headers || {},
            body: options.body,
            signal: controller.signal,
        })
        return { status: res.status, body: await res.text() }
    } catch (err) {
        return { error: err.name === 'AbortError' ? 'Request timed out' : String(err.message || err) }
    } finally {
        clearTimeout(timer)
    }
})

app.whenReady().then(() => {
    buildMenu()
    createWindow()
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
})

app.on('window-all-closed', () => {
    if (!isMac) app.quit()
})
