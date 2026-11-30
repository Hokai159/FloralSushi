import { ORDER_ENDPOINT } from "../config.js";
import { EXTRA_ITEMS } from "../donnees/extras.js";
import { extraLines } from "../calculs/cart.js";
import { emojiOf } from "../calculs/extras.js";
import { state } from "../etat/state.js";
import { eur } from "../../outils/format.js";

export async function sendOrder(order) {
  if (!ORDER_ENDPOINT) return false;
  try {
    await fetch(ORDER_ENDPOINT, {method:"POST", mode:"no-cors", headers:{"Content-Type":"text/plain"}, body: JSON.stringify(order)});
    return true;
  } catch { return false; }
}

export function orderText(o) {
  const lines = [`Commande ${o.id} — ${o.nom}`, `Tél : ${o.tel}`, ...(o.resume || [])];
  lines.push(`Adresse : ${o.address.numero} ${o.address.rue}${o.address.complement ? ", " + o.address.complement : ""}, ${o.address.cp} ${o.address.ville}`);
  lines.push(`Créneau : ${o.slot}`);
  lines.push(`Total : ${eur(o.total)}`);
  return lines.join("\n");
}

// Détail des produits de la commande, pour le compteur quotidien
export function countsOf(box) {
  const produits = {};
  if (box) for (const n in state.cart.picks) produits[n] = (produits[n] || 0) + state.cart.picks[n];
  for (const [k, e] of extraLines()) {
    if (k === "rouleau") produits["Golden (rouleau frit)"] = (produits["Golden (rouleau frit)"] || 0) + e.qty;
  }
  const sushis = Object.values(produits).reduce((a, b) => a + b, 0);
  return {produits, sushis, pokes: (state.cart.pokes || []).length};
}

export function buildResume(box, offered) {
  const L = [];
  if (box) {
    L.push(`📦 ${box.name}`);
    for (const n in state.cart.picks) L.push(`   • ${state.cart.picks[n]} × ${n}`);
  }
  for (const p of state.cart.pokes || []) {
    L.push(`🥗 Poké bowl ${p.sizeLabel} : ${p.price.toFixed(2).replace(".", ",")} €`);
    L.push(`   • Protéine : ${p.selection.protein.join(", ")}`);
    if (p.selection.toppings.length) L.push(`   • Toppings : ${p.selection.toppings.join(", ")}`);
    if (p.selection.graines.length) L.push(`   • Graines : ${p.selection.graines.join(", ")}`);
    L.push(`   • Sauce : ${p.selection.sauce.join(", ")}`);
  }
  const groups = {};
  const get = (id, name, emoji, unit) => groups[id] || (groups[id] = {name, emoji, unit, total:0, paid:0, off:0, parts:[]});
  for (const [k, e] of extraLines()) {
    const ex = EXTRA_ITEMS[k];
    const sz = ex.sizes.find(x => String(x.n) === String(e.size));
    const isSauce = k === "sauce";
    const id = isSauce ? "sauce-" + sz.n : k;
    const name = isSauce ? "Sauce " + sz.label.toLowerCase() : ex.name;
    const unit = isSauce ? "sauce(s)" : (ex.plain ? "paire(s)" : "pièce(s)");
    const g = get(id, name, emojiOf(k), unit);
    const pieces = e.qty * (typeof sz.n === "number" && !ex.plain ? sz.n : 1);
    g.paid += pieces; g.total += pieces;
    if (!isSauce && !ex.plain) g.parts.push(`${e.qty} pack${e.qty > 1 ? "s" : ""} de ${sz.n}`);
  }
  if (offered.sucree) { const g = get("sauce-sucree", "Sauce sucrée", "🥫", "sauce(s)"); g.off += offered.sucree; g.total += offered.sucree; }
  if (offered.salee)  { const g = get("sauce-salee", "Sauce salée", "🥫", "sauce(s)"); g.off += offered.salee; g.total += offered.salee; }
  if (box && box.baguettes) { const g = get("baguettes", "Baguettes à sushi", "🥢", "paire(s)"); g.off += box.baguettes; g.total += box.baguettes; }

  const list = Object.values(groups);
  if (list.length) {
    L.push("", "🛒 Extras");
    for (const g of list) {
      L.push(`${g.emoji} ${g.name} : ${g.total} ${g.unit}`);
    }
  }
  return L;
}
