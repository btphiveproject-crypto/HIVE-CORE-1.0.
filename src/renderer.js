const pageContent = {
  dashboard:["Vue d'ensemble","Le centre de contrôle de votre écosystème professionnel."],
  organizations:["Organisations","Créez et administrez les entreprises de votre écosystème."],
  users:["Utilisateurs & accès","Invitations, rôles, appartenances et statut des comptes."],
  applications:["Applications","Attribuez les applications THE HIVE à chaque organisation."],
  licenses:["Licences commerciales","Importez et consultez les licences signées par organisation."],
  security:["Sécurité & audit","Historique des opérations et contrôle des accès."],
  backup:["Sauvegardes","Gestion des sauvegardes locales."],
  ai:["HIVE AI","Orchestrateur central et agents spécialisés."],
  settings:["Paramètres","Configuration de votre environnement local."]
};
let toastTimer,authenticated=false,currentUser=null,organizations=[],selectedOrganization=null,roles=[],members=[],applications=[],licenses=[];
const $=(s,r=document)=>r.querySelector(s);
const esc=(v)=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function showToast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),3000);}
function formatBytes(bytes){if(!bytes)return"0 octet";const u=["o","Ko","Mo","Go"],i=Math.min(Math.floor(Math.log(bytes)/Math.log(1024)),3);return(bytes/1024**i).toFixed(i?1:0)+" "+u[i];}
function applyDashboardData(data){
 const cards=document.querySelectorAll(".metric-card");
 if(cards[0]){cards[0].querySelector(".metric-value").textContent=String(data.organizations).padStart(2,"0");cards[0].querySelector(".metric-foot").textContent="Organisation(s) active(s)";}
 if(cards[1]){cards[1].querySelector(".metric-value").textContent=String(data.users).padStart(2,"0");cards[1].querySelector(".metric-foot").textContent="Compte(s) actif(s)";}
 if(cards[2]){cards[2].querySelector(".metric-value").textContent=String(data.modules.installed).padStart(2,"0");cards[2].querySelector(".metric-foot").textContent=data.modules.planned+" module(s) au catalogue · "+data.modules.installed+" installé(s)";}
 if(cards[3]){cards[3].querySelector(".metric-value").textContent="Opérationnel";cards[3].querySelector(".metric-foot").textContent="SQLite · schéma v"+data.database.schemaVersion;}
 const rows=document.querySelectorAll(".service-row");if(rows[1]){rows[1].querySelector(".service-copy small").textContent=data.database.engine+" · "+formatBytes(data.database.sizeBytes);rows[1].querySelector(".service-status").textContent="Actif";rows[1].querySelector(".service-status").className="service-status operational";}
 document.querySelectorAll(".module-card .module-state").forEach(x=>x.textContent="Catalogue");
}
async function loadDashboard(){if(!authenticated)return;try{applyDashboardData(await window.hiveDesktop.getDashboardData());}catch(e){showToast("Impossible de lire les données locales.");}}
function showAuth(setup){
 authenticated=false;$("#auth-screen").style.display="grid";const label=$("#auth-name-label"),input=$("#auth-name");
 label.style.display=setup?"grid":"none";input.required=setup;input.disabled=!setup;
 $("#auth-title").textContent=setup?"Initialiser votre plateforme":"Connexion à HIVE CORE";
 $("#auth-intro").textContent=setup?"Créez le compte propriétaire. Cette configuration ne peut être effectuée qu'une seule fois.":"Connectez-vous avec votre compte HIVE CORE local.";
 $("#auth-password").setAttribute("autocomplete",setup?"new-password":"current-password");
 $("#password-hint").textContent=setup?"12 caractères minimum.":"";$("#auth-submit").textContent=setup?"Créer le compte propriétaire →":"Se connecter →";$("#auth-error").textContent="";
}
function enterApp(user){authenticated=true;currentUser=user;$("#auth-screen").style.display="none";$("#profile-name").textContent=user.displayName;$("#profile-email").textContent=user.email;$("#top-avatar").textContent=user.displayName.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();loadDashboard();}
async function initializeAuth(){try{const s=await window.hiveDesktop.getAuthState();if(s.authenticated)enterApp(s.user);else showAuth(s.setupRequired);}catch(e){showAuth(true);$("#auth-error").textContent="Initialisation de la sécurité impossible. Redémarrez l'application.";}}
$("#auth-form").addEventListener("submit",async e=>{e.preventDefault();const btn=$("#auth-submit"),err=$("#auth-error"),setup=$("#auth-name-label").style.display!=="none";btn.disabled=true;err.textContent="";const p={email:$("#auth-email").value,password:$("#auth-password").value};if(setup)p.displayName=$("#auth-name").value;try{const r=setup?await window.hiveDesktop.setupOwner(p):await window.hiveDesktop.login(p);if(!r.ok){err.textContent=r.code==="WEAK_PASSWORD"?"Choisissez un mot de passe d'au moins 12 caractères.":r.code==="LOGIN_THROTTLED"?"Trop de tentatives. Réessayez dans 15 minutes.":r.code==="SETUP_ALREADY_COMPLETED"?"Configuration déjà terminée. Connectez-vous.":"Identifiants incorrects ou compte indisponible.";if(r.code==="SETUP_ALREADY_COMPLETED")showAuth(false);return;}enterApp(r.user);}catch(e){err.textContent="Service d'authentification indisponible.";}finally{btn.disabled=false;}});
$("#logout-button").addEventListener("click",async()=>{try{await window.hiveDesktop.logout();}finally{currentUser=null;showAuth(false);}});
function setPageChrome(page){const c=pageContent[page];$("#breadcrumb-current").textContent=c[0];$("#page-title").textContent=c[0]+".";$("#page-description").textContent=c[1];document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));}
function orgOptions(){return organizations.map(o=>'<option value="'+esc(o.id)+'" '+(selectedOrganization?.id===o.id?"selected":"")+'>'+esc(o.name)+'</option>').join("");}
function renderOrgCards(){return organizations.map(o=>'<button class="org-card '+(selectedOrganization?.id===o.id?"selected":"")+'" data-select-org="'+esc(o.id)+'"><span class="org-card-name">'+esc(o.name)+'</span><span class="org-meta">'+esc(o.slug)+' · '+esc(o.status)+' · '+(o.memberCount??"—")+' membre(s)</span></button>').join("")||'<p class="empty-state">Aucune organisation. Créez votre première entreprise.</p>';}
function renderMembers(){return members.map(m=>'<div class="admin-table-row"><div class="member-identity"><strong>'+esc(m.displayName)+'</strong><small>'+esc(m.email)+' · '+esc(m.userStatus)+'</small></div><label class="inline-field"><span>Rôle</span><select data-member-role="'+esc(m.id)+'">'+roles.map(r=>'<option value="'+esc(r.code)+'" '+(r.code===m.roleCode?"selected":"")+'>'+esc(r.name)+'</option>').join("")+'</select></label><label class="inline-field"><span>Accès</span><select data-member-status="'+esc(m.id)+'"><option value="invited" '+(m.membershipStatus==="invited"?"selected":"")+'>Invité</option><option value="active" '+(m.membershipStatus==="active"?"selected":"")+'>Actif</option><option value="suspended" '+(m.membershipStatus==="suspended"?"selected":"")+'>Suspendu</option></select></label><button class="mini-button danger" data-global-suspend="'+esc(m.id)+'" data-user-status="'+(m.userStatus==="suspended"?"active":"suspended")+'">'+(m.userStatus==="suspended"?"Réactiver compte":"Suspendre compte")+'</button></div>').join("")||'<p class="empty-state">Aucun membre dans cette organisation.</p>';}
function renderApps(){return applications.map(a=>'<label class="app-assignment"><span><strong>'+esc(a.name)+'</strong><small>'+esc(a.description)+' · '+esc(a.status)+'</small></span><input type="checkbox" data-app-code="'+esc(a.code)+'" '+(a.assigned?"checked":"")+'></label>').join("")||'<p class="empty-state">Aucune application au catalogue.</p>';}
function renderAdmin(page){
 const host=$("#admin-workspace");host.hidden=page==="dashboard"||!["organizations","users","applications"].includes(page);if(host.hidden)return;
 const detail=selectedOrganization?'<div class="admin-panel org-detail"><div class="panel-heading"><div><div class="eyebrow">FICHE ORGANISATION</div><h3>'+esc(selectedOrganization.name)+'</h3></div><span class="status-pill">'+esc(selectedOrganization.status)+'</span></div><form id="org-edit-form" class="admin-form compact"><label>Nom de l’entreprise<input name="name" maxlength="160" required value="'+esc(selectedOrganization.name)+'"></label><label>Identifiant URL<input name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" required value="'+esc(selectedOrganization.slug)+'"></label><label>Statut<select name="status"><option value="active" '+(selectedOrganization.status==="active"?"selected":"")+'>Active</option><option value="suspended" '+(selectedOrganization.status==="suspended"?"selected":"")+'>Suspendue</option><option value="archived" '+(selectedOrganization.status==="archived"?"selected":"")+'>Archivée</option></select></label><button class="primary-button" type="submit">Enregistrer les modifications</button></form><div class="admin-subsection"><h4>Membres et habilitations</h4><form id="invite-form" class="admin-form invite-form"><label>Nom<input name="displayName" required placeholder="Nom du collaborateur"></label><label>Email<input name="email" type="email" required placeholder="collaborateur@entreprise.com"></label><button class="primary-button" type="submit">Inviter</button></form><div class="admin-table">'+renderMembers()+'</div><p class="helper-note">Une invitation est enregistrée localement. L&#39;activation du compte et la création de son mot de passe nécessitent encore le parcours d&#39;acceptation d&#39;invitation.</p></div><div class="admin-subsection"><h4>Applications attribuées</h4><div class="app-assignment-list">'+renderApps()+'</div></div></div>':'<div class="admin-panel"><p class="empty-state">Sélectionnez une entreprise pour afficher sa fiche, ses utilisateurs et ses applications.</p></div>';
 const create='<div class="admin-panel"><div class="panel-heading"><div><div class="eyebrow">NOUVELLE ENTITÉ</div><h3>Créer une organisation</h3></div></div><form id="org-create-form" class="admin-form"><label>Nom de l’entreprise<input name="name" required maxlength="160" placeholder="Ex. Société Gabonaise"></label><label>Identifiant URL<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="societe-gabonaise"></label><button class="primary-button" type="submit">Créer l’organisation</button></form></div>';
 const list='<div class="admin-panel"><div class="panel-heading"><div><div class="eyebrow">PORTefeuille CLIENTS</div><h3>Organisations enregistrées</h3></div><span class="count-pill">'+organizations.length+'</span></div><div class="org-list">'+renderOrgCards()+'</div></div>';
 host.innerHTML='<div class="admin-grid">'+(page==="organizations"?create+list+detail:list+detail)+'</div>';
 if(page==="organizations"&&selectedOrganization)host.querySelector(".admin-grid").append(host.querySelector(".org-detail"));
}
async function refreshOrganizations(){
 try{organizations=await window.hiveDesktop.adminListOrganizations();}catch(e){try{organizations=await window.hiveDesktop.listOrganizations();}catch{organizations=[];}}
 if(selectedOrganization){selectedOrganization=organizations.find(o=>o.id===selectedOrganization.id)||selectedOrganization;}
 if(!selectedOrganization&&organizations.length)selectedOrganization=organizations[0];
}
async function loadOrganizationDetail(){
 if(!selectedOrganization)return;
 const id=selectedOrganization.id;
 try{members=await window.hiveDesktop.listOrganizationMembers(id);}catch{members=[];}
 try{roles=await window.hiveDesktop.adminListRoles(id);}catch{roles=[];}
 try{applications=await window.hiveDesktop.adminListApplications(id);}catch{applications=[];}
}
async function refreshLicenseRows(){
 const list=$('#license-list');if(!list||!selectedOrganization)return;
 const result=await window.hiveDesktop.adminListLicenses(selectedOrganization.id);
 if(!Array.isArray(result)){list.innerHTML='<p class="empty-state">'+esc(result?.message||'Lecture impossible.')+'</p>';return;}
 licenses=result;
 list.innerHTML=licenses.map(l=>'<div class="license-row"><span><strong>'+esc(l.appName)+' · '+esc(l.licenseType)+'</strong><small>'+esc(l.licenseKey)+' · '+esc(l.effectiveStatus)+' · Postes '+l.activeDevices+'/'+l.maxDevices+'</small></span><small>'+esc(l.expiresAt||'Sans expiration')+'</small></div>').join('')||'<p class="empty-state">Aucune licence enregistrée.</p>';
}
async function renderLicensesPage(){
 const host=$('#admin-workspace');host.hidden=false;await refreshOrganizations();
 host.innerHTML='<div class="admin-panel license-page"><div class="panel-heading"><div><div class="eyebrow">CONTRATS LOGICIELS</div><h3>Gestion des licences commerciales</h3></div></div><label class="license-org-label">Organisation<select id="license-org-select">'+organizations.map(o=>'<option value="'+esc(o.id)+'" '+(selectedOrganization?.id===o.id?'selected':'')+'>'+esc(o.name)+'</option>').join('')+'</select></label><form id="license-import-form" class="admin-form"><label>Jeton de licence signé<textarea name="token" rows="5" required placeholder="Collez le contenu du fichier .hive-license"></textarea></label><button class="primary-button" type="submit">Vérifier et activer sur ce poste</button></form><div id="license-list" class="license-list"></div><p class="helper-note">L’application doit d’abord être attribuée à l’organisation dans le catalogue. La clé publique de vérification doit être configurée avant le premier import.</p></div>';
 if(!organizations.length){$('#license-list').innerHTML='<p class="empty-state">Créez d’abord une organisation.</p>';return;}
 if(!selectedOrganization||!organizations.some(o=>o.id===selectedOrganization.id))selectedOrganization=organizations[0];
 $('#license-org-select').value=selectedOrganization.id;await refreshLicenseRows();
}
async function navigate(page){
 if(!pageContent[page])return;setPageChrome(page);
 if(page==="dashboard"){ $("#admin-workspace").hidden=true;await loadDashboard();return;}
 if(page==="licenses"){await renderLicensesPage();return;}
 if(["organizations","users","applications"].includes(page)){
  await refreshOrganizations();
  if(selectedOrganization)await loadOrganizationDetail();
  renderAdmin(page);
 }else{$("#admin-workspace").hidden=false;$("#admin-workspace").innerHTML='<div class="admin-panel"><p>Ce module sera activé dans un prochain lot.</p></div>';}
}
document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
document.querySelectorAll("[data-page-link]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.pageLink)));
document.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",()=>b.dataset.action==="explore"?navigate("applications"):showToast("Feuille de route disponible dans la documentation.")));
$("#admin-workspace").addEventListener("click",async e=>{
 const card=e.target.closest("[data-select-org]");if(card){selectedOrganization=organizations.find(o=>o.id===card.dataset.selectOrg);await loadOrganizationDetail();renderAdmin("organizations");}
 const suspend=e.target.closest("[data-global-suspend]");if(suspend){const r=await window.hiveDesktop.adminUpdateUserStatus({userId:suspend.dataset.globalSuspend,status:suspend.dataset.userStatus});if(!r.ok){showToast(r.message||"Action refusée.");return;}await loadOrganizationDetail();renderAdmin("users");showToast("Statut du compte mis à jour.");}
});
$("#admin-workspace").addEventListener("submit",async e=>{
 e.preventDefault();const form=e.target,fd=new FormData(form);
 if(form.id==="license-import-form"){const r=await window.hiveDesktop.adminInstallLicense({organizationId:selectedOrganization.id,token:fd.get("token")});if(!r.ok){showToast(r.message||"Import de licence impossible.");return;}form.reset();await refreshLicenseRows();showToast("Licence vérifiée et activée sur ce poste.");return;}
 if(form.id==="org-create-form"){const name=fd.get("name"),slug=fd.get("slug");const r=await window.hiveDesktop.createOrganization({name,slug});if(!r.ok){showToast(r.message||"Création impossible.");return;}selectedOrganization=r.organization;await refreshOrganizations();await loadOrganizationDetail();renderAdmin("organizations");showToast("Organisation créée.");}
 if(form.id==="org-edit-form"){const r=await window.hiveDesktop.adminUpdateOrganization({organizationId:selectedOrganization.id,name:fd.get("name"),slug:fd.get("slug"),status:fd.get("status")});if(!r.ok){showToast(r.message||"Modification impossible.");return;}selectedOrganization=r.organization;await refreshOrganizations();await loadOrganizationDetail();renderAdmin("organizations");showToast("Fiche organisation mise à jour.");}
 if(form.id==="invite-form"){const r=await window.hiveDesktop.inviteOrganizationMember({organizationId:selectedOrganization.id,email:fd.get("email"),displayName:fd.get("displayName")});if(!r.ok){showToast(r.message||"Invitation impossible.");return;}await loadOrganizationDetail();renderAdmin("users");showToast("Invitation enregistrée.");}
});
$("#admin-workspace").addEventListener("change",async e=>{
 const orgSelect=e.target.closest("#license-org-select");if(orgSelect){selectedOrganization=organizations.find(o=>o.id===orgSelect.value)||null;await refreshLicenseRows();return;}
 const role=e.target.closest("[data-member-role]"),status=e.target.closest("[data-member-status]"),app=e.target.closest("[data-app-code]");
 if(role||status){const userId=(role||status).dataset.memberRole||(status&&status.dataset.memberStatus);const m=members.find(x=>x.id===userId);const payload={organizationId:selectedOrganization.id,userId};if(role)payload.roleCode=role.value;if(status)payload.status=status.value;const r=await window.hiveDesktop.adminUpdateMember(payload);if(!r.ok){showToast(r.message||"Modification refusée.");await loadOrganizationDetail();renderAdmin("users");return;}await loadOrganizationDetail();renderAdmin("users");showToast("Droits du membre mis à jour.");}
 if(app){const r=await window.hiveDesktop.adminSetApplication({organizationId:selectedOrganization.id,appCode:app.dataset.appCode,enabled:app.checked});if(!r.ok){showToast(r.message||"Attribution refusée.");await loadOrganizationDetail();renderAdmin("applications");return;}await loadOrganizationDetail();renderAdmin("applications");showToast("Catalogue de l’organisation mis à jour.");}
});
$("#current-date").textContent=new Intl.DateTimeFormat("fr-FR",{weekday:"long",day:"2-digit",month:"long",year:"numeric"}).format(new Date());
window.hiveDesktop?.getAppInfo?.().then(i=>$("#app-version").textContent="v"+i.version).catch(()=>{});
initializeAuth();
