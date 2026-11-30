// Statistiques de vente : chiffre d'affaires, bénéfice et produits les plus vendus.
import { EXTRA_ITEMS } from "../donnees/extras.js";

// Part du chiffre d'affaires qui part en matières premières.
// Valeur de départ à remplacer par les vrais coûts de la boutique.
export const COUT_MATIERES = 0.35;

// Une commande est-elle dans la période demandée ? (jour, semaine ou mois)
export function dansPeriode(dateIso, periode, reference = new Date()) {
  const d = new Date(dateIso);
  if (periode === "jour") return d.toDateString() === reference.toDateString();
  if (periode === "mois") return d.getMonth() === reference.getMonth() && d.getFullYear() === reference.getFullYear();
  if (periode === "semaine") {
    const debut = new Date(reference);
    debut.setHours(0, 0, 0, 0);
    debut.setDate(debut.getDate() - ((debut.getDay() + 6) % 7));   // lundi
    const fin = new Date(debut);
    fin.setDate(fin.getDate() + 7);
    return d >= debut && d < fin;
  }
  return false;
}

// Nombre de commandes, chiffre d'affaires et bénéfice estimé d'une période
export function chiffres(commandes, periode, reference = new Date()) {
  const retenues = commandes.filter(c => c.status !== "Annulée" && dansPeriode(c.created_at, periode, reference));
  const ca = retenues.reduce((t, c) => t + Number(c.total || 0), 0);
  return {nb: retenues.length, ca, benefice: ca * (1 - COUT_MATIERES)};
}

// Produits les plus commandés (quantités), toutes commandes confondues
export function topProduits(commandes, limite = 5) {
  const compte = {};
  for (const c of commandes) {
    if (c.status === "Annulée") continue;
    const it = c.items || {};
    for (const n in (it.picks || {})) compte[n] = (compte[n] || 0) + it.picks[n];
    for (const x of (it.extras || [])) {
      const nom = (EXTRA_ITEMS[x.k] || {}).name || x.k;
      compte[nom] = (compte[nom] || 0) + x.qty;
    }
  }
  return Object.entries(compte)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limite)
    .map(([nom, quantite]) => ({nom, quantite}));
}
