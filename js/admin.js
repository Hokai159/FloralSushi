// Page d'administration : connexion, commandes, corbeille, tableau de bord, modération des avis.
import { SUPABASE_KEY, SUPABASE_URL } from "./modele/config.js";
import { COUT_MATIERES, chiffres, topProduits } from "./modele/calculs/stats.js";
import { listerTousLesAvis, modifierAvis, supprimerAvis } from "./modele/services/avis.js";

const STATUTS = ["Nouvelle", "Validée", "En préparation", "En livraison", "Livrée", "Annulée"];
const JOURS_CORBEILLE = 7;
const REFRESH_MS = 15000;
const app = document.getElementById("app");
let token = sessionStorage.getItem("fs_admin_token");
let vue = "commandes";              // commandes | tableau | avis
let filtre = "Nouvelle";
let rows = [];
let avis = [];
let timer = null;
let dernier = "";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const eur = n => Number(n || 0).toFixed(2).replace(".", ",") + " €";
const headers = () => ({ apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" });

async function estAdmin() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/admins?select=email`, { headers: headers() });
  if (!res.ok) return false;
  return (await res.json()).length > 0;
}

function afficherLogin(message) {
  app.innerHTML = `
    <form class="login" id="loginForm">
      <h1>Admin Floral Sushi</h1>
      <p>${message || "Connectez-vous pour voir les commandes."}</p>
      <label>Email</label><input name="email" type="email" required autocomplete="username">
      <label>Mot de passe</label><input name="password" type="password" required autocomplete="current-password">
      <button type="submit">Se connecter</button>
    </form>`;
  document.getElementById("loginForm").addEventListener("submit", connexion);
}

async function connexion(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email: f.get("email"), password: f.get("password") }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) { alert("Email ou mot de passe incorrect."); return; }
  token = data.access_token;
  sessionStorage.setItem("fs_admin_token", token);
  if (!(await estAdmin())) { deconnexion("Ce compte n'a pas accès à l'administration."); return; }
  demarrer();
}

function deconnexion(message) {
  token = null;
  sessionStorage.removeItem("fs_admin_token");
  clearInterval(timer);
  afficherLogin(message);
}

function afficherApp() {
  app.innerHTML = `
    <div class="bar">
      <h1>Administration</h1>
      <button class="ghost" id="logout">Se déconnecter</button>
    </div>
    <nav class="onglets">
      <button data-vue="commandes">Commandes</button>
      <button data-vue="tableau">Tableau de bord</button>
      <button data-vue="avis">Avis clients</button>
    </nav>
    <div id="contenu"></div>`;
  document.getElementById("logout").addEventListener("click", () => deconnexion());
  app.querySelectorAll("[data-vue]").forEach(b => b.addEventListener("click", () => { vue = b.dataset.vue; afficher(); }));
  const contenu = document.getElementById("contenu");
  contenu.addEventListener("change", e => {
    if (e.target.matches("select[data-id]")) changerStatut(e.target.dataset.id, e.target.value);
  });
  contenu.addEventListener("click", e => {
    const b = e.target.closest("button[data-action]");
    if (!b) return;
    const id = b.dataset.id;
    if (b.dataset.action === "corbeille") mettreCorbeille(id, true);
    if (b.dataset.action === "restaurer") mettreCorbeille(id, false);
    if (b.dataset.action === "approuver") actionAvis(id, "approuver");
    if (b.dataset.action === "supprimer-avis") actionAvis(id, "supprimer");
  });
}

const actives = () => rows.filter(r => !r.deleted_at);
const corbeille = () => rows.filter(r => r.deleted_at);

function joursRestants(r) {
  const fin = new Date(r.deleted_at).getTime() + JOURS_CORBEILLE * 86400000;
  return Math.max(0, Math.ceil((fin - Date.now()) / 86400000));
}

function carteCommande(r) {
  const a = r.address || {};
  const adresse = `${esc(a.numero)} ${esc(a.rue)}${a.complement ? ", " + esc(a.complement) : ""}, ${esc(a.cp)} ${esc(a.ville)}`;
  const lignes = (r.items && r.items.resume) ? r.items.resume.join("\n") : "";
  const actions = r.deleted_at
    ? `<div class="corbeille-info">Supprimée dans ${joursRestants(r)} jour(s).</div>
       <button class="ghost" data-action="restaurer" data-id="${r.id}">Restaurer</button>`
    : `<button class="ghost danger" data-action="corbeille" data-id="${r.id}">🗑 Mettre à la corbeille</button>`;
  return `
    <article class="card">
      <header>
        <div><div class="ref">${esc(r.order_ref)}</div><div>${new Date(r.created_at).toLocaleString("fr-FR")}</div></div>
        ${r.deleted_at ? `<span class="statut">${esc(r.status)}</span>` : `<select data-id="${r.id}">
          ${STATUTS.map(s => `<option ${s === r.status ? "selected" : ""}>${esc(s)}</option>`).join("")}
        </select>`}
      </header>
      <div class="infos">
        <strong>${esc(r.customer_name)}</strong> · <a href="tel:${esc(r.phone)}">${esc(r.phone)}</a><br>
        📍 ${adresse}<br>🕐 ${esc(r.slot)}
      </div>
      <div class="resume">${esc(lignes)}</div>
      <div class="total">${eur(r.total)}${Number(r.tip) ? ` · pourboire ${eur(r.tip)}` : ""}</div>
      <div class="actions">${actions}</div>
    </article>`;
}

function vueCommandes() {
  const filtres = ["Toutes", ...STATUTS, "Corbeille"];
  const compte = v => v === "Toutes" ? actives().length : v === "Corbeille" ? corbeille().length : actives().filter(r => r.status === v).length;
  let visibles;
  if (filtre === "Corbeille") visibles = corbeille();
  else if (filtre === "Toutes") visibles = actives();
  else visibles = actives().filter(r => r.status === filtre);
  return `
    <div class="filtres">${filtres.map(v =>
      `<button class="${filtre === v ? "on" : "ghost"}${v === "Corbeille" ? " corbeille" : ""}" data-filtre="${esc(v)}">${v === "Corbeille" ? "🗑 " : ""}${esc(v)} (${compte(v)})</button>`).join("")}</div>
    ${visibles.length ? visibles.map(carteCommande).join("")
      : `<div class="vide">${filtre === "Corbeille" ? "La corbeille est vide." : "Aucune commande pour le moment."}</div>`}`;
}

function vueTableau() {
  const vivantes = actives();
  const periodes = [["Aujourd'hui", "jour"], ["Cette semaine", "semaine"], ["Ce mois-ci", "mois"]];
  const cartes = periodes.map(([titre, p]) => {
    const c = chiffres(vivantes, p);
    return `<div class="stat-carte"><span>${titre}</span><b>${eur(c.ca)}</b>
      <small>${c.nb} commande(s) · bénéfice estimé ${eur(c.benefice)}</small></div>`;
  }).join("");
  const top = topProduits(vivantes);
  return `
    <div class="stats-grille">${cartes}</div>
    <h3 class="stats-titre">Produits les plus vendus</h3>
    ${top.length ? `<ol class="top">${top.map(p => `<li><span>${esc(p.nom)}</span><b>${p.quantite}</b></li>`).join("")}</ol>`
      : `<p class="vide">Pas encore de ventes.</p>`}
    <p class="note">Bénéfice estimé : coût des matières fixé à ${Math.round(COUT_MATIERES * 100)} % du chiffre d'affaires.
      Remplacez cette valeur par vos vrais coûts dans <code>modele/calculs/stats.js</code>.</p>`;
}

function vueAvis() {
  if (!avis.length) return `<div class="vide">Aucun avis pour le moment.</div>`;
  return avis.map(a => `
    <article class="card">
      <header><div><div class="ref">${esc(a.nom)} · ${"★".repeat(a.note)}${"☆".repeat(5 - a.note)}</div>
        <div>${new Date(a.created_at).toLocaleString("fr-FR")}</div></div>
        <span class="statut">${a.approuve ? "Publié" : "En attente"}</span></header>
      <p>${esc(a.texte)}</p>
      ${a.photo_url ? `<img class="avis-admin-photo" src="${esc(a.photo_url)}" alt="">` : ""}
      <div class="actions">
        ${a.approuve ? "" : `<button data-action="approuver" data-id="${a.id}">Publier</button>`}
        <button class="ghost danger" data-action="supprimer-avis" data-id="${a.id}">Supprimer</button>
      </div>
    </article>`).join("");
}

function afficher() {
  app.querySelectorAll("[data-vue]").forEach(b => b.classList.toggle("on", b.dataset.vue === vue));
  const zone = document.getElementById("contenu");
  zone.innerHTML = vue === "tableau" ? vueTableau() : vue === "avis" ? vueAvis() : vueCommandes();
  zone.querySelectorAll("[data-filtre]").forEach(b => b.addEventListener("click", () => { filtre = b.dataset.filtre; afficher(); }));
  const nouvelles = actives().filter(r => r.status === "Nouvelle").length;
  document.title = (nouvelles ? `(${nouvelles}) ` : "") + "Admin · Floral Sushi";
}

async function charger() {
  if (!token) return;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/orders?select=*&order=created_at.desc&limit=500`, { headers: headers() });
  if (res.status === 401 || res.status === 403) { deconnexion("Session expirée. Reconnectez-vous."); return; }
  if (!res.ok) return;
  const nouvelles = await res.json();
  avis = await listerTousLesAvis(token);
  const signature = JSON.stringify([nouvelles, avis]);
  if (signature === dernier && rows.length) return;      // rien de nouveau : pas de réaffichage
  rows = nouvelles;
  dernier = signature;
  afficher();
}

