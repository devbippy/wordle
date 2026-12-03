// ─────────────────────────────────────────────────────────
// Shared wordle engine. Each level page sets `window.LEVEL`
// (word, letter, names, theme bits) before loading this file.
// ─────────────────────────────────────────────────────────
(function () {
const L = window.LEVEL;
const WORD = L.word.toUpperCase();
const letter = L.letter.trim().replaceAll("[her]", L.toName);
const signoff = L.signoff || window.SIGNOFF || `with all my love, ${L.fromName}`;
const STORE_KEY = "wordle-levels";

// ── Progress (remembered on this device) ──────────────────
function loadProgress() {
  if (window.levelProgress) return levelProgress();   // includes solvedOn levels
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; }
}
const META = (window.LEVELS || []).find(l => l.id === L.id) || {};
// The note's title is the level's name from shared/levels.js
const noteTitle = META.name || L.keepTitle || "a little note for you";
document.querySelectorAll(".letter-h").forEach(h => { h.textContent = noteTitle; });
function markSolved() {
  const p = loadProgress();
  // Keep the note itself too, so the picker's keepsake box can show it.
  p[L.id] = {
    solved: true, at: p[L.id]?.at || new Date().toISOString(),
    word: WORD, letter, signoff,
    name: META.name || L.levelLabel || L.id, icon: L.icon || META.icon || "💌",
  };
  try { localStorage.setItem(STORE_KEY, JSON.stringify(p)); } catch {}
}

const ROWS = 6, COLS = 5;
const HINTS = L.hints || [];
const HINTS_AFTER = 2;   // wrong guesses before the stickers start giving hints
let crow = 0, ccol = 0, cguess = [], over = false, revealing = false;
const tileEls = [], keyEls = {};

// ── Build grid ────────────────────────────────────────────
const gridEl = document.getElementById("grid");
for (let r = 0; r < ROWS; r++) {
  const rowEl = document.createElement("div");
  rowEl.className = "row"; rowEl.id = `row-${r}`;
  tileEls[r] = [];
  for (let c = 0; c < COLS; c++) {
    const t = document.createElement("div");
    t.className = "tile"; t.id = `t-${r}-${c}`;
    rowEl.appendChild(t); tileEls[r][c] = t;
  }
  gridEl.appendChild(rowEl);
}

// ── Build keyboard ────────────────────────────────────────
const KB_ROWS = [
  ["Q","W","E","R","T","Y","U","I","O","P"],
  ["A","S","D","F","G","H","J","K","L"],
  ["ENTER","Z","X","C","V","B","N","M","⌫"],
];
const kbEl = document.getElementById("keyboard");
KB_ROWS.forEach(keys => {
  const row = document.createElement("div"); row.className = "kb-row";
  keys.forEach(k => {
    const btn = document.createElement("button");
    btn.className = "key" + (k.length > 1 ? " wide" : "");
    btn.textContent = k; btn.setAttribute("data-key", k);
    btn.addEventListener("click", () => { onKey(k); btn.blur(); });
    keyEls[k] = btn; row.appendChild(btn);
  });
  kbEl.appendChild(row);
});

// ── Physical keyboard ─────────────────────────────────────
document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (document.getElementById("overlay").classList.contains("show")) {
    if (e.key === "Escape") closeLetter();
    return;
  }
  if (e.key === "Enter") { e.preventDefault(); onKey("ENTER"); }
  else if (e.key === "Backspace") onKey("⌫");
  else if (/^[a-zA-Z]$/.test(e.key)) onKey(e.key.toUpperCase());
});

// ── Input handler ─────────────────────────────────────────
function onKey(k) {
  if (over || revealing) return;
  if (k === "⌫") {
    if (ccol > 0) {
      ccol--; cguess.pop();
      const t = tileEls[crow][ccol];
      t.textContent = ""; t.removeAttribute("data-l");
    }
    return;
  }
  if (k === "ENTER") { submit(); return; }
  if (/^[A-Z]$/.test(k) && ccol < COLS) {
    const t = tileEls[crow][ccol];
    t.textContent = k; t.setAttribute("data-l", k);
    t.classList.remove("pop"); void t.offsetWidth; t.classList.add("pop");
    cguess.push(k); ccol++;
  }
}

