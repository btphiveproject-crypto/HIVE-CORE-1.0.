const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("node:path");
const { openDatabase, getDashboardSnapshot } = require("./database.cjs");

const isDevelopment = !app.isPackaged;
let database;
let databasePath;

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 720,
    show: false,
    backgroundColor: "#080D16",
    title: "THE HIVE CORE",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });

  mainWindow.once("ready-to-show", () => mainWindow.show());
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("file://")) event.preventDefault();
  });
  mainWindow.loadFile(path.join(__dirname, "../src/index.html"));

  if (isDevelopment && process.env.HIVE_DEVTOOLS === "1") {
    mainWindow.webContents.openDevTools({ mode: "detach" });
  }
}

ipcMain.handle("hive:get-app-info", () => ({
  name: "THE HIVE CORE",
  version: app.getVersion(),
  platform: process.platform,
  environment: app.isPackaged ? "production" : "development"
}));

ipcMain.handle("hive:get-dashboard-data", () => {
  if (!database) throw new Error("La base de données locale n'est pas initialisée.");
  return getDashboardSnapshot(database, databasePath);
});

app.whenReady().then(() => {
  databasePath = path.join(app.getPath("userData"), "data", "hive-core.sqlite");
  database = openDatabase(databasePath);
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}).catch((error) => {
  console.error("[HIVE CORE] Initialisation impossible :", error);
  app.quit();
});

app.on("before-quit", () => {
  if (database) {
    database.close();
    database = null;
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
