import { pagePoke } from "../vue/pages/poke.js";
import { pageAvis } from "../vue/pages/avis.js";
import { chargerAvis } from "./avis.js";
import { pageBienvenue } from "../vue/pages/bienvenue.js";
import { cartCount } from "../modele/calculs/cart.js";
import { observeReveals } from "../outils/dom.js";
import { pageBoxes } from "../vue/pages/boxes.js";
import { pageCarte } from "../vue/pages/carte.js";
import { pageCommande } from "../vue/pages/commande.js";
import { pageComposer } from "../vue/pages/composer.js";
import { pageExtras } from "../vue/pages/extras.js";
import { pageAccueil } from "../vue/pages/home.js";
import { pageInfos } from "../vue/pages/info.js";
import { pagePanier } from "../vue/pages/panier.js";
import { pageProfil } from "../vue/pages/profil.js";

export let lastRoute = null;
let lastHtml = null;
let lastPage = null;

export function render() {
  const h = location.hash.replace("#","") || "accueil";
  const keepScroll = h === lastRoute;
  const scrollY = window.scrollY;
  lastRoute = h;
  const [page, arg] = h.split("/");
  const views = {avis:pageAvis, accueil:pageAccueil, boxes:pageBoxes, composer:pageComposer, extras:pageExtras, panier:pagePanier, profil:pageProfil, bienvenue:pageBienvenue, poke:pagePoke};
  let html;
  if (page === "commande") html = pageCommande(arg);
  else if (page === "carte") html = pageCarte(arg);
  else if (["mentions","faq","contact"].includes(page)) html = pageInfos(page);
  else html = (views[page] || pageAccueil)();
  if (html !== lastHtml) {
    const vue = document.getElementById("view");
    vue.innerHTML = html;
    lastHtml = html;
    if (page !== lastPage) { vue.classList.remove("page-in"); void vue.offsetWidth; vue.classList.add("page-in"); }
  }
  lastPage = page;
  document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("active", a.dataset.nav === page));
  const n = cartCount();
  let dot = document.querySelector('[data-nav="panier"] .dot');
  if (n) {
    if (!dot) { dot = document.createElement("span"); dot.className = "dot"; document.querySelector('[data-nav="panier"]').appendChild(dot); }
    dot.textContent = n;
  } else if (dot) dot.remove();
  if (keepScroll) document.querySelectorAll(".reveal").forEach(el => el.classList.add("in"));
  observeReveals();
  document.title = (page === "accueil" ? "" : (document.querySelector("h1")?.textContent || "") + " · ") + "Floral Sushi";
  if (page === "avis") chargerAvis();
  document.querySelectorAll("details.menu-dd").forEach(d => d.open = false);
  window.scrollTo({top: keepScroll ? scrollY : 0, behavior:"instant"});
}
