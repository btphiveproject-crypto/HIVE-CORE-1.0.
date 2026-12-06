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
  inviteOrganizationMember: (payload) => ipcRenderer.invoke("hive:invite-organization-member", payload),
  adminListOrganizations: () => ipcRenderer.invoke("hive:admin:list-organizations"),
  adminUpdateOrganization: (payload) => ipcRenderer.invoke("hive:admin:update-organization", payload),
  adminListRoles: (id) => ipcRenderer.invoke("hive:admin:list-roles", id),
  adminUpdateMember: (payload) => ipcRenderer.invoke("hive:admin:update-member", payload),
  adminUpdateUserStatus: (payload) => ipcRenderer.invoke("hive:admin:update-user-status", payload),
  adminListApplications: (id) => ipcRenderer.invoke("hive:admin:list-applications", id),
  adminSetApplication: (payload) => ipcRenderer.invoke("hive:admin:set-application", payload),
  adminListLicenses: (organizationId) => ipcRenderer.invoke("hive:admin:list-licenses", organizationId),
  adminInstallLicense: (payload) => ipcRenderer.invoke("hive:admin:install-license", payload),
  adminSetLicenseStatus: (payload) => ipcRenderer.invoke("hive:admin:set-license-status", payload)
}));
