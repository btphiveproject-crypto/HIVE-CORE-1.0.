const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("node:path");
const { openDatabase, getDashboardSnapshot, hasPermission, createOrganization, createUserIdentity, listOrganizationsForUser, listOrganizationMembers } = require("./database.cjs");
const auth = require("./auth.cjs");

const isDevelopment = !app.isPackaged;
let database;
let databasePath;
const sessionTokens = new Map();

function assertTrustedFrame(event) {
  const frameUrl = event.senderFrame?.url || "";
  if (!frameUrl.startsWith("file://") || event.senderFrame !== event.sender.mainFrame) {
    throw new Error("Origine IPC non autorisée.");
  }
}

function requireSession(event) {
  assertTrustedFrame(event);
  const token = sessionTokens.get(event.sender.id);
  const user = auth.resolveSession(database, token);
  if (!user) {
    sessionTokens.delete(event.sender.id);
    const error = new Error("Session expirée. Veuillez vous reconnecter.");
    error.code = "SESSION_REQUIRED";
    throw error;
  }
  return user;
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1440, height: 920, minWidth: 1100, minHeight: 720,
    show: false, backgroundColor: "#080D16", title: "THE HIVE CORE",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true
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
  mainWindow.webContents.on("destroyed", () => sessionTokens.delete(mainWindow.webContents.id));
  mainWindow.loadFile(path.join(__dirname, "../src/index.html"));
  if (isDevelopment && process.env.HIVE_DEVTOOLS === "1") mainWindow.webContents.openDevTools({ mode: "detach" });
}

ipcMain.handle("hive:get-app-info", (event) => {
  assertTrustedFrame(event);
  return { name: "THE HIVE CORE", version: app.getVersion(), platform: process.platform, environment: app.isPackaged ? "production" : "development" };
});

ipcMain.handle("hive:get-auth-state", (event) => {
  assertTrustedFrame(event);
  const user = auth.resolveSession(database, sessionTokens.get(event.sender.id));
  if (!user) sessionTokens.delete(event.sender.id);
  return { setupRequired: auth.setupRequired(database), authenticated: Boolean(user), user };
});

ipcMain.handle("hive:setup-owner", (event, payload) => {
  assertTrustedFrame(event);
  try {
    const user = auth.createInitialOwner(database, payload || {});
    const session = auth.login(database, { email: payload.email, password: payload.password });
    sessionTokens.set(event.sender.id, session.token);
    return { ok: true, user, expiresAt: session.expiresAt };
  } catch (error) {
    return { ok: false, code: error.code || "SETUP_FAILED", message: error.message };
  }
});

ipcMain.handle("hive:login", (event, payload) => {
  assertTrustedFrame(event);
  try {
    const session = auth.login(database, payload || {});
    sessionTokens.set(event.sender.id, session.token);
    return { ok: true, user: session.user, expiresAt: session.expiresAt };
  } catch (error) {
    return { ok: false, code: error.code || "LOGIN_FAILED", message: error.message };
  }
});

ipcMain.handle("hive:logout", (event) => {
  assertTrustedFrame(event);
  auth.revokeSession(database, sessionTokens.get(event.sender.id));
  sessionTokens.delete(event.sender.id);
  return { success: true };
});

ipcMain.handle("hive:get-dashboard-data", (event) => {
  requireSession(event);
  return getDashboardSnapshot(database, databasePath);
});

ipcMain.handle("hive:list-organizations", (event) => {
  const user = requireSession(event);
  return listOrganizationsForUser(database, user.id);
});

ipcMain.handle("hive:create-organization", (event, payload) => {
  const user = requireSession(event);
  try {
    return { ok: true, organization: createOrganization(database, { actorId: user.id, name: payload?.name, slug: payload?.slug }) };
  } catch (error) {
    return { ok: false, code: error.code || "ORGANIZATION_CREATE_FAILED", message: error.message };
  }
});

ipcMain.handle("hive:list-organization-members", (event, organizationId) => {
  const user = requireSession(event);
  return listOrganizationMembers(database, user.id, organizationId);
});

ipcMain.handle("hive:invite-organization-member", (event, payload) => {
  const user = requireSession(event);
  try {
    const member = createUserIdentity(database, {
      actorId: user.id, organizationId: payload?.organizationId,
      email: payload?.email, displayName: payload?.displayName
    });
    return { ok: true, member };
  } catch (error) {
    return { ok: false, code: error.code || "MEMBER_INVITE_FAILED", message: error.message };
  }
});

app.whenReady().then(() => {
  databasePath = path.join(app.getPath("userData"), "data", "hive-core.sqlite");
  database = openDatabase(databasePath);
  auth.ensureAuthSchema(database);
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}).catch((error) => {
  console.error("[HIVE CORE] Initialisation impossible :", error);
  app.quit();
});

app.on("before-quit", () => {
  sessionTokens.clear();
  if (database) { database.close(); database = null; }
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
