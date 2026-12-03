// ╔══════════════════════════════════════════════════════════╗
// ║  ✏️  ALL LEVELS, in order. The picker is built from this. ║
// ╚══════════════════════════════════════════════════════════╝
// opensAt:  "YYYY-MM-DDTHH:MM" in HER local time, or null = open now.
//           Until then the level shows a countdown instead of the game.
//           (Add ?preview to the level's URL to peek at it anyway.)
// isNew:    shows a wiggly "new!" tag until it's solved.
// comingSoon: a locked teaser card with no page yet.
// solvedOn: for a level she finished before progress was saved on her
//           phone: counts it as solved on that date ("YYYY-MM-DD").
//           answer: its word, so the secret message can show it.
// ✏️ How every note is signed (cards, saved pictures, keepsake box).
window.SIGNOFF = "with all my love, christine";

window.LEVELS = [
  { id: "level-1", path: "level-1/", icon: "💌", name: "surprise!",     tint: "#EDE9FE", opensAt: null,
    solvedOn: "2026-07-01", answer: "YOURS" },
  { id: "level-2", path: "level-2/", icon: "🎂", name: "happy bday bip!!!", tint: "#FFE3EE", opensAt: null, isNew: true },
  { id: "level-3", icon: "🔒", name: "coming soon…", comingSoon: true },
];

// The secret message: every level's answer is one word of it.
// Strings are fixed words; { level: "..." } is that level's answer
// (shown as blank tiles until it's solved). Reword this once you've
// picked level 3's answer so the full sentence reads nicely.
window.SECRET_MESSAGE = [
  "you're my", { level: "level-2" },
  "and i'm all", { level: "level-1" },
];

// ── helpers shared by the picker and the level pages ──────
window.levelProgress = function () {
  let p = {};
  try { p = JSON.parse(localStorage.getItem("wordle-levels")) || {}; } catch {}
  (window.LEVELS || []).forEach(lv => {
    // noon, so the date can't slip to the day before in any timezone
    if (lv.solvedOn && !p._startedOver && !p[lv.id]?.solved)
      p[lv.id] = { solved: true, at: `${lv.solvedOn}T12:00:00`, word: lv.answer };
  });
  return p;
};
// "start over": forget every solve, note and secret word on this device
// (levels marked solvedOn count as unsolved too, so she can earn them again).
window.startOver = function () {
  try { localStorage.setItem("wordle-levels", JSON.stringify({ _startedOver: new Date().toISOString() })); } catch {}
};
window.levelOpensIn = function (lv) {
  if (!lv || !lv.opensAt) return 0;
  return Math.max(0, new Date(lv.opensAt).getTime() - Date.now());
};
window.formatCountdown = function (ms, long) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600),
        m = Math.floor(s % 3600 / 60), sec = s % 60;
  if (!long) return d > 0 ? `${d} day${d > 1 ? "s" : ""}` : h > 0 ? `${h} hr${h > 1 ? "s" : ""}` : `${Math.max(m, 1)} min`;
  const pad = n => String(n).padStart(2, "0");
  return [{ v: d, u: "days" }, { v: pad(h), u: "hrs" }, { v: pad(m), u: "min" }, { v: pad(sec), u: "sec" }];
};
