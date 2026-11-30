import { esc } from "../../outils/format.js";

// Page des avis : formulaire d'envoi (avec photo facultative) et liste des avis publiés
export function pageAvis() {
  return `
  <section class="page-head"><div class="wrap">
    <span class="eyebrow">Avis clients</span>
    <h1 class="display">Vos avis</h1>
    <p>Vous avez goûté nos sushis ? Dites-le-nous, et ajoutez une photo si vous voulez.</p>
  </div></section>
  <section style="padding-top:10px"><div class="wrap two-col">
    <form class="panel reveal" onsubmit="envoyerAvis(event)">
      <h2>Laisser un avis</h2>
      <label>Votre prénom</label><input name="nom" maxlength="40" placeholder="Prénom ou pseudo">
      <label>Votre note</label>
      <select name="note" required>
        <option value="5">★★★★★ Excellent</option>
        <option value="4">★★★★☆ Très bien</option>
        <option value="3">★★★☆☆ Bien</option>
        <option value="2">★★☆☆☆ Moyen</option>
        <option value="1">★☆☆☆☆ Décevant</option>
      </select>
      <label>Votre avis</label>
      <textarea name="texte" required minlength="10" rows="4" style="width:100%;padding:12px;border:2px solid #ead9df;border-radius:14px;font:inherit"></textarea>
      <label>Une photo (facultatif, 5 Mo maximum)</label>
      <input type="file" name="photo" accept="image/jpeg,image/png,image/webp">
      <div style="text-align:right;margin-top:18px"><button class="btn" type="submit">Envoyer mon avis <span class="arrow">→</span></button></div>
      <p class="note" style="margin-top:10px">Les avis sont publiés après vérification.</p>
    </form>
    <div class="panel reveal"><h2>Ce que disent nos clients</h2>
      <div id="liste-avis" class="avis-liste"><p class="note">Chargement des avis…</p></div>
    </div>
  </div></section>`;
}

// Met en forme la liste des avis publiés
export function avisListeHtml(liste) {
  if (!liste.length) return `<p class="note">Aucun avis pour le moment. Soyez le premier !</p>`;
  return liste.map(a => `
    <article class="avis-carte">
      <div class="etoiles">${"★".repeat(a.note)}${"☆".repeat(5 - a.note)}</div>
      <p>${esc(a.texte)}</p>
      <div class="avis-auteur">— ${esc(a.nom)} · ${new Date(a.created_at).toLocaleDateString("fr-FR")}</div>
      ${a.photo_url ? `<img class="avis-photo" src="${esc(a.photo_url)}" alt="Photo du client" loading="lazy" decoding="async">` : ""}
    </article>`).join("");
}
