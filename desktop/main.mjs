import { fileURLToPath } from 'node:url'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, net, powerMonitor, protocol, screen, Tray } from 'electron'

const desktopBuild = new URL('../dist-desktop/', import.meta.url)
const petPage = 'elsewise://pet/desktop/pet.html'
const petIcon = fileURLToPath(new URL('../public/characters/maimai.png', import.meta.url))
const width = 184
const height = 260
const margin = 24

let petWindow
let tray
let dragOrigin
let settingsFile

function getChatEndpoint() {
  try {
    const configured = app.isPackaged
      ? JSON.parse(readFileSync(join(app.getAppPath(), 'package.json'), 'utf8')).elsewiseChatEndpoint
      : process.env.ELSEWISE_CHAT_ENDPOINT || 'http://127.0.0.1:5173/api/chat'
    const url = new URL(configured)
    if (url.username || url.password || url.search || url.hash || !['/api/chat', '/api/desktop-chat'].includes(url.pathname)) return null
    if (url.protocol === 'https:') return url.href
    if (!app.isPackaged && url.protocol === 'http:' && url.hostname === '127.0.0.1') return url.href
  } catch {
    // An unconfigured build still supports its offline answers.
  }
  return null
}

async function askOnline(endpoint, question, activityId) {
  const signal = AbortSignal.timeout(11_000)
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'desktop', question, activityId }),
      signal,
    })
    if (response.status === 504) return { error: 'timeout' }
    const payload = await response.json().catch(() => null)
    if (response.status === 429) return { error: payload?.code === 'desktop_daily_limit' ? 'quota' : 'busy' }
    if (response.status === 503) return { error: payload?.code === 'desktop_quota_unavailable' ? 'service' : 'disabled' }
    if (!response.ok) return { error: 'service' }

    const answer = typeof payload?.answer === 'string' ? payload.answer.trim().slice(0, 240) : ''
    return answer ? { answer } : { error: signal.aborted ? 'timeout' : 'service' }
  } catch {
    return { error: signal.aborted ? 'timeout' : 'network' }
  }
}

function readSettings() {
  try {
    const saved = JSON.parse(readFileSync(settingsFile, 'utf8'))
    return {
      position: Number.isSafeInteger(saved.x) && Number.isSafeInteger(saved.y) ? { x: saved.x, y: saved.y } : null,
      alwaysOnTop: saved.alwaysOnTop !== false,
    }
  } catch {
    return { position: null, alwaysOnTop: true }
  }
}

function saveSettings() {
  const { x, y } = petWindow.getBounds()
  try {
    const temporary = `${settingsFile}.tmp`
    writeFileSync(temporary, JSON.stringify({ x, y, alwaysOnTop: petWindow.isAlwaysOnTop() }))
    renameSync(temporary, settingsFile)
  } catch (error) {
    console.warn('Could not save Elsewise desktop preferences', error)
  }
}

function fitPosition({ x, y }, area) {
  return {
    x: Math.max(area.x, Math.min(x, area.x + area.width - width)),
    y: Math.max(area.y, Math.min(y, area.y + area.height - height)),
  }
}

function restorePosition({ x, y }) {
  return fitPosition({ x, y }, screen.getDisplayMatching({ x, y, width, height }).workArea)
}

function repositionIfNeeded() {
  const { x, y } = petWindow.getBounds()
  const fitted = restorePosition({ x, y })
  if (fitted.x === x && fitted.y === y) return
  petWindow.setPosition(fitted.x, fitted.y)
  saveSettings()
}

function pinItem() {
  return {
    label: '始终置顶',
    type: 'checkbox',
    checked: petWindow.isAlwaysOnTop(),
    click: ({ checked }) => {
      petWindow.setAlwaysOnTop(checked)
      saveSettings()
      updateTrayMenu()
    },
  }
}

function updateTrayMenu() {
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '显示麦麦', enabled: !petWindow.isVisible(), click: () => petWindow.showInactive() },
    { label: '隐藏麦麦', enabled: petWindow.isVisible(), click: () => petWindow.hide() },
    pinItem(),
    { type: 'separator' },
    { label: '退出 Elsewise', click: () => app.quit() },
  ]))
}