// ── Submit ────────────────────────────────────────────────
function submit() {
  if (ccol < COLS) { toast("Not enough letters! 🥺"); shake(crow); return; }
  tileEls[crow].forEach(t => t.classList.remove("pop"));
  const guess  = cguess.join("");
  const result = evaluate(guess);
  revealRow(crow, result, () => {
    syncKeys(guess, result);
    if (result.every(r => r === "correct")) {
      over = true;
      markSolved();
      document.getElementById("again-btn").classList.add("show");
      bounce(crow);
      setDance(true);
      setTimeout(() => {
        if (L.cake) showCake(); else { launchConfetti(); showLetter(); }
      }, 900);
      return;
    }
    crow++; ccol = 0; cguess = [];
    if (crow === HINTS_AFTER && HINTS.length && crow < ROWS)
      setTimeout(() => toast("psst… tap bippy or nailong for a hint 👀", 3200), 300);
    if (crow >= ROWS) {
      over = true;
      setTimeout(() => toast(`The word was "${WORD}" 🥺  Tap to try again`, 3200), 200);
      setTimeout(reset, 3800);
    }
  });
}

// ── Evaluate ──────────────────────────────────────────────
function evaluate(guess) {
  const res  = Array(COLS).fill("absent");
  const pool = WORD.split("");
  guess.split("").forEach((ch, i) => {
    if (ch === pool[i]) { res[i] = "correct"; pool[i] = null; }
  });
  guess.split("").forEach((ch, i) => {
    if (res[i] === "correct") return;
    const j = pool.indexOf(ch);
    if (j !== -1) { res[i] = "present"; pool[j] = null; }
  });
  return res;
}

// ── Reveal row (setTimeout-driven flip) ───────────────────
function revealRow(row, result, done) {
  revealing = true;
  const STEP = 310, HALF = 175;
  tileEls[row].forEach((tile, i) => {
    setTimeout(() => {
      tile.style.transition = `transform ${HALF}ms ease`;
      tile.style.transform  = "scaleY(0)";
      setTimeout(() => {
        tile.classList.add(result[i]);
        tile.style.transform = "scaleY(1)";
        setTimeout(() => {
          tile.style.transition = "";
          tile.style.transform  = "";
          if (i === COLS - 1) { revealing = false; setTimeout(done, 60); }
        }, HALF + 30);
      }, HALF);
    }, i * STEP);
  });
}

function bounce(row) {
  tileEls[row].forEach((t, i) => {
    setTimeout(() => {
      t.classList.add("wbounce");
      t.addEventListener("animationend", () => t.classList.remove("wbounce"), { once: true });
    }, i * 90);
  });
}

const PRIO = { correct: 3, present: 2, absent: 1 };
function syncKeys(guess, result) {
  guess.split("").forEach((ch, i) => {
    const btn = keyEls[ch]; if (!btn) return;
    const cur = btn.dataset.state || "";
    if ((PRIO[result[i]] || 0) > (PRIO[cur] || 0)) {
      if (cur) btn.classList.remove(cur);
      btn.classList.add(result[i]);
      btn.dataset.state = result[i];
    }
  });
}

function shake(row) {
  const el = document.getElementById(`row-${row}`);
  el.classList.add("shake");
  el.addEventListener("animationend", () => el.classList.remove("shake"), { once: true });
}

let _tt;
function toast(msg, dur = 1700) {
  const el = document.getElementById("toast");
  el.textContent = msg; el.classList.add("show");
  clearTimeout(_tt); _tt = setTimeout(() => el.classList.remove("show"), dur);
}

function setDance(on) {
  document.querySelectorAll(".bippy-svg, .nailong-svg")
    .forEach(el => el.classList.toggle("dance", on));
}

// ── Confetti ──────────────────────────────────────────────
function launchConfetti() {
  const c  = document.getElementById("confetti");
  const em = L.confetti || ["💜","🌸","✨","💫","🐉","💕","🎀","🌷","⭐","🫧","🪄"];
  for (let i = 0; i < 65; i++) {
    const p = document.createElement("div"); p.className = "conf-piece";
    p.textContent = em[~~(Math.random() * em.length)];
    p.style.cssText = `left:${Math.random()*100}vw;font-size:${13+Math.random()*18}px;animation-duration:${2+Math.random()*2.5}s;animation-delay:${Math.random()*0.9}s;`;
    c.appendChild(p);
    p.addEventListener("animationend", () => p.remove());
  }
}

// ── Letter ────────────────────────────────────────────────
let keepsakeBlob = null;
function showLetter() {
  document.getElementById("letter-body").textContent = letter;
  document.getElementById("letter-sign").textContent = signoff;
  document.getElementById("overlay").classList.add("show");
  document.getElementById("reread-btn").classList.add("show");
  // Render the keepsake image ahead of time, so the button can share it
  // instantly (iOS only allows sharing straight from a tap).
  if (!keepsakeBlob) renderKeepsake().then(b => { keepsakeBlob = b; }).catch(() => {});
}
function closeLetter() {
  document.getElementById("overlay").classList.remove("show");
}

