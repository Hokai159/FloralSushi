// Tests de fumée : calculs, résumé de commande et affichage des pages.
// Lancer avec : node tests/smoke.test.mjs
const store = new Map();
globalThis.localStorage = { getItem:k=>store.has(k)?store.get(k):null, setItem:(k,v)=>store.set(k,String(v)), removeItem:k=>store.delete(k) };
const el = () => ({ innerHTML:"", classList:{add(){},remove(){},toggle(){}}, querySelectorAll:()=>[], querySelector:()=>null, appendChild(){}, remove(){}, addEventListener(){}, dataset:{}, textContent:"" });
globalThis.document = { getElementById: el, querySelectorAll: ()=>[], querySelector: ()=>null, addEventListener(){}, createElement: el, title: "" };
globalThis.window = globalThis; globalThis.location = { hash: "" };

const J = new URL("../js/", import.meta.url).href;
const cart = await import(J+"modele/calculs/cart.js");
const { state } = await import(J+"modele/etat/state.js");
const boxes = await import(J+"modele/donnees/boxes.js");
const orders = await import(J+"modele/services/orders.js");
const { pageAccueil } = await import(J+"vue/pages/home.js");
const { pageBoxes } = await import(J+"vue/pages/boxes.js");
const { pageComposer } = await import(J+"vue/pages/composer.js");
const { pageExtras } = await import(J+"vue/pages/extras.js");
const { pagePanier } = await import(J+"vue/pages/panier.js");
const { pageProfil } = await import(J+"vue/pages/profil.js");
const { pageInfos } = await import(J+"vue/pages/info.js");
const { pageCarte } = await import(J+"vue/pages/carte.js");

let fails = 0;
const check = (label, cond) => { console.log((cond ? "OK   " : "FAIL ") + label); if (!cond) fails++; };
const near = (a, b) => Math.abs(a - b) < 1e-9;

// 1. Box Mini composée : 4 Classique et 4 Signature, prix de base sans supplément
state.cart = { box:"mini", mode:"custom", picks:{
  "California Saumon Fromage":2, "California Smoky":2,
  "California Chicken":2, "California Tempura":2 }, extras:{}, tip:{on:false, amount:0} };
check("total box Mini = 25 € (pas de supplément Golden)", near(cart.boxTotal(), 25));
check("box complète", cart.isComplete() === true);

// 2. Extras par format : karaage ×4 (1), mochi matcha ×2 (2), tempura ×2 (1)
state.cart.extras = { karaage:{"4":1}, mochi_matcha:{"2":2}, tempura:{"2":1} };
check("extras : 6,50 + 13 + 3,50 = 23 €", near(cart.extrasTotal(), 23));
check("livraison 2 € quand il y a une box", cart.deliveryFee() === 2);
check("total général = 25 + 23 + 2 = 50 €", near(cart.grandTotal(), 50));

// 3. Pourboire ajouté au total
state.cart.tip = { on:true, amount:5 };
check("pourboire ajouté au total (55 €)", near(cart.grandTotal(), 55));
state.cart.tip = { on:false, amount:0 };

// 4. Résumé regroupé par produit, sans détail de calcul
const txt = orders.buildResume(boxes.BOXES.uno, { sucree:0, salee:2 }).join("\n");
check("résumé : mochi matcha = 4 pièces", /Mochi matcha : 4 pièce/.test(txt));
check("résumé : sauce salée offerte affichée", /Sauce salée : 2 sauce/.test(txt));
check("résumé : baguettes offertes Uno = 1 paire", /Baguettes à sushi : 1 paire/.test(txt));
check("résumé : pas de détail de packs", !/pack/.test(txt));

// 5. Pages : pas d'erreur et éléments clés présents
const home = pageAccueil(), boxesHtml = pageBoxes(), composer = pageComposer(),
  carte = pageCarte("maki"), extras = pageExtras(), panier = pagePanier(),
  profil = pageProfil(), faq = pageInfos("faq");
check("accueil : box thématiques présentes", home.includes("Mini Full Poulet"));
check("box : formats à composer présents", boxesHtml.includes("Composer"));
check("composer : barre de progression", composer.includes("dock"));
check("carte filtrée Maki : le maki apparaît", carte.includes("Maki Saumon"));
check("extras : rubrique Autres", extras.includes("Autres"));
check("panier : récapitulatif et total", panier.includes("total-big"));
check("profil sans compte : création de compte", profil.includes("Nouveau compte"));
check("FAQ : règle des baguettes", faq.includes("baguettes"));

