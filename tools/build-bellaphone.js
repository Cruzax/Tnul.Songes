// Usage: node tools/build-bellaphone.js   (depuis le dossier du site, Node 18+)
// Écrit classes/bellaphone.html, la fiche mémo du Bellaphone. Les 19 autres fiches viennent de l'outil dofusclasse
// (tools/patch-classes.js); le Bellaphone, arrivé après, est généré ici dans le même format: le style, la barre de
// filtres et le script du grimoire sont repris de classes/forgelance.html, les sorts viennent de DofusDB (niveau max),
// et les sections du haut (Bellaura, taille, sorts par élément, soutien) sont écrites à la main plus bas.
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const API = "https://api.dofusdb.fr";
const BREED = 21;
const TEMPLATE = path.join(ROOT, "classes", "forgelance.html");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url, binary) {
  for (let i = 0; i < 4; i += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return binary ? Buffer.from(await response.arrayBuffer()) : response.json();
    } catch (error) {
      // nouvel essai
    }
    await sleep(2000 * (i + 1));
  }
  throw new Error(`Échec: ${url}`);
}

async function getAll(endpoint, ids, extra = "") {
  const out = [];
  for (let i = 0; i < ids.length; i += 50) {
    const filter = ids.slice(i, i + 50).map((id) => `id[$in][]=${id}`).join("&");
    out.push(...(await get(`${API}/${endpoint}?${filter}&$limit=50&lang=fr${extra}`)).data);
    await sleep(1200);
  }
  return out;
}

const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slugify = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Icônes en ligne des autres fiches (span .ic), reprises telles quelles: dommages, PA, PM, soin, bouclier…
function iconSpans() {
  const icons = {};
  for (const file of fs.readdirSync(path.join(ROOT, "classes"))) {
    if (!file.endsWith(".html") || file === "bellaphone.html") continue;
    const html = fs.readFileSync(path.join(ROOT, "classes", file), "utf8");
    for (const match of html.matchAll(/<span class="ic [a-z] ic-([a-z]+)" aria-hidden="true"><svg[^>]*>.*?<\/svg><\/span>/g)) {
      icons[match[1]] ??= match[0];
    }
  }
  return icons;
}

// Mots qui reçoivent une icône devant eux, comme dans les fiches de dofusclasse
const ICON_WORDS = [
  [/\b(dommages|Dommages)\b/, "dommages"], [/\bPA\b/, "pa"], [/\bPM\b/, "pm"], [/\b(Portée|portée)\b/, "po"],
  [/\bPuissance\b/, "puissance"], [/\b(bouclier|Bouclier)\b/, "bouclier"], [/\b(soins|Soins|Soin|soigne|Soigne)\b/, "soin"],
  [/\bFuite\b/, "fuite"], [/\b(résistances|Résistance)\b/, "res"],
];

function withIcons(text, icons) {
  let html = esc(text);
  for (const [pattern, name] of ICON_WORDS) {
    if (!icons[name]) continue;
    html = html.replace(new RegExp(pattern.source, "g"), (word) => `${icons[name]}${word}`);
  }
  return html;
}