// ── "keep this forever" → save the note as a picture ──────
async function keepForever() {
  const btn  = document.getElementById("keep-btn");
  const hint = document.getElementById("letter-hint");
  try {
    const blob = keepsakeBlob || (keepsakeBlob = await renderKeepsake());
    const name = `${L.fileName || "a-little-note"}.png`;
    const file = new File([blob], name, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: noteTitle });
      } catch (err) {
        if (err.name === "AbortError") return; // closed the share sheet
        throw err;
      }
    } else {
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement("a"), { href: url, download: name });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    btn.textContent = "kept forever ✓";
    btn.classList.add("saved");
    hint.textContent = "saved as a picture, so you can look at it anytime 💌";
  } catch (e) {
    hint.textContent = "hmm, couldn't save it. a screenshot works too!";
  }
}

// Draws the note onto a canvas (portrait, phone-friendly).
async function renderKeepsake() {
  const css = getComputedStyle(document.documentElement);
  const v = n => css.getPropertyValue(n).trim();
  const accent = v("--purple"), bg = v("--bg"), border = v("--border"),
        line = v("--purple-light"), muted = v("--muted"), ink = v("--letter-ink") || "#3B1F55";
  const paper = v("--paper") || "#FFFEF5";

  const SERIF = "'Playfair Display', Georgia, serif";
  const SANS  = "'DM Sans', Helvetica, sans-serif";
  if (document.fonts) {
    await Promise.all([
      document.fonts.load(`italic 400 40px ${SERIF}`),
      document.fonts.load(`700 40px ${SERIF}`),
      document.fonts.load(`600 20px ${SANS}`),
    ]).catch(() => {});
  }

  const W = 1080, PAD = 120, CARD_X = 70, LINE_H = 62;
  const cv = document.createElement("canvas");
  const ctx = cv.getContext("2d");

  // Lay out body text first to know how tall the image must be.
  ctx.font = `italic 400 38px ${SERIF}`;
  const maxW = W - PAD * 2;
  const lines = [];
  letter.split("\n").forEach(par => {
    if (!par.trim()) { lines.push(""); return; }
    let cur = "";
    par.split(" ").forEach(word => {
      const test = cur ? cur + " " + word : word;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = word; }
      else cur = test;
    });
    lines.push(cur);
  });

  const TOP = 300;
  const H = Math.max(1350, TOP + lines.length * LINE_H + 260);
  cv.width = W; cv.height = H;

  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // card
  roundRect(ctx, CARD_X, 80, W - CARD_X * 2, H - 160, 44);
  ctx.fillStyle = paper; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = border; ctx.stroke();

  ctx.textAlign = "center";
  ctx.font = `96px serif`;
  ctx.fillText(L.icon || "💌", W / 2, 120 + 70);
  ctx.fillStyle = accent; ctx.font = `700 44px ${SERIF}`;
  ctx.fillText(noteTitle, W / 2, 260);

  // ruled lines + body
  ctx.textAlign = "left";
  ctx.font = `italic 400 38px ${SERIF}`;
  lines.forEach((ln, i) => {
    const y = TOP + 60 + i * LINE_H;
    ctx.strokeStyle = line; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(PAD - 10, y + 16); ctx.lineTo(W - PAD + 10, y + 16); ctx.stroke();
    ctx.fillStyle = ink; ctx.fillText(ln, PAD, y);
  });

  const endY = TOP + 60 + lines.length * LINE_H;
  ctx.textAlign = "right"; ctx.fillStyle = accent;
  ctx.font = `italic 400 44px ${SERIF}`;
  ctx.fillText(signoff, W - PAD, endY + 60);

  ctx.textAlign = "center"; ctx.fillStyle = muted;
  ctx.font = `600 22px ${SANS}`;
  const solvedOn = new Date(loadProgress()[L.id]?.at || Date.now()).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  ctx.fillText(`${(L.levelLabel || "").toUpperCase()}  ·  SOLVED ${solvedOn.toUpperCase()}`, W / 2, H - 120);

  return new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("toBlob failed")), "image/png"));
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ── Reset ─────────────────────────────────────────────────
function reset() {
  document.getElementById("again-btn").classList.remove("show");
  crow = 0; ccol = 0; cguess = []; over = false; revealing = false;
  tileEls.flat().forEach(t => {
    t.textContent = ""; t.className = "tile"; t.removeAttribute("data-l");
    t.style.transition = ""; t.style.transform = "";
  });
  Object.values(keyEls).forEach(btn => {
    const k = btn.getAttribute("data-key");
    btn.className = "key" + (k && k.length > 1 ? " wide" : "");
    delete btn.dataset.state;
  });
  setDance(false);
}

