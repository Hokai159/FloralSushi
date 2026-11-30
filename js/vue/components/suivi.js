// Suivi de commande : les étapes, et l'étape en cours
const ETAPES = ["Nouvelle", "Validée", "En préparation", "En livraison", "Livrée"];

export function suiviHtml(statut) {
  if (statut === "Annulée") return `<div class="suivi annule">Commande annulée</div>`;
  const actuel = Math.max(0, ETAPES.indexOf(statut));
  return `<div class="suivi">${ETAPES.map((nom, i) =>
    `<span class="suivi-etape${i <= actuel ? " fait" : ""}${i === actuel ? " actuel" : ""}"><i></i>${nom}</span>`).join("")}</div>`;
}
