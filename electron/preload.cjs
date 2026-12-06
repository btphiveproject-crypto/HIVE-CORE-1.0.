const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("hiveDesktop", Object.freeze({
  getAppInfo: () => ipcRenderer.invoke("hive:get-app-info")
}));