// ── Mascot speech bubbles ─────────────────────────────────
const BIPPY_MSGS   = L.bippyMsgs   || ["hehe!!","you can do it!","almost there!","cheering for you!","i believe in you!"];
const NAILONG_MSGS = L.nailongMsgs || ["rawr!!","you got this!!","go go go!!","SO CLOSE!","IM CHEERING FOR U!!"];
let bIdx = 0, nIdx = 0;
let hIdx = 0;
function mascotSay(id, normal) {
  const bubble = document.getElementById(id);
  if (HINTS.length && crow >= HINTS_AFTER && !over) {
    const hint = HINTS[hIdx++ % HINTS.length];
    bubble.textContent = "psst… 👀";
    toast(`💡 ${hint}`, 3600);
  } else {
    bubble.textContent = normal();
  }
}
window.bippyClick   = () => mascotSay("bippy-bubble",   () => BIPPY_MSGS[bIdx++ % BIPPY_MSGS.length]);
window.nailongClick = () => mascotSay("nailong-bubble", () => NAILONG_MSGS[nIdx++ % NAILONG_MSGS.length]);

window.closeLetter = closeLetter;
window.showLetter  = showLetter;
window.keepForever = keepForever;

// ── Birthday cake: blow out the candles before the card opens ──
let micStop = null;
function showCake() {
  const n = typeof L.cake === "number" ? L.cake : 5;
  let ov = document.getElementById("cake-overlay");
  if (!ov) {
    ov = document.createElement("div"); ov.id = "cake-overlay";
    ov.innerHTML = `
      <div class="cake-card">
        <h2 class="cake-title" id="cake-title">make a wish!! 🎂</h2>
        <p class="cake-sub" id="cake-sub">then tap the candles to blow them out</p>
        <div class="cake">
          <div class="candles" id="candles"></div>
          <div class="tier tier-top"></div>
          <div class="tier tier-bottom"></div>
          <div class="plate"></div>
        </div>
        <button class="mic-btn" id="mic-btn">🎤 or blow into your mic</button>
        <button class="letter-btn cake-open" id="cake-open">open your card 💌</button>
      </div>`;
    document.body.appendChild(ov);
    document.getElementById("mic-btn").onclick = startMic;
    document.getElementById("cake-open").onclick = () => {
      if (micStop) micStop();
      ov.classList.remove("show"); showLetter();
    };
  }
  const wrap = document.getElementById("candles"); wrap.innerHTML = "";
  for (let i = 0; i < n; i++) {
    const c = document.createElement("button");
    c.className = "candle"; c.setAttribute("aria-label", "blow out candle");
    c.style.setProperty("--tilt", `${(i - (n - 1) / 2) * 3}deg`);
    c.innerHTML = `<span class="flame"></span><span class="smoke"></span>`;
    c.onclick = () => blowOut(c);
    wrap.appendChild(c);
  }
  ov.classList.remove("done");
  document.getElementById("cake-title").textContent = "make a wish!! 🎂";
  document.getElementById("cake-sub").textContent = "then tap the candles to blow them out";
  ov.classList.add("show");
}
function blowOut(c) {
  if (c.classList.contains("out")) return;
  c.classList.add("out");
  const lit = document.querySelectorAll("#candles .candle:not(.out)").length;
  if (lit === 0) {
    if (micStop) micStop();
    document.getElementById("cake-overlay").classList.add("done");
    document.getElementById("cake-title").textContent = "yayyy!! 🎉";
    document.getElementById("cake-sub").textContent = "your wish is on its way. now, your card:";
    launchConfetti();
  }
}
// Blow detection. Phones run call-style "voice processing" on the mic by
// default, which deliberately filters out breath and wind noise, so it's
// turned off here. The level needed is measured against the room's own
// background noise, so it works on quiet and noisy phones alike.
function startMic() {
  const btn = document.getElementById("mic-btn");
  if (micStop) return;
  // Create/resume audio inside the tap itself: iPhones keep it silent otherwise.
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC || !navigator.mediaDevices?.getUserMedia) { toast("no mic here, tapping works too! 🕯️", 2400); return; }
  const ac = new AC();
  ac.resume();
  btn.innerHTML = `🎤 one sec… <span class="mic-meter"><i></i></span>`;
  btn.classList.add("on");

  const raw = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
  navigator.mediaDevices.getUserMedia({ audio: raw })
    .catch(() => navigator.mediaDevices.getUserMedia({ audio: true }))
    .then(stream => listen(stream, ac, btn))
    .catch(() => {
      ac.close(); btn.classList.remove("on");
      btn.textContent = "🎤 or blow into your mic";
      toast("couldn't use the mic, tapping works too! 🕯️", 2600);
    });
}
function listen(stream, ac, btn) {
  if (ac.state !== "running") ac.resume();
  const an = ac.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0;
  ac.createMediaStreamSource(stream).connect(an);
  const buf = new Float32Array(an.fftSize);
  const meter = btn.querySelector(".mic-meter i");
  let floor = 0.01, started = 0, level = 0, blowing = false, blowMs = 0, last = 0, lastPuff = 0, raf;
  const label = t => { btn.firstChild.textContent = t; };
  label("🎤 listening… blow!! ");

  micStop = () => {
    cancelAnimationFrame(raf);
    stream.getTracks().forEach(t => t.stop()); ac.close();
    micStop = null; btn.classList.remove("on"); btn.textContent = "🎤 or blow into your mic";
  };
  const tick = t => {
    if (!started) started = last = t;
    const dt = Math.min(t - last, 100); last = t;
    an.getFloatTimeDomainData(buf);
    let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    const rms = Math.sqrt(sum / buf.length);
    // fast attack, slower release, so a blow's natural wobble doesn't cut out
    level = rms > level ? rms * 0.6 + level * 0.4 : rms * 0.15 + level * 0.85;

    const on = Math.max(0.03, floor * 5), off = on * 0.6;
    if (t - started < 400) {
      floor = Math.max(0.002, level);                  // first moment: learn the room
    } else if (!blowing && level < on) {
      floor = floor * 0.995 + Math.max(0.002, level) * 0.005;
    }
    blowing = blowing ? level > off : level > on;
    blowMs = blowing ? blowMs + dt : 0;
    meter.style.width = `${Math.min(100, level / on * 70)}%`;
    meter.parentElement.classList.toggle("hot", blowing);

    // a steady blow puts the candles out one after another
    if (blowMs > 120 && t - lastPuff > 160) {
      const lit = document.querySelector("#candles .candle:not(.out)");
      if (lit) { blowOut(lit); lastPuff = t; }
    }
    if (micStop) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

document.addEventListener("visibilitychange", () => { if (document.hidden && micStop) micStop(); });

// ── Countdown lock (opensAt in shared/levels.js) ───────────
const preview = /[?&]preview\b/.test(location.search);
if (window.levelOpensIn && levelOpensIn(META) > 0 && !preview) {
  over = true;
  document.body.classList.add("is-locked");
  const lock = document.createElement("div"); lock.className = "lock-card";
  lock.innerHTML = `
    <div class="lock-icon">${L.icon || "🎁"}</div>
    <p class="lock-h">shhh… not yet!</p>
    <p class="lock-sub">this level unwraps itself in</p>
    <div class="countdown" id="countdown"></div>
    <p class="lock-sub">come back then 🤫</p>`;
  document.querySelector(".game").prepend(lock);
  const cd = document.getElementById("countdown");
  const draw = () => {
    const ms = levelOpensIn(META);
    if (ms <= 0) { location.reload(); return; }
    cd.innerHTML = formatCountdown(ms, true)
      .map(p => `<div class="cd-part"><b>${p.v}</b><span>${p.u}</span></div>`).join("");
  };
  draw(); setInterval(draw, 1000);
}

// "play again" sits next to "read your note again" once she wins
(function () {
  const reread = document.getElementById("reread-btn");
  const row = document.createElement("div"); row.className = "after-row";
  reread.replaceWith(row); row.appendChild(reread);
  const again = document.createElement("button");
  again.className = "reread-btn"; again.id = "again-btn"; again.textContent = "↺ play again";
  again.onclick = () => { reset(); window.scrollTo({ top: 0, behavior: "smooth" }); };
  row.appendChild(again);
})();

// Already solved on this device? Let them re-read without replaying.
if (loadProgress()[L.id]?.solved) {
  // refresh the saved copy of the note (for the keepsake box), keeping the solve date
  markSolved();
  document.getElementById("reread-btn").classList.add("show");
  if (/[?&]read\b/.test(location.search)) showLetter();   // opened from the keepsake box
}
})();
