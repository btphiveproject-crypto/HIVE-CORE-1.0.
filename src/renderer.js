const pageContent = {
  dashboard: ["Vue d'ensemble", "Le centre de contrôle de votre écosystème professionnel."],
  organizations: ["Organisations", "Le schéma multi-organisation et les rôles sont en place. Les écrans de gestion seront reliés dans le prochain lot."],
  users: ["Utilisateurs & accès", "Les identités et appartenances sont structurées. L'administration des comptes sera activée progressivement."],
  applications: ["Applications", "Le catalogue modulaire THE HIVE sera activé progressivement."],
  security: ["Sécurité & audit", "Les journaux d'audit et les contrôles de sécurité seront ajoutés au socle CORE."],
  backup: ["Sauvegardes", "La sauvegarde locale et la restauration vérifiée seront développées dans un prochain lot."],
  ai: ["HIVE AI", "L'orchestrateur central et les agents spécialisés seront intégrés dans une phase dédiée."],
  settings: ["Paramètres", "Les paramètres système et préférences de l'environnement seront disponibles prochainement."]
};
let toastTimer;
let authenticated = false;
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
  if (page !== "dashboard") showToast("Ce module sera activé progressivement dans HIVE CORE.");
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
    metricCards[1].querySelector(".metric-foot").textContent = "Compte(s) actif(s)";
  }
  if (metricCards[2]) {
    metricCards[2].querySelector(".metric-value").textContent = String(data.modules.installed).padStart(2, "0");
    metricCards[2].querySelector(".metric-foot").textContent = data.modules.planned + " module(s) au catalogue · " + data.modules.installed + " installé(s)";
  }
  if (metricCards[3]) {
    metricCards[3].querySelector(".metric-value").textContent = "Opérationnel";
    metricCards[3].querySelector(".metric-foot").textContent = "SQLite · schéma v" + data.database.schemaVersion;
  }
  const serviceRows = document.querySelectorAll(".service-row");
  if (serviceRows[1]) {
    serviceRows[1].querySelector(".service-copy small").textContent = data.database.engine + " · " + formatBytes(data.database.sizeBytes);
    const status = serviceRows[1].querySelector(".service-status");
    status.textContent = "Actif";
    status.className = "service-status operational";
  }
  document.querySelectorAll(".module-card .module-state").forEach((state) => { state.textContent = "Catalogue"; });
  const live = document.querySelector(".live-label");
  if (live) live.innerHTML = "<i></i> DONNÉES LOCALES";
}
async function loadDashboard() {
  if (!authenticated || !window.hiveDesktop?.getDashboardData) return;
  try { applyDashboardData(await window.hiveDesktop.getDashboardData()); }
  catch (error) {
    console.error("[HIVE CORE] Dashboard :", error);
    try {
      const state = await window.hiveDesktop.getAuthState();
      if (!state.authenticated) { showAuth(state.setupRequired); return; }
    } catch {}
    showToast("Impossible de lire les données locales.");
  }
}
function showAuth(setupRequired) {
  authenticated = false;
  document.getElementById("auth-screen").style.display = "grid";
  const nameLabel = document.getElementById("auth-name-label");
  const nameInput = document.getElementById("auth-name");
  nameLabel.style.display = setupRequired ? "grid" : "none";
  nameInput.required = setupRequired;
  nameInput.disabled = !setupRequired;
  document.getElementById("auth-title").textContent = setupRequired ? "Initialiser votre plateforme" : "Connexion à HIVE CORE";
  document.getElementById("auth-intro").textContent = setupRequired
    ? "Créez le compte propriétaire. Cette configuration ne peut être effectuée qu'une seule fois."
    : "Connectez-vous avec votre compte HIVE CORE local.";
  document.getElementById("auth-password").setAttribute("autocomplete", setupRequired ? "new-password" : "current-password");
  document.getElementById("password-hint").textContent = setupRequired ? "12 caractères minimum." : "";
  document.getElementById("auth-submit").innerHTML = setupRequired ? "Créer le compte propriétaire <span>→</span>" : "Se connecter <span>→</span>";
  document.getElementById("auth-error").textContent = "";
}
function enterApp(user) {
  authenticated = true;
  document.getElementById("auth-screen").style.display = "none";
  document.getElementById("profile-name").textContent = user.displayName;
  document.getElementById("profile-email").textContent = user.email;
  document.getElementById("top-avatar").textContent = user.displayName.trim().split(/\s+/).slice(0,2).map((part) => part[0]).join("").toUpperCase();
  loadDashboard();
}
async function initializeAuth() {
  try {
    const state = await window.hiveDesktop.getAuthState();
    if (state.authenticated) enterApp(state.user);
    else showAuth(state.setupRequired);
  } catch (error) {
    showAuth(true);
    document.getElementById("auth-error").textContent = "Initialisation de la sécurité impossible. Redémarrez l'application.";
  }
}
document.getElementById("auth-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = document.getElementById("auth-submit");
  const errorBox = document.getElementById("auth-error");
  const setup = document.getElementById("auth-name-label").style.display !== "none";
  submit.disabled = true;
  errorBox.textContent = "";
  const payload = {
    email: document.getElementById("auth-email").value,
    password: document.getElementById("auth-password").value
  };
  if (setup) payload.displayName = document.getElementById("auth-name").value;
  try {
    const result = setup ? await window.hiveDesktop.setupOwner(payload) : await window.hiveDesktop.login(payload);
    if (!result.ok) {
      errorBox.textContent = result.code === "WEAK_PASSWORD"
        ? "Choisissez un mot de passe d'au moins 12 caractères."
        : result.code === "LOGIN_THROTTLED"
          ? "Trop de tentatives. Réessayez dans 15 minutes."
          : result.code === "SETUP_ALREADY_COMPLETED"
            ? "La configuration initiale est déjà terminée. Connectez-vous."
            : "Impossible de valider ces informations. Vérifiez vos identifiants et réessayez.";
      if (result.code === "SETUP_ALREADY_COMPLETED") showAuth(false);
      return;
    }
    enterApp(result.user);
  } catch (error) {
    console.error("[HIVE CORE] Authentification :", error);
    errorBox.textContent = "Service d'authentification indisponible. Redémarrez l'application.";
  } finally { submit.disabled = false; }
});
document.getElementById("logout-button").addEventListener("click", async () => {
  try { await window.hiveDesktop.logout(); } finally { showAuth(false); }
});
document.querySelectorAll("[data-page]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.page)));
document.querySelectorAll("[data-page-link]").forEach((button) => button.addEventListener("click", () => navigate(button.dataset.pageLink)));
document.querySelectorAll("[data-action]").forEach((button) => button.addEventListener("click", () => {
  if (button.dataset.action === "explore") navigate("applications");
  else showToast("La feuille de route est disponible dans la documentation du projet.");
}));
document.getElementById("current-date").textContent = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long", day: "2-digit", month: "long", year: "numeric"
}).format(new Date());
window.hiveDesktop?.getAppInfo?.().then((info) => {
  document.getElementById("app-version").textContent = "v" + info.version;
}).catch(() => {});
initializeAuth();
