const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("hiveDesktop", Object.freeze({
  getAppInfo: () => ipcRenderer.invoke("hive:get-app-info"),
  getAuthState: () => ipcRenderer.invoke("hive:get-auth-state"),
  setupOwner: (payload) => ipcRenderer.invoke("hive:setup-owner", payload),
  login: (payload) => ipcRenderer.invoke("hive:login", payload),
  logout: () => ipcRenderer.invoke("hive:logout"),
  getDashboardData: () => ipcRenderer.invoke("hive:get-dashboard-data"),
  listOrganizations: () => ipcRenderer.invoke("hive:list-organizations"),
  createOrganization: (payload) => ipcRenderer.invoke("hive:create-organization", payload),
  listOrganizationMembers: (organizationId) => ipcRenderer.invoke("hive:list-organization-members", organizationId),
  inviteOrganizationMember: (payload) => ipcRenderer.invoke("hive:invite-organization-member", payload)
}));
