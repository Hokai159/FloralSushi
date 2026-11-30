import { listerAvisPublics, publierAvis } from "../modele/services/avis.js";
import { toast } from "../vue/components/toast.js";
import { avisListeHtml } from "../vue/pages/avis.js";

// Envoi du formulaire d'avis, après contrôle des champs
export async function envoyerAvis(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  const note = Number(f.get("note"));
  const texte = (f.get("texte") || "").trim();
  const fichier = f.get("photo");
  const photo = fichier && fichier.size > 0 ? fichier : null;

  if (note < 1 || note > 5) return toast("Choisissez une note entre 1 et 5.");
  if (texte.length < 10) return toast("Votre avis doit faire au moins 10 caractères.");
  if (photo) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(photo.type)) return toast("Photo : JPG, PNG ou WebP seulement.");
    if (photo.size > 5 * 1024 * 1024) return toast("Photo trop lourde (5 Mo maximum).");
  }
  try {
    await publierAvis({nom: (f.get("nom") || "Client").trim(), note, texte, fichier: photo});
    e.target.reset();
    toast("Merci ! Votre avis sera publié après vérification.");
  } catch (err) {
    toast(err.message);
  }
}

// Affiche les avis publiés dans la page
export async function chargerAvis() {
  const zone = document.getElementById("liste-avis");
  if (!zone) return;
  zone.innerHTML = avisListeHtml(await listerAvisPublics());
}
