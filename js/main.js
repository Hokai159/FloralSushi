// Point d'entrée : relie les vues, les contrôleurs et les événements du navigateur.
import { render } from "./controleur/router.js";
import { state } from "./modele/etat/state.js";
import { buildPetals, initScrollProgress } from "./outils/dom.js";
import { closeItem, openItem, setVariante } from "./vue/components/modal.js";
import { toast } from "./vue/components/toast.js";
import {
  chooseBox, changePick, changeExtra, removeExtra, clearBox, clearCart,
  saveDraft, toggleTip, setTip, setCustomTip,
} from "./controleur/cart.js";
import { placeOrder } from "./controleur/order.js";
import { envoyerAvis } from "./controleur/avis.js";
import { setProtein } from "./controleur/filters.js";
import { setPokeSize, togglePokeOption, addPoke, removePoke } from "./controleur/poke.js";
import { register, login, logout, saveProfile, loadOrders, tapLot, repeatOrder } from "./controleur/account.js";
import { refreshProfile } from "./modele/services/profile.js";

// Actions appelées depuis le HTML (onclick, onsubmit, oninput, onchange)
Object.assign(window, {
  chooseBox, changePick, changeExtra, removeExtra, clearBox, clearCart,
  saveDraft, toggleTip, setTip, setCustomTip, placeOrder,
  register, login, logout, saveProfile, tapLot, repeatOrder,
  openItem, closeItem, toast, setProtein, setVariante,
  setPokeSize, togglePokeOption, addPoke, removePoke, envoyerAvis,
});

document.addEventListener("keydown", e => { if (e.key === "Escape") closeItem(); });
window.addEventListener("hashchange", render);
buildPetals();
initScrollProgress();
render();
if (state.session) { refreshProfile().then(render); loadOrders(); }
