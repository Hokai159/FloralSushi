// Avis clients : lecture, envoi (avec photo) et modération (administrateurs).
import { SUPABASE_KEY, SUPABASE_URL } from "../config.js";

const entetes = token => ({
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${token || SUPABASE_KEY}`,
  "Content-Type": "application/json",
});

// Avis publiés seulement (ceux que l'admin a approuvés)
export async function listerAvisPublics() {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/avis?approuve=eq.true&select=*&order=created_at.desc`, {headers: entetes()});
  return r.ok ? r.json() : [];
}

// Envoie la photo dans le stockage Supabase et renvoie son adresse publique
async function envoyerPhoto(fichier) {
  const ext = fichier.name.split(".").pop().toLowerCase();
  const nom = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const r = await fetch(`${SUPABASE_URL}/storage/v1/object/avis-photos/${nom}`, {
    method: "POST",
    headers: {apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, "Content-Type": fichier.type},
    body: fichier,
  });
  if (!r.ok) throw new Error("Envoi de la photo impossible.");
  return `${SUPABASE_URL}/storage/v1/object/public/avis-photos/${nom}`;
}

// L'avis part en attente de validation (approuve = false)
export async function publierAvis({nom, note, texte, fichier}) {
  const photo_url = fichier ? await envoyerPhoto(fichier) : null;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/avis`, {
    method: "POST",
    headers: {...entetes(), Prefer: "return=minimal"},
    body: JSON.stringify({nom, note, texte, photo_url, approuve: false}),
  });
  if (!r.ok) throw new Error("Envoi de l'avis impossible.");
}

// Administration : tous les avis, approuver, supprimer
export async function listerTousLesAvis(token) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/avis?select=*&order=created_at.desc`, {headers: entetes(token)});
  return r.ok ? r.json() : [];
}

export async function modifierAvis(token, id, modifs) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/avis?id=eq.${id}`, {
    method: "PATCH", headers: {...entetes(token), Prefer: "return=minimal"}, body: JSON.stringify(modifs),
  });
  return r.ok;
}

export async function supprimerAvis(token, id) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/avis?id=eq.${id}`, {method: "DELETE", headers: entetes(token)});
  return r.ok;
}
