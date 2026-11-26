const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('elsewisePet', {
  openMenu: (slots, selectedMinute) => ipcRenderer.send('pet:open-menu', slots, selectedMinute),
  focusInput: (active) => ipcRenderer.invoke('pet:input-focus', active),
  askOnline: (question, activityId) => ipcRenderer.invoke('pet:ask-online', question, activityId),
  startDrag: () => ipcRenderer.send('pet:drag-start'),
  drag: (dx, dy) => ipcRenderer.send('pet:drag', dx, dy),
  endDrag: () => ipcRenderer.send('pet:drag-end'),
  onResume: (callback) => {
    const handler = () => callback()
    ipcRenderer.on('pet:resume', handler)
    return () => ipcRenderer.removeListener('pet:resume', handler)
  },
  onPreviewTime: (callback) => {
    const handler = (_event, minute) => callback(minute)
    ipcRenderer.on('pet:preview-time', handler)
    return () => ipcRenderer.removeListener('pet:preview-time', handler)
  },
})
