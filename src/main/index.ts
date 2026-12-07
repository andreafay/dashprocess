import { app, BrowserWindow, ipcMain, nativeTheme, shell } from 'electron'
import { join } from 'node:path'
import { registerIpc } from './ipc'
import { closeDb, getDb } from './db'
import { getLanguage, getTheme, resolveStartup } from './repo'
import type { Startup } from '@shared/types'
import iconPng from '../../resources/icon.png?asset'
import iconIco from '../../resources/icon.ico?asset'

// Must match --bg in src/renderer/src/index.css.
const BG = { light: '#f6f7f9', dark: '#1d2129' }

/** Size of the startup window: the sign-in panel plus a margin for its shadow. */
const STARTUP_SIZE = { width: 420, height: 520 }

/** Decided once at launch; the renderer reads it synchronously. */
let startup: Startup = { skip: true, remember: null }

function overlayColors(): { color: string; symbolColor: string } {
  return nativeTheme.shouldUseDarkColors
    ? { color: BG.dark, symbolColor: '#c3cad6' }
    : { color: BG.light, symbolColor: '#334155' }
}

const shared = {
  title: 'Dashprocess',
  show: false,
  autoHideMenuBar: true,
  // Windows picks the sharp hand-tuned size it needs from the .ico; scaling the PNG looks rough.
  icon: process.platform === 'win32' ? iconIco : iconPng,
  webPreferences: {
    preload: join(__dirname, '../preload/index.js'),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: false
  }
}

/** Loads the renderer; the startup window gets the #startup page. */
function load(win: BrowserWindow, page?: 'startup'): void {
  // Open external links in the user's browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'] + (page ? `#${page}` : ''))
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'), page ? { hash: page } : undefined)
  }
}

/** The dashboard window. */
function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    ...shared,
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: nativeTheme.shouldUseDarkColors ? BG.dark : BG.light,
    titleBarStyle: 'hidden',
    titleBarOverlay: { ...overlayColors(), height: 40 }
  })
  const onThemeUpdated = (): void => {
    win.setTitleBarOverlay(overlayColors())
    win.setBackgroundColor(nativeTheme.shouldUseDarkColors ? BG.dark : BG.light)
  }
  nativeTheme.on('updated', onThemeUpdated)
  win.on('closed', () => nativeTheme.off('updated', onThemeUpdated))
  win.once('ready-to-show', () => win.show())
  load(win)
  return win
}

/**
 * The startup window: just the sign-in panel, with no frame and a see-through background so only
 * the rounded panel shows. It can be dragged by the panel and closed with its ✕ button.
 */
function createStartupWindow(): BrowserWindow {
  const win = new BrowserWindow({
    ...shared,
    ...STARTUP_SIZE,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    center: true
  })
  win.once('ready-to-show', () => win.show())
  load(win, 'startup')
  return win
}

/** Opens `next` and closes `current` once `next` is on screen, so the app never has no window. */
function swap(current: BrowserWindow | null, next: BrowserWindow): void {
  next.once('show', () => {
    if (current && !current.isDestroyed()) current.close()
  })
}

// Chromium's own UI (the date picker's calendar, for example) follows this switch. It must be set
// before the app is ready, so a language change applies to those parts after a restart.
app.commandLine.appendSwitch('lang', getLanguage() === 'it' ? 'it' : 'en-GB')

app.whenReady().then(() => {
  // Groups the app's windows under its own taskbar entry (and icon) on Windows.
  if (process.platform === 'win32') app.setAppUserModelId('com.hpdashboard.app')
  getDb()
  // Applying the saved theme here makes the renderer's prefers-color-scheme follow it.
  nativeTheme.themeSource = getTheme()
  registerIpc()
  startup = resolveStartup()
  ipcMain.on('auth:getStartupSync', (e) => {
    e.returnValue = startup
  })
  // Signed in or continuing as a guest: the startup window gives way to the dashboard.
  ipcMain.on('ui:finishStartup', (e) => {
    swap(BrowserWindow.fromWebContents(e.sender), createMainWindow())
  })
  // Signed out: back to the startup window.
  ipcMain.on('ui:showStartup', (e) => {
    swap(BrowserWindow.fromWebContents(e.sender), createStartupWindow())
  })

  if (startup.skip) createMainWindow()
  else createStartupWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('will-quit', () => closeDb())
