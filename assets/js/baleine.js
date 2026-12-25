// Page « Ventre de la Baleine »: condition et sorts de chaque Krobe, puis le Protozorreur (données dans data/baleine.json).
(async function () {
  const { el, image, line, mobCard, bossRow, load } = window.Donjon;
  const list = document.getElementById("dj-mobs");
  const data = await load("data/baleine.json", list);
  if (!data) return;

  const resetLine = (text) => line("Retour à zéro", text, "danger");
  list.append(...data.mobs.map((mob) => mobCard(mob, [resetLine(mob.reset)])));

  const { boss } = data;
  document.getElementById("dj-boss-portrait").replaceChildren(image(boss.image, "dj-boss-img", 180));
  document.getElementById("dj-boss-steps").replaceChildren(...boss.steps.map((step) => el("li", "", step)));
  document.getElementById("dj-boss-reset").replaceChildren(resetLine(boss.reset));
  const columns = [["normal", "Hors Infection"], ["infected", "En Infection"]];
  document.getElementById("dj-boss-spells").replaceChildren(...boss.spells.map((spell) => bossRow(spell, columns)));
})();
