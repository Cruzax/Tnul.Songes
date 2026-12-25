// Éléments communs aux pages de donjon (baleine.html, vortex.html). Style dans assets/css/donjon.css.
window.Donjon = (function () {
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const image = (src, className, size) => {
    const node = el("img", className);
    node.src = src;
    node.alt = "";
    node.width = size;
    node.height = size;
    return node;
  };

  // Icône, nom et portée d'un sort
  function spellHead(spell) {
    const head = el("div", "dj-spell");
    const text = el("div");
    text.append(el("strong", "", spell.name), el("small", "", spell.cast));
    head.append(image(`assets/images/spells/sort_${spell.icon}.png`, "dj-spell-ic", 32), text);
    return head;
  }

  // Ligne « Étiquette  texte ». tone: "danger" ou "accent"
  function line(label, text, tone) {
    const node = el("p", `dj-line is-${tone}`);
    node.append(el("span", "", label), text);
    return node;
  }

  // Une ligne par monstre: portrait, règle (consigne, lignes, conseil), sorts
  function mobCard(mob, lines) {
    const card = el("article", "dj-mob");
    const id = el("div", "dj-id");
    id.append(image(mob.image, "dj-portrait", 96), el("h3", "dj-name", mob.name));

    const rule = el("div", "dj-rule");
    rule.append(el("p", "dj-hold", mob.hold), ...lines, el("p", "dj-tip", mob.tip));

    const spells = el("ul", "dj-spells");
    mob.spells.forEach((spell) => {
      const item = el("li");
      item.append(spellHead(spell), el("p", "dj-spell-text", spell.text));
      spells.appendChild(item);
    });
    card.append(id, rule, spells);
    return card;
  }

  // Tableau des sorts du boss: columns = [[clé, titre de colonne], ...]
  function bossRow(spell, columns) {
    const row = el("tr");
    const name = el("th");
    name.scope = "row";
    name.append(spellHead(spell));
    if (spell.text) name.append(el("p", "dj-spell-text", spell.text));
    row.append(name, ...columns.map(([key, label]) => {
      const cell = el("td", "", spell[key]);
      cell.dataset.label = label;
      return cell;
    }));
    return row;
  }

  // Charge un JSON; en cas d'échec, l'écrit dans la page et renvoie null
  async function load(path, target) {
    try {
      const response = await fetch(path);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      target.textContent = "Impossible de charger les monstres.";
      console.error("Erreur de chargement:", error.message);
      return null;
    }
  }

  return { el, image, line, mobCard, bossRow, load };
})();
