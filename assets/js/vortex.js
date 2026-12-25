// Page « Œil de Vortex »: planning des heures, vagues, monstres et boss (données dans data/vortex.json).
(async function () {
  const { el, image, line, mobCard, bossRow, load } = window.Donjon;
  const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  const $ = (id) => document.getElementById(id);

  const list = $("dj-mobs");
  const data = await load("data/vortex.json", list);
  if (!data) return;

  const state = { players: 4, shift: 0, hour: 0 }; // hour: 1 à 12, 0 = aucune heure choisie

  // L'Auroraire part de XII et avance d'une heure au début du tour de chaque perso:
  // le perso 1 joue donc à l'heure I au tour 1
  const hourAt = (turn, perso) => (((turn - 1) * state.players + perso - 1 + state.shift) % 12) + 1;
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);

  function pick(hour) {
    state.hour = state.hour === hour ? 0 : hour;
    render();
  }

  const hourClass = (hour) => `${data.hours[hour - 1].avoid ? " is-avoid" : ""}${state.hour === hour ? " is-picked" : ""}`;

  function renderHours() {
    $("vx-hours").replaceChildren(...data.hours.map((entry, index) => {
      const hour = index + 1;
      const tile = el("button", `vx-hour${hourClass(hour)}`);
      tile.type = "button";
      tile.dataset.hour = hour;
      tile.setAttribute("aria-pressed", String(state.hour === hour));
      tile.append(el("strong", "", ROMAN[index]), el("span", "", entry.bonus));
      return tile;
    }));
  }

  // Une ligne par tour jusqu'à ce que les heures se répètent à l'identique
  function renderPlan() {
    const period = 12 / gcd(12, state.players);
    const head = el("tr");
    const corner = el("th", "", "Tours");
    corner.scope = "col";
    head.append(corner);
    for (let perso = 1; perso <= state.players; perso += 1) {
      const cell = el("th");
      cell.scope = "col";
      cell.append(el("span", "vx-perso", "Perso "), String(perso));
      head.append(cell);
    }
    $("vx-plan-head").replaceChildren(head);

    const rows = [];
    for (let turn = 1; turn <= period; turn += 1) {
      const row = el("tr");
      const label = el("th", "", `${turn}, ${turn + period}, ${turn + 2 * period}…`);
      label.scope = "row";
      row.append(label);
      for (let perso = 1; perso <= state.players; perso += 1) {
        const hour = hourAt(turn, perso);
        const cell = el("td");
        const button = el("button", `vx-cell${hourClass(hour)}`, ROMAN[hour - 1]);
        button.type = "button";
        button.dataset.hour = hour;
        button.setAttribute("aria-label", `Perso ${perso}, tour ${turn} : heure ${hour}`);
        cell.append(button);
        row.append(cell);
      }
      rows.push(row);
    }
    $("vx-plan-body").replaceChildren(...rows);

    $("vx-period").textContent = `Un même perso retrouve la même heure tous les ${period} tours.`;
    const picked = state.hour && data.hours[state.hour - 1];
    $("vx-picked").textContent = picked
      ? `Heure ${ROMAN[state.hour - 1]} : ${picked.bonus}. Tuez puis retuez sur les cases en bleu.`
      : "Cliquez une heure pour voir qui peut tuer, puis retuer, à ce moment-là.";
  }

  function renderWaves() {
    const count = Math.max(4, state.players);
    const portraits = new Map(data.mobs.map((mob) => [mob.name, mob.image]));
    portraits.set("Vortex", data.boss.image);
    $("vx-waves").replaceChildren(...data.waves.map((wave, index) => {
      const item = el("li", "vx-wave");
      const head = el("p", "vx-wave-head", `Vague ${index + 1}`);
      head.append(el("small", "", index ? `tour ${index * 5 + 1} au plus tard` : "au départ"));
      const mobs = el("ul");
      const totals = new Map();
      wave.slice(0, count).forEach((name) => totals.set(name, (totals.get(name) || 0) + 1));
      totals.forEach((total, name) => {
        const row = el("li");
        row.append(image(portraits.get(name), "vx-mini", 28), el("span", "", name));
        if (total > 1) row.append(el("b", "", `x${total}`));
        mobs.append(row);
      });
      item.append(head, mobs);
      return item;
    }));
  }

  function render() {
    document.querySelectorAll("#vx-players button").forEach((button) => {
      button.setAttribute("aria-pressed", String(Number(button.value) === state.players));
    });
    $("vx-shift").textContent = `+${state.shift}`;
    renderHours();
    renderPlan();
    renderWaves();
  }

  for (let count = 1; count <= 8; count += 1) {
    const button = el("button", "", String(count));
    button.type = "button";
    button.value = count;
    $("vx-players").append(button);
  }
  $("vx-players").addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    state.players = Number(button.value);
    render();
  });
  $("vx-shift-less").addEventListener("click", () => { state.shift = (state.shift + 11) % 12; render(); });
  $("vx-shift-more").addEventListener("click", () => { state.shift = (state.shift + 1) % 12; render(); });

  // Les boutons d'heure sont recréés à chaque rendu: on redonne le focus à celui qui vient d'être cliqué
  $("vx-hours").addEventListener("click", (event) => {
    const button = event.target.closest("[data-hour]");
    if (!button) return;
    pick(Number(button.dataset.hour));
    $("vx-hours").querySelector(`[data-hour="${button.dataset.hour}"]`).focus();
  });
  $("vx-plan-body").addEventListener("click", (event) => {
    const button = event.target.closest("[data-hour]");
    if (!button) return;
    const index = [...$("vx-plan-body").querySelectorAll("[data-hour]")].indexOf(button);
    pick(Number(button.dataset.hour));
    $("vx-plan-body").querySelectorAll("[data-hour]")[index].focus();
  });
  render();

  list.append(...data.mobs.map((mob) => mobCard(mob, [line("Faible", mob.weak, "accent"), line("Son glyphe", mob.glyph, "accent")])));

  const { boss } = data;
  $("dj-boss-portrait").replaceChildren(image(boss.image, "dj-boss-img", 180));
  $("dj-boss-steps").replaceChildren(...boss.steps.map((step) => el("li", "", step)));
  const columns = [["phase1", "Tant qu'il est invulnérable"], ["phase2", "Quand il est attaquable"]];
  $("dj-boss-spells").replaceChildren(...boss.spells.map((spell) => bossRow(spell, columns)));
})();