async function start() {
  settingsFile = join(app.getPath('userData'), 'pet-settings.json')
  protocol.handle('elsewise', ({ url, method }) => {
    const { host, pathname } = new URL(url)
    const isBuildFile = pathname === '/desktop/pet.html' || /^\/assets\/[\w.-]+\.(?:css|js|png)$/.test(pathname)
    if (method !== 'GET' || host !== 'pet' || !isBuildFile) {
      return new Response(null, { status: 404 })
    }

    return net.fetch(new URL(pathname.slice(1), desktopBuild).href)
  })

  const area = screen.getPrimaryDisplay().workArea
  const settings = readSettings()
  const position = settings.position
    ? restorePosition(settings.position)
    : fitPosition({ x: area.x + area.width - width - margin, y: area.y + area.height - height - margin }, area)
  petWindow = new BrowserWindow({
    title: '麦麦 · Elsewise',
    ...position,
    width,
    height,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    fullscreenable: false,
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: settings.alwaysOnTop,
    webPreferences: {
      preload: fileURLToPath(new URL('./preload.cjs', import.meta.url)),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  petWindow.webContents.on('will-navigate', (event) => event.preventDefault())
  petWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  const fromPet = (event) => event.sender === petWindow.webContents
    && event.senderFrame === petWindow.webContents.mainFrame

  const chatEndpoint = getChatEndpoint()
  let chatPending = false
  ipcMain.handle('pet:ask-online', async (event, question, activityId) => {
    if (!fromPet(event) || !petWindow.isVisible() || typeof question !== 'string' || !question.trim() || question.length > 1000 ||
      typeof activityId !== 'string' || !/^[a-z0-9-]{1,60}$/.test(activityId)) return { error: 'service' }
    if (!chatEndpoint) return { error: 'disabled' }
    if (chatPending) return { error: 'busy' }
    chatPending = true
    try {
      return await askOnline(chatEndpoint, question.trim(), activityId)
    } finally {
      chatPending = false
    }
  })

  ipcMain.handle('pet:input-focus', (event, active) => {
    if (!fromPet(event) || typeof active !== 'boolean' || (active && !petWindow.isVisible())) return
    petWindow.setFocusable(active)
    if (active) {
      petWindow.show()
      petWindow.focus()
    } else if (petWindow.isFocused()) {
      petWindow.blur()
    }
  })

  ipcMain.on('pet:open-menu', (event, slots, selectedMinute) => {
    if (!fromPet(event) || !petWindow.isVisible()) return
    const items = [
      pinItem(),
      { label: '隐藏', click: () => petWindow.hide() },
    ]

    if (!app.isPackaged && Array.isArray(slots) && slots.length > 0 && slots.length <= 48 && slots.every((slot) => (
      slot && Number.isInteger(slot.minute) && slot.minute >= 0 && slot.minute < 1440 &&
      typeof slot.label === 'string' && slot.label.length <= 80
    ))) {
      const select = (minute) => petWindow.webContents.send('pet:preview-time', minute)
      items.push({
        label: '时间预览',
        submenu: [
          { label: '恢复真实时间', click: () => select(null) },
          { type: 'separator' },
          ...slots.map(({ label, minute }) => ({
            label,
            type: 'checkbox',
            checked: minute === selectedMinute,
            click: () => select(minute),
          })),
        ],
      })
    }
    Menu.buildFromTemplate(items).popup({ window: petWindow })
  })
  ipcMain.on('pet:drag-start', (event) => {
    if (fromPet(event)) dragOrigin = petWindow.getBounds()
  })
  ipcMain.on('pet:drag', (event, dx, dy) => {
    if (!fromPet(event) || !dragOrigin || !Number.isSafeInteger(dx) || !Number.isSafeInteger(dy)) return

    const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
    const { x, y } = fitPosition({ x: dragOrigin.x + dx, y: dragOrigin.y + dy }, area)
    petWindow.setPosition(x, y)
  })
  ipcMain.on('pet:drag-end', (event) => {
    if (!fromPet(event) || !dragOrigin) return
    dragOrigin = null
    saveSettings()
  })

  const icon = nativeImage.createFromPath(petIcon).resize({ width: 20 })
  tray = new Tray(icon)
  tray.setToolTip('Elsewise · 麦麦')
  tray.on('click', () => {
    if (petWindow.isVisible()) petWindow.hide()
    else petWindow.showInactive()
  })
  petWindow.on('show', updateTrayMenu)
  petWindow.on('hide', updateTrayMenu)
  updateTrayMenu()

  screen.on('display-removed', repositionIfNeeded)
  screen.on('display-metrics-changed', repositionIfNeeded)
  powerMonitor.on('resume', () => petWindow.webContents.send('pet:resume'))

  const url = new URL(petPage)
  const simulation = process.argv.find((argument) => argument.startsWith('--pet-time='))?.slice('--pet-time='.length)
  if (!app.isPackaged && simulation && /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(simulation)) {
    const [hours, minutes, seconds = 0] = simulation.split(':').map(Number)
    url.searchParams.set('startTime', String(new Date().setHours(hours, minutes, seconds, 0)))
  }
  await petWindow.loadURL(url.href)
  petWindow.showInactive()
}

if (app.isPackaged) {
  if (process.platform === 'win32') app.setAppUserModelId('com.elsewise.desktop')
} else {
  app.setName('Elsewise 桌宠')
}
protocol.registerSchemesAsPrivileged([
  { scheme: 'elsewise', privileges: { standard: true, secure: true } },
])

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => petWindow?.showInactive())
  app.on('activate', () => petWindow?.showInactive())
  app.whenReady().then(start).catch((error) => {
    dialog.showErrorBox('Elsewise 启动失败', String(error))
    app.quit()
  })
}