// 6. Makis et filtre par protéine : les rubriques restent visibles
const { MENU } = await import(J+"modele/donnees/menu.js");
const { setProtein } = await import(J+"controleur/filters.js");
const makis = MENU.Classique.map(([n]) => n).filter(n => n.startsWith("Maki"));
check("4 makis distincts (saumon, avocat, fromage, poivron chèvre)", makis.length === 4);
const carteTous = pageCarte("tous");
check("carte : rubriques par type (Maki, California, Golden Frit)", carteTous.includes("<h2>Maki</h2>") && carteTous.includes("<h2>California Rolls</h2>") && carteTous.includes("<h2>Golden Frit</h2>"));
check("carte : pas de filtre par type", !carteTous.includes('href="#carte/'));
check("carte : pas de description d'ingrédients sur les cartes", !carteTous.includes("<small>"));
check("carte : Maki Avocat présent sous Maki", /<h2>Maki<\/h2>[\s\S]*Maki Avocat/.test(carteTous));
state.protein = "poulet";
const cartePoulet = pageCarte("tous");
check("filtre poulet : rubriques Maki et California gardées", cartePoulet.includes("<h2>Maki</h2>") && cartePoulet.includes("<h2>California Rolls</h2>"));
check("filtre poulet : un maki au poulet absent affiche un message", cartePoulet.includes("Aucun maki au poulet"));
check("filtre poulet : California Chicken affiché", cartePoulet.includes("California Chicken"));
check("filtre poulet : saumon masqué", !cartePoulet.includes("California Saumon Avocat"));
state.protein = "tous";

// 7. Chaque box préfaite contient exactement le nombre de pièces annoncé
const { PRESETS, BOXES } = await import(J+"modele/donnees/boxes.js");
for (const id of Object.keys(PRESETS)) {
  const total = Object.values(PRESETS[id]).reduce((a,b) => a+b, 0);
  check(`préfaite ${id} : ${BOXES[id].pieces} pièces`, total === BOXES[id].pieces);
}

// 8. Poké bowl : prix de base, ingrédients en plus, validation
const { pokePrice, pokeIsValid } = await import(J+"modele/calculs/poke.js");
check("poké moyen sans extra = 15 €", pokePrice("moyen", {protein:["Saumon"], toppings:[], graines:[], sauce:["Soja salé"]}) === 15);
check("poké moyen avec 2 protéines = 15 + 2,50 = 17,50 €", pokePrice("moyen", {protein:["Saumon","Crevette"], toppings:[], graines:[], sauce:["Soja salé"]}) === 17.5);
check("poké : 5 toppings = 1 € en plus", pokePrice("petit", {protein:["Saumon"], toppings:["a","b","c","d","e"], graines:[], sauce:["s"]}) === 13);
check("poké invalide sans sauce", pokeIsValid({protein:["Saumon"], toppings:[], graines:[], sauce:[]}) === false);

// 9. Fidélité : 2,50 points par euro, lots débloqués et utilisables une seule fois
const { pointsOf, rewardsOf } = await import(J+"modele/calculs/loyalty.js");
const commandes = [{total:100, reward:null}];          // 250 points
check("100 € = 250 points", pointsOf(commandes) === 250);
check("250 points : petit, moyen et grand disponibles", rewardsOf(commandes).length === 3);
const utilisee = [{total:100, reward:"0-petit"}];
check("lot utilisé ne réapparaît pas", rewardsOf(utilisee).every(r => r.key !== "0-petit"));

// 10. Statistiques : jour, semaine, mois, produit le plus vendu
const { chiffres, topProduits, dansPeriode } = await import(J+"modele/calculs/stats.js");
const ref = new Date(2026, 10, 25, 12, 0, 0);          // mercredi 25 novembre 2026
const cmds = [
  {created_at: "2026-11-25T10:00:00", total: 40, status: "Livrée", items: {picks: {"Maki Saumon": 2}, extras: [{k: "karaage", qty: 1}]}},
  {created_at: "2026-11-23T19:00:00", total: 60, status: "Nouvelle", items: {picks: {"Maki Saumon": 1}}},
  {created_at: "2026-11-03T19:00:00", total: 30, status: "Annulée", items: {picks: {"Maki Thon": 9}}},
];
check("jour : 1 commande, 40 €", chiffres(cmds, "jour", ref).ca === 40 && chiffres(cmds, "jour", ref).nb === 1);
check("semaine : lundi 23 au dimanche 29 novembre, 100 €", chiffres(cmds, "semaine", ref).ca === 100);
check("mois : annulée exclue, 100 €", chiffres(cmds, "mois", ref).ca === 100);
check("bénéfice = CA x 65 % (matières à 35 %)", Math.abs(chiffres(cmds, "mois", ref).benefice - 65) < 1e-9);
check("produit le plus vendu : Maki Saumon en premier", topProduits(cmds)[0].nom === "Maki Saumon" && topProduits(cmds)[0].quantite === 3);
check("annulées absentes des produits", !topProduits(cmds).some(p => p.nom === "Maki Thon"));

console.log(fails ? `\n${fails} échec(s)` : "\nTous les tests passent.");
process.exitCode = fails ? 1 : 0;
