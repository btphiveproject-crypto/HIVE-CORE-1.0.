const pageContent = {
  dashboard: ["Vue d'ensemble", "Le centre de contrôle de votre écosystème professionnel."],
  organizations: ["Organisations", "Le schéma multi-organisation et les rôles sont en place. Les écrans de gestion seront reliés après l’authentification."],
  users: ["Utilisateurs & accès", "Les identités et appartenances sont structurées. La connexion et l’administration des comptes restent à activer."],
  applications: ["Applications", "Le catalogue modulaire THE HIVE sera activé progressivement."],
  security: ["Sécurité & audit", "Les journaux d'audit et les contrôles de sécurité seront ajoutés au socle CORE."],
  backup: ["Sauvegardes", "La sauvegarde locale et la restauration vérifiée seront développées dans un prochain lot."],
  ai: ["HIVE AI", "L'orchestrateur central et les agents spécialisés seront intégrés dans une phase dédiée."],
  settings: ["Paramètres", "Les paramètres système et préférences de l'environnement seront disponibles prochainement."]
};

let toastTimer;
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}
function navigate(page) {
  const content = pageContent[page];
  if (!content) return;
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.page === page));
  document.getElementById("breadcrumb-current").textContent = content[0];
  document.getElementById("page-title").textContent = content[0] + ".";
  document.getElementById("page-description").textContent = content[1];
  if (page !== "dashboard") showToast("Ce module sera activé dans un prochain lot HIVE CORE.");
}
function formatBytes(bytes) {
  if (!bytes) return "0 octet";
  const units = ["o", "Ko", "Mo", "Go"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return (bytes / (1024 ** index)).toFixed(index ? 1 : 0) + " " + units[index];
}
function applyDashboardData(data) {
  const metricCards = document.querySelectorAll(".metric-card");
  if (metricCards[0]) {
    metricCards[0].querySelector(".metric-value").textContent = String(data.organizations).padStart(2, "0");
    metricCards[0].querySelector(".metric-foot").textContent = "Organisation(s) active(s)";
  }
  if (metricCards[1]) {
    metricCards[1].querySelector(".metric-value").textContent = String(data.users).padStart(2, "0");
    metricCards[1].querySelector(".metric-foot").textContent = "Compte(s) actif(s) · connexion à venir";
  }
  if (metricCards[2]) {
    metricCards[2].querySelector(".metric-value").textContent = String(data.modules.installed).padStart(2, "0");
    metricCards[2].querySelector(".metric-foot").textContent =
      data.modules.planned + " module(s) au catalogue · " + data.modules.installed + " installé(s)";
  }
  if (metricCards[3]) {
    metricCards[3].querySelector(".metric-value").textContent = "Opérationnel";
    metricCards[3].querySelector(".metric-foot").textContent = "SQLite · schéma v" + data.database.schemaVersion;
  }
  const serviceRows = document.querySelectorAll(".service-row");
  if (serviceRows[1]) {
    serviceRows[1].querySelector(".service-copy small").textContent =
      data.database.engine + " · " + formatBytes(data.database.sizeBytes);
    const status = serviceRows[1].querySelector(".service-status");
    status.textContent = "Actif";
    status.className = "service-status operational";
  }
  const moduleCards = document.querySelectorAll(".module-card");
  moduleCards.forEach((card) => {
    const state = card.querySelector(".module-state");
    if (state) state.textContent = "Catalogue";
  });
  const live = document.querySelector(".live-label");
  if (live) live.innerHTML = "<i></i> DONNÉES LOCALES";
}
async function loadDashboard() {
  if (!window.hiveDesktop?.getDashboardData) return;
  try {
    const data = await window.hiveDesktop.getDashboardData();
    applyDashboardData(data);
  } catch (error) {
    console.error("[HIVE CORE] Dashboard :", error);
    showToast("Impossible de lire les données locales. Consultez les journaux techniques.");
  }
}
document.querySelectorAll("[data-page]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.page)));
document.querySelectorAll("[data-page-link]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.pageLink)));
document.querySelectorAll("[data-action]").forEach((button) => button.addEventListener("click", () => {
  if (button.dataset.action === "explore") navigate("applications");
  else showToast("La feuille de route est disponible dans docs/03-roadmap.md.");
}));
document.getElementById("current-date").textContent = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long", day: "2-digit", month: "long", year: "numeric"
}).format(new Date());
if (window.hiveDesktop?.getAppInfo) {
  window.hiveDesktop.getAppInfo().then((info) => {
    document.getElementById("app-version").textContent = "v" + info.version;
  }).catch(() => {});
}
loadDashboard();