async function changerStatut(id, statut) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${id}`, {
    method: "PATCH", headers: { ...headers(), Prefer: "return=minimal" }, body: JSON.stringify({ status: statut }),
  });
  if (!res.ok) alert("Impossible de changer le statut.");
  charger();
}

async function mettreCorbeille(id, aSupprimer) {
  if (aSupprimer && !confirm("Mettre cette commande à la corbeille ? Elle sera supprimée définitivement dans 7 jours.")) return;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${id}`, {
    method: "PATCH", headers: { ...headers(), Prefer: "return=minimal" },
    body: JSON.stringify({ deleted_at: aSupprimer ? new Date().toISOString() : null }),
  });
  if (!res.ok) alert("Impossible de modifier la commande.");
  charger();
}

async function actionAvis(id, action) {
  if (action === "supprimer" && !confirm("Supprimer cet avis ?")) return;
  const ok = action === "approuver" ? await modifierAvis(token, id, {approuve: true}) : await supprimerAvis(token, id);
  if (!ok) alert("Action impossible.");
  charger();
}

function demarrer() {
  afficherApp();
  charger();
  clearInterval(timer);
  timer = setInterval(charger, REFRESH_MS);
}

async function initialiser() {
  if (!token) return afficherLogin();
  if (await estAdmin()) demarrer();
  else deconnexion("Session invalide ou accès refusé. Reconnectez-vous.");
}
initialiser();