// Effets: gabarits DofusDB (« #1{{~1~2 à }}#2 dommages Eau ») remplis avec les dés du niveau max
function effectText(effect, template, names) {
  const d1 = effect.diceNum;
  const d2 = effect.diceSide;
  let text = template;
  if (effect.effectId === 950) text = `État ${names.states[effect.value] || ""}`;
  else if (effect.effectId === 406) text = `Enlève les effets du sort ${names.spells[effect.value] || ""}`;
  else if (effect.effectId === 293 || effect.effectId === 2935) text = text.replace("#1", names.spells[d1] || "");
  text = text
    .replace(/\{\{~1~2([^}]*)\}\}/g, (all, between) => (d2 && d2 !== d1 ? between : ""))
    .replace(/\{\{~ps\}\}/g, (d2 || d1) > 1 ? "s" : "")
    .replace(/\{\{[^}]*\}\}/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/#1/g, d1 || "")
    .replace(/#2/g, d2 && d2 !== d1 ? d2 : "")
    .replace(/#3/g, effect.value || "")
    .replace(/\+ /g, "+")
    .replace(/\s+/g, " ")
    .replace(/\b(\d+) case\b/, (all, n) => (Number(n) > 1 ? `${n} cases` : all))
    .trim();
  if (effect.effectId === 432 || effect.effectId === 433) text = text.replace(/[+-](?= Taille)|[+-]$/, (sign) => `${sign}${d2 || d1}`);
  // Cible d'après le masque, seulement quand elle est sûre: pas pour les déplacements ni les auras, où le masque
  // décrit les entités qui déclenchent l'effet, et jamais « alliés » sur des dommages
  const masks = (effect.targetMask || "").split(",");
  let who = masks.includes("C") || masks.includes("c") ? (masks.length === 1 ? "lanceur" : "")
    : masks.includes("A") && !masks.includes("a") ? "ennemis" : masks.includes("a") && !masks.includes("A") ? "alliés" : "";
  if (MOVE.has(effect.effectId) || effect.effectId === 403 || effect.effectId === 404) who = "";
  if ((DAMAGE.has(effect.effectId) || STEAL.has(effect.effectId)) && who === "alliés") who = "";
  if (who) text += ` (${who})`;
  if (effect.duration > 0) text += ` · ${effect.duration} tour${effect.duration > 1 ? "s" : ""}`;
  return text;
}

const ELEMENTS = { 96: "eau", 91: "eau", 2998: "eau", 97: "terre", 92: "terre", 98: "air", 93: "air", 99: "feu", 94: "feu" };
const DAMAGE = new Set([89, 96, 97, 98, 99, 1092, 2822]);
const STEAL = new Set([91, 92, 93, 94, 2828]);
const HEAL = new Set([1109, 2998, 3002]);
const MOVE = new Set([4, 5, 6, 8, 1041, 1042, 1100, 1104, 1105, 1106, 2184]);
const MALUS = new Set([1079, 776, 1159, 1075]);
const SHIELD = new Set([1020, 1076, 2872]);
const BOOST = new Set([111, 115, 138, 293, 2935, 752, 1078]);

function classify(level) {
  const ids = new Set(level.effects.filter((e) => e.visibleInTooltip).map((e) => e.effectId));
  const has = (set) => [...ids].some((id) => set.has(id));
  const tags = [];
  if (has(DAMAGE)) tags.push("degats");
  if (has(STEAL)) tags.push("vol");
  if (has(HEAL)) tags.push("soin");
  if (has(MALUS)) tags.push("retrait");
  if (has(MOVE)) tags.push("placement");
  if (has(SHIELD)) tags.push("protection");
  if (has(BOOST) || ids.has(432) || ids.has(433)) tags.push("boost");
  const element = [...ids].map((id) => ELEMENTS[id]).find(Boolean) || "aucun";
  const category = tags.includes("degats") || tags.includes("vol") ? "attaque"
    : tags.includes("soin") ? "soin" : tags.includes("protection") ? "protection"
      : tags.includes("placement") || tags.includes("retrait") ? "controle" : "boost";
  const zone = level.effects.some((e) => e.visibleInTooltip && e.zoneDescr && e.zoneDescr.shape !== 80);
  const po = level.range <= 1 ? "melee" : level.range <= 5 ? "courte" : "longue";
  return { tags, element, category, forme: zone ? "zone" : "mono", po };
}

const LABELS = { eau: "Eau", terre: "Terre", air: "Air", feu: "Feu", aucun: "Sans élément", degats: "Dégâts", vol: "Vol de vie", soin: "Soin", retrait: "Retrait / malus", placement: "Placement", protection: "Protection", boost: "Boost", zone: "Zone", mono: "Mono-cible" };
const CATEGORIES = [["attaque", "Attaque"], ["controle", "Contrôle"], ["soin", "Soin"], ["protection", "Protection"], ["boost", "Boost"]];

async function main() {
  const template = fs.readFileSync(TEMPLATE, "utf8");
  const icons = iconSpans();

  const variants = (await get(`${API}/spell-variants?breedId=${BREED}&$limit=50&lang=fr`)).data.sort((a, b) => a.id - b.id);
  const spells = variants.flatMap((variant) => variant.spells.map((spell, index) => ({
    spell, base: index === 0, twin: variant.spells[1 - index].name.fr,
  })));
  const levels = new Map((await getAll("spell-levels", spells.map(({ spell }) => spell.spellLevels.at(-1)))).map((l) => [l.spellId, l]));
  const effectIds = [...new Set([...levels.values()].flatMap((l) => l.effects.filter((e) => e.visibleInTooltip).map((e) => e.effectId)))];
  const effects = new Map((await getAll("effects", effectIds)).map((e) => [e.id, e]));
  const stateIds = [...new Set([...levels.values()].flatMap((l) => l.effects.filter((e) => e.effectId === 950).map((e) => e.value)))];
  const names = {
    states: Object.fromEntries((await getAll("spell-states", stateIds)).map((s) => [s.id, s.name.fr])),
    spells: Object.fromEntries(spells.map(({ spell }) => [spell.id, spell.name.fr])),
  };

  // Icônes des sorts, intégrées comme dans les autres fiches (la fiche reste un seul fichier)
  const icon = {};
  for (const { spell } of spells) {
    icon[spell.name.fr] = `data:image/png;base64,${(await get(spell.img, true)).toString("base64")}`;
    await sleep(300);
  }
  const sp = (name, label = name) => `<span class="sp"><img class="sp-ic" src="${icon[name]}" alt="">${esc(label)}</span>`;

  // Carte d'un sort du grimoire, au format des autres fiches
  function card({ spell, base, twin }) {
    const level = levels.get(spell.id);
    const info = classify(level);
    const name = spell.name.fr;
    const chips = [`<span class="chip-k pa">${level.apCost} PA</span>`];
    const range = level.minRange === level.range ? `PO ${level.range}` : `PO ${level.minRange}–${level.range}`;
    chips.push(`<span class="chip-k">${range}${level.rangeCanBeBoosted ? ' <i title="portée modifiable">±</i>' : ""}</span>`);
    if (!level.castTestLos) chips.push('<span class="chip-k">sans ligne de vue</span>');
    if (level.castInLine) chips.push('<span class="chip-k">en ligne</span>');
    if (level.castInDiagonal) chips.push('<span class="chip-k">en diagonale</span>');
    if (level.maxCastPerTurn) chips.push(`<span class="chip-k">${level.maxCastPerTurn}/tour</span>`);
    if (level.maxCastPerTarget) chips.push(`<span class="chip-k">${level.maxCastPerTarget}/cible</span>`);
    if (level.minCastInterval) chips.push(`<span class="chip-k">relance ${level.minCastInterval}</span>`);
    const description = (spell.description?.fr || "").split(/\n+/).map((line) => withIcons(line.trim(), icons)).filter(Boolean).join("<br>");
    const lines = [...new Set(level.effects.filter((e) => e.visibleInTooltip && effects.has(e.effectId))
      .map((e) => effectText(e, effects.get(e.effectId).description.fr, names)).filter(Boolean))];
    const fx = lines.length ? `<ul class="spc-fx">${lines.map((line) => `<li>${withIcons(line, icons)}</li>`).join("")}</ul>` : "";
    const tagButtons = [["el", info.element], ...info.tags.map((t) => ["tag", t]), ["forme", info.forme]]
      .map(([g, v]) => `<button type="button" class="spc-tagf" data-g="${g}" data-v="${v}">${LABELS[v]}</button>`).join("");
    const twinLabel = base ? "Variante : " : "Variante de ";
    return {
      category: info.category,
      html: `<article id="sort-${slugify(name)}" class="spc el-${info.element}" data-nom="${esc(name)}" data-el="${info.element}" data-tags="${info.tags.join(" ")}"
      data-po="${info.po}" data-forme="${info.forme}" data-type="${base ? "base" : "variante"}">
    <header><img class="spc-ic" src="${icon[name]}" alt=""><div><h3>${esc(name)}${base ? "" : ' <span class="spc-tag">Variante</span>'}</h3><div class="spc-meta">${chips.join("")}</div></div></header>
    <p class="spc-desc">${description}</p>
    ${fx}
    <footer class="spc-foot"><div class="spc-tags">${tagButtons}</div><button type="button" class="spc-jumeau" data-nom="${esc(twin)}">${twinLabel}${sp(twin)}</button></footer>
  </article>`,
    };
  }

  const cards = spells.map(card);
  const grimoire = CATEGORIES.map(([id, label]) => {
    const list = cards.filter((c) => c.category === id);
    if (!list.length) return "";
    return `
      <div class="g-group" data-cat="${id}">
        <h3 class="g-cat">${label} <span class="g-n"></span></h3>
        <div class="g-grid">${list.map((c) => c.html).join("")}</div>
      </div>`;
  }).join("");

  // Morceaux repris tels quels du gabarit: <head> (style), barre de filtres et script du grimoire
  const head = template.slice(0, template.indexOf("<body>")).replace(/<title>[^<]*<\/title>/, "<title>Récap Bellaphone</title>");
  const filters = template.slice(template.indexOf('<div class="gf-sentinel"></div>'), template.indexOf('<div class="grimoire">'));
  const script = template.slice(template.indexOf('<p class="g-empty" hidden>'), template.indexOf("</script></section>") + "</script>".length);
  const pictos = template.match(/<div class="pictos">.*?<\/div>/)[0];
  const today = new Date().toLocaleDateString("fr-FR");

  const sections = [
    `<section id="la-bellaura" class="section  section-flux"><div class="section-head"><h2>La Bellaura</h2><span class="sub">L'aura autour de toi : alliés renforcés, ennemis affaiblis, et beaucoup de sorts plus forts dedans</span></div>
    <div class="schema"><div class="flux"><div class="flux-step"><span class="flux-ic" style="background:#2B5E86"><svg viewBox="0 0 24 24" class="s"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/></svg></span>
          <div><b>1. Régler la taille</b><small>l'agrandir ou la réduire pour le tour</small></div></div><span class="flux-arrow">→</span><div class="flux-step"><span class="flux-ic" style="background:#7A3B8F"><svg viewBox="0 0 24 24" class="s"><path d="M5 12h14M12 5l7 7-7 7"/></svg></span>
          <div><b>2. Ramener les cibles dedans</b><small>attirances, téléportations, Sérénade</small></div></div><span class="flux-arrow">→</span><div class="flux-step hot"><span class="flux-ic" style="background:var(--accent)"><svg viewBox="0 0 24 24" class="s"><path d="M4 20 16 8M14 4h6v6"/></svg></span>
          <div><b>3. Frapper dans la Bellaura</b><small>sorts qui touchent tous les ennemis dedans</small></div></div></div>
    <div>
      <ul class="regles"><li><span class="cond">Bellaura</span> → les alliés proches sont renforcés, les ennemis affaiblis ; les effets dépendent de la lignée draconique choisie</li><li><span class="cond">Lignée draconique</span> → la faire évoluer débloque le sort ultime associé</li><li><span class="cond">${sp("Discorde")} / ${sp("Concorde")}</span> → donnent la Bellaura à une autre entité (elle revient au tour suivant ou si la cible meurt)</li><li><span class="cond">${sp("Extension du Territoire")}</span> → la Bellaura couvre tout le terrain jusqu'au tour suivant</li><li><span class="cond">${sp("Ovation")}</span> → applique les effets de la Bellaura à son porteur pour chaque entité dedans</li><li><span class="cond">${sp("Ouroboros")}</span> → désenvoûte tout ce qui est dans la Bellaura et la désactive, avec un seuil de vie qui donne de la Vitalité</li></ul>
    </div></div></section>`,
    `<section id="taille-de-la-bellaura" class="section  section-tableau"><div class="section-head"><h2>Taille de la Bellaura</h2><span class="sub">Elle reprend sa taille au tour suivant</span></div>
    <div class="tableau"><table>
      <thead><tr><th class="sort-col">Effet</th><th>Sorts</th><th>Ce que ça change</th></tr></thead>
      <tbody>
        <tr><th><h3>L'agrandir</h3><div class="note">pour le tour</div></th><td>${sp("Expiration")} (1 PA), ${sp("Barkhane")}, ${sp("Jusant")}, ${sp("Ziggourat")}, ${sp("Marteau Brasillant")}</td><td>plus d'alliés et d'ennemis dedans ; zones de ${sp("Barkhane")}, ${sp("Puits des Âmes")}, ${sp("Colonne de Lumière")} et ${sp("Poing du Dragon")} plus grandes</td></tr>
        <tr><th><h3>La réduire</h3><div class="note">pour le tour</div></th><td>${sp("Inspiration")} (+Puissance), ${sp("Recueillement")} (soin), ${sp("Tertre Enseveli")}, ${sp("Brasier")}</td><td>${sp("Pyrolyse")} frappe plus fort ; ${sp("Tertre Enseveli")} et ${sp("Ziggourat")} coûtent moins cher (2 / 3 / 4 PA selon la taille)</td></tr>
        <tr><th><h3>Tout le terrain</h3></th><td>${sp("Extension du Territoire")}</td><td>tous les sorts « dans la Bellaura » touchent la carte entière</td></tr>
        <tr><th><h3>Portée liée à la taille</h3></th><td>${sp("Foulée Rubiconde")}, ${sp("Queue de Poisson")}, ${sp("Plongeon")}</td><td>leur portée grandit avec la Bellaura</td></tr>
      </tbody>
    </table></div></section>`,
    `<section id="sorts-de-bellaura" class="section  section-tableau-elements"><div class="section-head"><h2>Sorts de Bellaura</h2><span class="sub">Par élément : ce qui touche toute la Bellaura, et ce qui gagne un bonus si la cible est dedans</span></div>
    <div class="tableau"><table>
      <thead><tr><th class="sort-col">Sort</th><th class="eau">Eau</th><th class="terre">Terre</th><th class="air">Air</th><th class="feu">Feu</th></tr></thead>
      <tbody>
        <tr><th><h3>Toute la Bellaura</h3><div class="note">tous les ennemis dedans, non dégressif</div></th><td>${sp("Jusant")} (repousse), ${sp("Trombe Marine")} (TP symétrique)</td><td>${sp("Tertre Enseveli")} (vol, attire au bord), ${sp("Ziggourat")} (repousse au bord)</td><td>—</td><td>${sp("Pyrolyse")} (vol, plus fort si petite)</td></tr>
        <tr><th><h3>Bonus si la cible est dedans</h3></th><td>${sp("Chant des Sirènes")} : repousse dedans, attire dehors</td><td>${sp("Réminiscence")} : +PA pour toi</td><td>${sp("Zéphyr")} : bouclier pour toi</td><td>${sp("Feu Sacré")} : +Puissance pour toi</td></tr>
        <tr><th><h3>Zone + Bellaura</h3><div class="note">effet en plus sur les cibles dans les deux</div></th><td>${sp("Lance Azur")} : dommages en plus</td><td>${sp("Hache d'Ambre")} : retire des PA</td><td>${sp("Lames de Vent")} : TP symétrique</td><td>${sp("Marteau Brasillant")} : soins reçus réduits</td></tr>
        <tr><th><h3>Placement</h3></th><td>${sp("Plongeon")} (échange), ${sp("Queue de Poisson")} (TP symétrique)</td><td>${sp("Djebel")} (attire), ${sp("Frappe du Dragon")} (TP dedans, attire dehors)</td><td>${sp("Sirocco")} (rapproche), ${sp("Horion")} (TP et attire)</td><td>${sp("Foulée Rubiconde")}, ${sp("Poing du Dragon")} (TP)</td></tr>
      </tbody>
    </table></div></section>`,
    `<section id="deplacer" class="section demi section-regles"><div class="section-head"><h2>Déplacer les alliés et les ennemis</h2></div>
    <div>
      <ul class="regles"><li><span class="cond">${sp("Puits des Âmes")}</span> → téléporte les alliés de la zone dans la Bellaura</li><li><span class="cond">${sp("Colonne de Lumière")}</span> → téléporte tous les alliés de la Bellaura vers la zone ciblée</li><li><span class="cond">${sp("Sérénade")}</span> → la cible te suit quand tu bouges : tu la gardes dans ta Bellaura</li><li><span class="cond">${sp("Aubade")}</span> → repousse les ennemis qui entrent dans la Bellaura (2 fois par ennemi et par tour)</li><li><span class="cond">${sp("Chant Funèbre")}</span> → érode et attire vers la case ciblée</li></ul>
    </div></section>`,
    `<section id="soutien" class="section demi section-regles"><div class="section-head"><h2>Soutien</h2></div>
    <div>
      <ul class="regles"><li><span class="cond">${sp("Feu Blanc")}</span> → soigne, et soigne encore au tour suivant si la cible était dans la Bellaura</li><li><span class="cond">${sp("Chœur Cristallin")}</span> → soigne les alliés et frappe les ennemis en zone, plus fort selon qui est dans la Bellaura</li><li><span class="cond">${sp("Réminiscence")} / ${sp("Feu Sacré")} / ${sp("Zéphyr")}</span> → sur un allié : +PA, +Puissance ou bouclier</li><li><span class="cond">${sp("Chant Majestueux")}</span> → désenvoûte les alliés et augmente leurs résistances</li><li><span class="cond">${sp("Khamsin")}</span> → bouclier qui rebondit tant qu'il touche des entités dans la Bellaura</li></ul>
    </div></section>`,
  ];

  const toc = [["la-bellaura", "La Bellaura"], ["taille-de-la-bellaura", "Taille de la Bellaura"], ["sorts-de-bellaura", "Sorts de Bellaura"], ["deplacer", "Déplacer"], ["soutien", "Soutien"], ["tous-les-sorts", "Tous les sorts"]];
  const html = `${head}<body>
<nav class="topnav">
    <a class="nav-menu" href="../classes.html" target="_top">← Classes</a>
    <div class="nav-toc">${toc.map(([id, label]) => `<a href="#${id}">${label}</a>`).join("")}</div>
    <div class="nav-pn"><a href="forgelance.html" title="Classe précédente">‹ Forgelance</a><a href="feca.html" title="Classe suivante">Féca ›</a></div>
  </nav>
<main class="page">
  <header class="header">
    <div>
      <div class="kicker">Porteur de Bellaura · Fiche mémo</div>
      <h1 class="title">Récap Bellaphone</h1>
    </div>
    <div class="header-side">
      ${pictos}
      <div class="credit">Données DofusDB · descriptions et effets des sorts</div>
    </div>
  </header>
  <div class="sections">
${sections.join("\n")}
<section id="tous-les-sorts" class="section  section-grimoire"><div class="section-head"><h2>Tous les sorts</h2><span class="sub">Rangés par catégorie · clique sur les filtres · valeurs au rang max</span></div>
      ${filters}<div class="grimoire">${grimoire}
      </div>${script}</section>
  </div>
  <footer class="footer"><span>Sources : DofusDB</span><span>Généré le ${today}</span></footer>
</main>
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, "classes", "bellaphone.html"), html);
  console.log(`classes/bellaphone.html : ${cards.length} sorts`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
