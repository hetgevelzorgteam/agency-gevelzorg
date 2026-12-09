
// Tekent één PunchSite-video op een canvas en neemt beeld + stem op als mp4 (H.264 + AAC) met MediaRecorder.
// Alles is eigen tekenwerk: geen stockbeelden, geen muziek. Gestart door maak-video.mjs met ?id=fb01.
const id = new URLSearchParams(location.search).get("id");
const proef = new URLSearchParams(location.search).get("proef"); // ?proef=12.5 tekent één beeld zonder opname
const C = document.getElementById("c"), x = C.getContext("2d");
const KLEUR = { donker: "#12102b", diep: "#1d1946", roze: "#ff4f6d", oranje: "#ff8a5c", geel: "#ffd66b", wit: "#ffffff", grijs: "#c9c6e8", groen: "#3ddc97" };
const FONT = "'Segoe UI', Arial, sans-serif";
let W, H, V, T, VRIJ;

const meld = (pad, data) => fetch(pad, { method: "POST", body: data });
window.onerror = (m, b, r) => meld("/fout", `${id}: ${m} (regel ${r})`);

// Hulpjes
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (v) => { v = clamp(v); return 1 - Math.pow(1 - v, 3); };
const terug = (v) => { v = clamp(v); const c = 1.7; return 1 + (c + 1) * Math.pow(v - 1, 3) + c * Math.pow(v - 1, 2); };
function rond(px, py, w, h, r, vul, lijn, dik = 4) {
  x.beginPath(); x.roundRect(px, py, w, h, r);
  if (vul) { x.fillStyle = vul; x.fill(); }
  if (lijn) { x.strokeStyle = lijn; x.lineWidth = dik; x.stroke(); }
}
function tekst(t, px, py, grootte, kleur = KLEUR.wit, gewicht = 800, uitlijn = "center") {
  x.font = `${gewicht} ${grootte}px ${FONT}`; x.fillStyle = kleur; x.textAlign = uitlijn; x.textBaseline = "middle"; x.fillText(t, px, py);
}
function regelsPassend(t, max, grootte, gewicht = 800) {
  x.font = `${gewicht} ${grootte}px ${FONT}`;
  const uit = [];
  for (const deel of t.split("\n")) {
    let r = "";
    for (const w of deel.split(" ")) { const p = r ? r + " " + w : w; if (x.measureText(p).width > max && r) { uit.push(r); r = w; } else r = p; }
    uit.push(r);
  }
  return uit;
}
function vinkje(cx, cy, r, p, kleur = KLEUR.groen) {
  x.save(); x.beginPath(); x.arc(cx, cy, r * ease(p * 1.5), 0, Math.PI * 2); x.fillStyle = kleur; x.fill();
  const q = clamp(p * 2 - 0.6);
  x.strokeStyle = KLEUR.wit; x.lineWidth = r * 0.22; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath();
  x.moveTo(cx - r * 0.45, cy); x.lineTo(cx - r * 0.45 + r * 0.3 * clamp(q * 2), cy + r * 0.3 * clamp(q * 2));
  if (q > 0.5) x.lineTo(cx - r * 0.15 + r * 0.6 * clamp(q * 2 - 1), cy + r * 0.3 - r * 0.65 * clamp(q * 2 - 1));
  x.stroke(); x.restore();
}
function cursor(px, py, klik = 0) {
  x.save(); x.translate(px, py); const s = W / 1080;
  if (klik > 0) { x.beginPath(); x.arc(0, 0, 60 * s * klik, 0, Math.PI * 2); x.strokeStyle = `rgba(255,214,107,${1 - klik})`; x.lineWidth = 8 * s; x.stroke(); }
  x.scale(s * 1.6, s * 1.6); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 34); x.lineTo(9, 26); x.lineTo(16, 41); x.lineTo(22, 38); x.lineTo(15, 24); x.lineTo(27, 24); x.closePath();
  x.fillStyle = KLEUR.wit; x.fill(); x.strokeStyle = KLEUR.donker; x.lineWidth = 2.5; x.stroke(); x.restore();
}
// Een kleine website, opgebouwd uit blokken (n = hoeveel blokken al staan, 0..6)
function siteje(px, py, w, h, n, accent = KLEUR.roze, naam = "Uw zaak") {
  rond(px, py, w, h, 18, "#f6f5ff");
  const blok = (i, f) => { const p = clamp(n - i); if (p <= 0) return; x.save(); x.globalAlpha = p; x.translate(0, (1 - ease(p)) * 30); f(); x.restore(); };
  blok(0, () => { rond(px, py, w, h * 0.1, [18, 18, 0, 0], KLEUR.donker); tekst(naam, px + w * 0.06, py + h * 0.05, h * 0.045, KLEUR.wit, 800, "left");
    for (let i = 0; i < 3; i++) rond(px + w * (0.6 + i * 0.12), py + h * 0.04, w * 0.08, h * 0.02, 6, "rgba(255,255,255,.5)"); });
  blok(1, () => { rond(px + w * 0.05, py + h * 0.14, w * 0.9, h * 0.3, 14, accent); rond(px + w * 0.1, py + h * 0.2, w * 0.5, h * 0.05, 8, "rgba(255,255,255,.9)");
    rond(px + w * 0.1, py + h * 0.28, w * 0.35, h * 0.03, 8, "rgba(255,255,255,.6)"); rond(px + w * 0.1, py + h * 0.35, w * 0.22, h * 0.055, 20, KLEUR.donker); });
  blok(2, () => { for (let i = 0; i < 3; i++) { const bx = px + w * (0.05 + i * 0.31); rond(bx, py + h * 0.48, w * 0.28, h * 0.2, 12, "#e7e4ff");
    x.beginPath(); x.arc(bx + w * 0.14, py + h * 0.55, h * 0.035, 0, 7); x.fillStyle = [KLEUR.oranje, KLEUR.geel, KLEUR.roze][i]; x.fill();
    rond(bx + w * 0.04, py + h * 0.62, w * 0.2, h * 0.02, 6, "#bdb8e8"); } });
  blok(3, () => { for (let i = 0; i < 2; i++) rond(px + w * 0.05, py + h * (0.72 + i * 0.045), w * (0.9 - i * 0.25), h * 0.025, 6, "#d6d2f5"); });
  blok(4, () => { rond(px + w * 0.05, py + h * 0.82, w * 0.4, h * 0.08, 12, KLEUR.oranje); tekst("Contact", px + w * 0.25, py + h * 0.86, h * 0.035, KLEUR.wit); });
  blok(5, () => rond(px, py + h * 0.93, w, h * 0.07, [0, 0, 18, 18], KLEUR.donker));
}
function browser(px, py, w, h, url, inhoud) {
  rond(px, py, w, h, 22, "#2a2560");
  for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(px + 34 + i * 30, py + 32, 9, 0, 7); x.fillStyle = [KLEUR.roze, KLEUR.geel, KLEUR.groen][i]; x.fill(); }
  rond(px + 140, py + 14, w - 170, 38, 19, "#141236");
  if (url) tekst(url, px + 162, py + 33, 24, KLEUR.grijs, 600, "left");
  inhoud(px + 16, py + 66, w - 32, h - 82);
}
function gsm(px, py, w, h, inhoud) {
  rond(px, py, w, h, w * 0.14, "#0b0a1c", "#3a3577", 6);
  x.save(); x.beginPath(); x.roundRect(px + w * 0.05, py + w * 0.05, w * 0.9, h - w * 0.1, w * 0.1); x.clip();
  inhoud(px + w * 0.05, py + w * 0.05, w * 0.9, h - w * 0.1); x.restore();
  rond(px + w * 0.38, py + w * 0.08, w * 0.24, w * 0.05, w * 0.025, "#0b0a1c");
}
function kaart(px, py, w, h, naam, prijs, regel, licht, schaal = 1) {
  x.save(); x.translate(px + w / 2, py + h / 2); x.scale(schaal, schaal); x.translate(-w / 2, -h / 2);
  rond(0, 0, w, h, 28, licht ? KLEUR.wit : "#252058", licht ? KLEUR.geel : "#3a3577", licht ? 8 : 3);
  const f = Math.min(w, h * 1.1); // lettergrootte volgt de kleinste maat, zodat niets overlapt in een lage kaart
  tekst(naam, w / 2, h * 0.17, f * 0.13, licht ? KLEUR.donker : KLEUR.wit);
  tekst("€" + prijs, w / 2, h * 0.45, f * 0.24, licht ? KLEUR.roze : KLEUR.geel, 900);
  tekst("excl. btw", w / 2, h * 0.65, f * 0.075, licht ? "#55507f" : KLEUR.grijs, 600);
  tekst(regel, w / 2, h * 0.83, f * 0.08, licht ? KLEUR.donker : KLEUR.grijs, 700);
  x.restore();
}
const PAKKET = [["Basic", 175, "4 pagina's"], ["Professional", 219, "7 tot 12 pagina's"], ["Ultra", 299, "tot 35 pagina's"]];

// Het vak waarin het beeld staat (boven de ondertitel, binnen de vrije zones)
function vak() {
  const top = VRIJ.boven + 70, onder = H - VRIJ.onder - (H > W ? 360 : 230);
  return { l: 60, r: W - Math.max(60, VRIJ.rechts), t: top, b: onder, w: W - 60 - Math.max(60, VRIJ.rechts), h: onder - top, cx: (60 + W - Math.max(60, VRIJ.rechts)) / 2, cy: (top + onder) / 2 };
}

// De beelden. s = seconden sinds het beeld begon, r = de regel (ondertitel), i = volgnummer van het beeld in deze video.
const BEELD = {
  haak(s, r) {
    const v = vak(), g = H > W ? 104 : 88;
    const regels = regelsPassend(r.toon.replace(/\n/g, " "), v.w - 40, g, 900);
    regels.forEach((l, j) => { const p = terug((s - j * 0.12) * 2.2); x.save(); x.globalAlpha = clamp(p); x.translate(v.cx, v.cy + (j - (regels.length - 1) / 2) * g * 1.18); x.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
      tekst(l, 0, 0, g, j === regels.length - 1 ? KLEUR.geel : KLEUR.wit, 900); x.restore(); });
    x.save(); x.globalAlpha = clamp(s * 2); rond(v.cx - 90, v.cy + regels.length * g * 0.62 + 40, 180 * ease(s * 1.5), 14, 7, KLEUR.roze); x.restore();
    return true; // haak: de tekst staat groot in beeld, geen aparte ondertitel
  },
  pakketten(s, r, i) {
    const v = vak(), staand = H > W, kw = staand ? v.w * 0.62 : v.w * 0.31, kh = staand ? v.h * 0.29 : v.h * 0.78;
    const gekozen = /Ultra|3D|stijl|Basic/.test(r.toon) ? (/Basic|Begin/.test(r.toon) ? 0 : /Professional/.test(r.toon) ? 1 : 2) : 1;
    PAKKET.forEach(([n, p, rg], j) => {
      const a = ease((s - j * 0.15) * 2.5), licht = s > 1.1 && j === gekozen;
      const px = staand ? v.cx - kw / 2 + (j - 1) * 40 : v.l + j * (kw + v.w * 0.035), py = staand ? v.t + j * (kh + v.h * 0.04) : v.cy - kh / 2;
      x.save(); x.globalAlpha = a; x.translate((1 - a) * (j % 2 ? 300 : -300), 0);
      kaart(px, py, kw, kh, n, p, rg, licht, licht ? 1 + 0.05 * ease((s - 1.1) * 3) : 1); x.restore();
    });
    const doel = staand ? [v.cx + kw * 0.3 + (gekozen - 1) * 40, v.t + gekozen * (kh + v.h * 0.04) + kh * 0.7] : [v.l + gekozen * (kw + v.w * 0.035) + kw * 0.7, v.cy + kh * 0.3];
    const m = ease((s - 0.4) / 0.7); cursor(v.r - 80 + (doel[0] - v.r + 80) * m, v.b + (doel[1] - v.b) * m, s > 1.1 && s < 1.6 ? (s - 1.1) * 2 : 0);
  },
  prijzen(s, r) {
    const v = vak(), bedragen = [...r.toon.matchAll(/€(\d+)/g)].map((m) => m[1]);
    const pakket = PAKKET.find(([n]) => r.toon.includes(n));
    const bedrag = bedragen[0] || (pakket ? pakket[1] : 175);
    const p = terug(s * 2), g = Math.min(v.w, v.h) * 0.42;
    x.save(); x.translate(v.cx, v.cy); x.rotate(-0.06 * (1 - ease(s * 2))); x.scale(p, p);
    // prijskaartje
    x.beginPath(); x.moveTo(-g * 1.05, -g * 0.55); x.lineTo(g * 0.8, -g * 0.55); x.lineTo(g * 1.15, 0); x.lineTo(g * 0.8, g * 0.55); x.lineTo(-g * 1.05, g * 0.55); x.closePath();
    x.fillStyle = KLEUR.geel; x.fill(); x.beginPath(); x.arc(g * 0.82, 0, g * 0.07, 0, 7); x.fillStyle = KLEUR.donker; x.fill();
    tekst("€" + bedrag, -g * 0.12, -g * 0.08, g * 0.62, KLEUR.donker, 900);
    tekst(pakket ? pakket[0] + (r.toon.includes("extra") ? " extra" : "") : (/vanaf/i.test(r.toon) ? "vanaf" : r.toon.includes("extra") ? "extra" : ""), -g * 0.12, -g * 0.43, g * 0.14, KLEUR.roze, 800);
    tekst("excl. btw", -g * 0.12, g * 0.37, g * 0.13, "#4b4470", 700);
    x.restore();
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + s * 0.6, d = g * (1.35 + 0.1 * Math.sin(s * 3 + k)); x.save(); x.globalAlpha = clamp(s * 2) * 0.8;
      x.beginPath(); x.arc(v.cx + Math.cos(a) * d, v.cy + Math.sin(a) * d * 0.8, 8 + (k % 3) * 4, 0, 7); x.fillStyle = [KLEUR.roze, KLEUR.oranje, KLEUR.geel][k % 3]; x.fill(); x.restore(); }
  },
  beschrijf(s, r) {
    const v = vak(), staand = H > W, fw = staand ? v.w * 0.92 : v.w * 0.62, fh = staand ? v.h * 0.62 : v.h * 0.9, fx = staand ? v.cx - fw / 2 : v.l, fy = staand ? v.t : v.cy - fh / 2;
    const a = ease(s * 3); x.save(); x.globalAlpha = a; x.translate(0, (1 - a) * 60);
    rond(fx, fy, fw, fh, 26, KLEUR.wit);
    tekst("Beschrijf uw zaak", fx + 40, fy + 60, fw * 0.065, KLEUR.donker, 800, "left");
    rond(fx + 40, fy + 110, fw - 80, fh * 0.42, 16, "#f1effc", "#d6d2f5", 3);
    const zin = "Wat doet u, voor wie, en in welke regio? Een paar regels volstaat.";
    const n = Math.floor(clamp((s - 0.3) / 2.2) * zin.length);
    const lijnen = regelsPassend(zin.slice(0, n), fw - 130, fw * 0.045, 500);
    lijnen.forEach((l, j) => tekst(l, fx + 64, fy + 150 + j * fw * 0.062, fw * 0.045, "#2a2560", 500, "left"));
    if (Math.floor(s * 2.5) % 2 === 0) { const lw = (x.font = `500 ${fw * 0.045}px ${FONT}`, x.measureText(lijnen.at(-1) || "").width);
      rond(fx + 66 + lw, fy + 130 + (lijnen.length - 1) * fw * 0.062, 4, fw * 0.045, 2, KLEUR.roze); }
    // foto's en logo die erbij komen
    const ty = fy + 110 + fh * 0.42 + 30, tw = (fw - 80 - 40) / 3;
    ["Foto's", "Logo", "Gegevens"].forEach((t, j) => { const q = terug((s - 1 - j * 0.35) * 2.5); if (q <= 0) return;
      x.save(); x.translate(fx + 40 + j * (tw + 20) + tw / 2, ty + fh * 0.14); x.scale(q, q);
      rond(-tw / 2, -fh * 0.14, tw, fh * 0.28, 16, ["#ffe1e7", "#fff1cc", "#e2fbef"][j]);
      if (j === 0) { x.beginPath(); x.moveTo(-tw * 0.35, fh * 0.06); x.lineTo(-tw * 0.1, -fh * 0.06); x.lineTo(tw * 0.05, fh * 0.02); x.lineTo(tw * 0.18, -fh * 0.02); x.lineTo(tw * 0.35, fh * 0.06); x.fillStyle = KLEUR.roze; x.fill(); }
      if (j === 1) { x.beginPath(); x.arc(0, -fh * 0.02, fh * 0.065, 0, 7); x.fillStyle = KLEUR.oranje; x.fill(); }
      if (j === 2) for (let k = 0; k < 3; k++) rond(-tw * 0.3, -fh * 0.07 + k * fh * 0.045, tw * (0.6 - k * 0.12), fh * 0.022, 5, KLEUR.groen);
      tekst(t, 0, fh * 0.095, fw * 0.035, KLEUR.donker, 700); x.restore(); });
    x.restore();
  },
  bestel(s) {
    const v = vak(), bw = Math.min(v.w * 0.7, 640), bh = 150, bx = v.cx - bw / 2, by = v.cy - bh / 2;
    const klik = 1.4, na = s > klik;
    x.save(); const sc = s > klik && s < klik + 0.15 ? 0.94 : 1; x.translate(v.cx, v.cy); x.scale(sc, sc); x.translate(-v.cx, -v.cy);
    rond(bx, by, bw, bh, bh / 2, na ? KLEUR.groen : KLEUR.roze); tekst(na ? "Besteld" : "Bestellen", v.cx + (na ? 40 : 0), v.cy + 4, 64, KLEUR.wit, 900);
    if (na) vinkje(bx + bw * 0.2, v.cy, 36, (s - klik) * 1.5, "rgba(255,255,255,.25)");
    x.restore();
    tekst("punchsite.be/bestellen", v.cx, by - 90, 40, KLEUR.grijs, 600);
    if (na) { const q = ease((s - klik - 0.3) * 2); x.save(); x.globalAlpha = q; tekst("Besteld en betaald", v.cx, by + bh + 90 + (1 - q) * 30, 44, KLEUR.geel, 700); x.restore(); }
    const m = ease(s / klik); cursor(v.r - 60 + (v.cx + bw * 0.25 - v.r + 60) * m, v.b - 40 + (v.cy + 20 - v.b + 40) * m, na && s < klik + 0.5 ? (s - klik) * 2 : 0);
  },
  bouw(s) {
    const v = vak(), staand = H > W, bw = staand ? v.w : v.w * 0.92, bh = staand ? v.h * 0.78 : v.h, bx = v.cx - bw / 2, by = v.cy - bh / 2;
    browser(bx, by, bw, bh, "", (px, py, w, h) => siteje(px, py, w, h, s * 2.6 + 0.3));
    // gereedschap dat blokken neerzet
    const n = Math.min(5, Math.floor(s * 2.6 + 0.3)), ty = by + 66 + (bh - 82) * [0.05, 0.25, 0.55, 0.75, 0.86, 0.96][n];
    x.save(); x.translate(bx + bw * 0.86, ty); x.rotate(-0.5 + 0.25 * Math.sin(s * 12));
    rond(-10, -10, 20, 120, 8, KLEUR.oranje); rond(-45, -40, 90, 45, 10, KLEUR.grijs); x.restore();
  },
  keur(s, r) {
    const v = vak(), gh = v.h * 0.98, gw = gh * 0.5, gx = v.cx - gw / 2 - (W > H ? v.w * 0.17 : 0);
    gsm(gx, v.t, gw, gh, (px, py, w, h) => siteje(px, py - (h * 0.25) * ease((s - 0.5) / 2), w, h * 1.25, 6, KLEUR.oranje));
    const p = s - 1.6;
    if (p > 0) { x.save(); const q = terug(p * 2.5); const cx = W > H ? v.cx + v.w * 0.22 : gx + gw * 0.85, cy = W > H ? v.cy : v.t + gh * 0.72;
      x.translate(cx, cy); x.rotate(-0.15); x.scale(q, q); rond(-200, -70, 400, 140, 24, null, KLEUR.groen, 12);
      tekst("Goedgekeurd", 0, 4, 56, KLEUR.groen, 900); x.restore(); }
  },
  rondes(s) {
    const v = vak(), d = Math.min(v.w * 0.36, v.h * 0.5);
    [0, 1].forEach((j) => { const cx = v.cx + (j - 0.5) * d * 1.25, cy = v.cy - d * 0.05, p = s - 0.3 - j * 0.8;
      x.save(); x.globalAlpha = clamp(p * 3 + 0.4); rond(cx - d / 2, cy - d / 2, d, d, 30, "#252058", "#3a3577", 3);
      tekst("Ronde " + (j + 1), cx, cy - d * 0.28, d * 0.13, KLEUR.wit); for (let k = 0; k < 3; k++) rond(cx - d * 0.32, cy - d * 0.08 + k * d * 0.1, d * (0.64 - k * 0.14), d * 0.045, 6, "#4a4590");
      if (p > 0.3) vinkje(cx, cy + d * 0.32, d * 0.12, (p - 0.3) * 2); x.restore(); });
    tekst("Inbegrepen", v.cx, v.cy + d * 0.75, d * 0.14, KLEUR.geel, 800);
  },
  online(s) {
    const v = vak(), staand = H > W, bw = staand ? v.w : v.w * 0.92, bh = staand ? v.h * 0.72 : v.h * 0.92, bx = v.cx - bw / 2, by = v.t + (staand ? v.h * 0.08 : v.h * 0.04);
    const url = "www.uwzaak.be", n = Math.floor(clamp(s / 1) * url.length);
    browser(bx, by, bw, bh, url.slice(0, n), (px, py, w, h) => { if (s > 1.1) { x.save(); x.globalAlpha = ease((s - 1.1) * 3); siteje(px, py, w, h, 6, KLEUR.roze); x.restore(); } });
    if (s > 1.5) { const q = terug((s - 1.5) * 2.5); x.save(); x.translate(bx + bw * 0.8, by + bh * 0.82); x.scale(q, q);
      rond(-130, -50, 260, 100, 50, KLEUR.groen); x.beginPath(); x.arc(-80, 0, 14 + 6 * Math.sin(s * 6), 0, 7); x.fillStyle = KLEUR.wit; x.fill(); tekst("Online", 20, 3, 46, KLEUR.wit, 900); x.restore(); }
  },
  eigen(s) {
    const v = vak(), d = Math.min(v.w * 0.34, v.h * 0.48);
    [["uwzaak.be", "Domeinnaam"], ["Tekst & foto's", "Inhoud"]].forEach(([a, b], j) => { const q = terug((s - j * 0.3) * 2.5), cx = v.cx + (j - 0.5) * d * 1.3, cy = v.cy - d * 0.1;
      x.save(); x.translate(cx, cy); x.scale(q, q); rond(-d / 2, -d / 2, d, d, 30, KLEUR.wit);
      if (j === 0) { x.beginPath(); x.arc(0, -d * 0.12, d * 0.2, 0, 7); x.strokeStyle = KLEUR.roze; x.lineWidth = 8; x.stroke(); x.beginPath(); x.ellipse(0, -d * 0.12, d * 0.09, d * 0.2, 0, 0, 7); x.stroke(); x.beginPath(); x.moveTo(-d * 0.2, -d * 0.12); x.lineTo(d * 0.2, -d * 0.12); x.stroke(); }
      else { rond(-d * 0.2, -d * 0.32, d * 0.4, d * 0.42, 10, "#ffe1e7"); for (let k = 0; k < 3; k++) rond(-d * 0.13, -d * 0.24 + k * d * 0.1, d * 0.26, d * 0.04, 4, KLEUR.roze); }
      tekst(a, 0, d * 0.2, d * 0.1, KLEUR.donker, 800); tekst(b, 0, d * 0.34, d * 0.08, "#6a6490", 600); x.restore(); });
    if (s > 1) { const q = terug((s - 1) * 2.5); x.save(); x.translate(v.cx, v.cy + d * 0.65); x.scale(q, q); rond(-170, -48, 340, 96, 48, KLEUR.geel); tekst("Van u", 0, 3, 50, KLEUR.donker, 900); x.restore(); }
  },
  sector(s, r) {
    const v = vak(), soort = r.beeld.split(":")[1], d = Math.min(v.w, v.h) * 0.62, cx = v.cx, cy = v.cy, q = terug(s * 2);
    x.save(); x.translate(cx, cy); x.scale(q, q);
    x.beginPath(); x.arc(0, 0, d * 0.55, 0, 7); x.fillStyle = "#252058"; x.fill();
    x.lineCap = "round"; x.lineJoin = "round";
    if (soort === "bouw") { // huis, ladder en zon
      x.fillStyle = KLEUR.oranje; x.beginPath(); x.moveTo(-d * 0.3, -d * 0.02); x.lineTo(0, -d * 0.3); x.lineTo(d * 0.3, -d * 0.02); x.closePath(); x.fill();
      rond(-d * 0.24, -d * 0.02, d * 0.48, d * 0.32, 4, KLEUR.wit); rond(-d * 0.06, d * 0.1, d * 0.12, d * 0.2, 4, KLEUR.donker);
      x.strokeStyle = KLEUR.geel; x.lineWidth = d * 0.025; x.save(); x.rotate(0.25); x.beginPath(); x.moveTo(d * 0.32, -d * 0.3); x.lineTo(d * 0.32, d * 0.32); x.moveTo(d * 0.44, -d * 0.3); x.lineTo(d * 0.44, d * 0.32);
      for (let k = 0; k < 6; k++) { x.moveTo(d * 0.32, -d * 0.25 + k * d * 0.1); x.lineTo(d * 0.44, -d * 0.25 + k * d * 0.1); } x.stroke(); x.restore();
      const bob = Math.sin(s * 4) * d * 0.02; x.save(); x.translate(-d * 0.3, -d * 0.28 + bob); x.rotate(-0.5); rond(-d * 0.02, 0, d * 0.04, d * 0.2, 4, KLEUR.grijs); rond(-d * 0.08, -d * 0.04, d * 0.16, d * 0.07, 6, KLEUR.roze); x.restore();
    } else if (soort === "horeca") { // bord, bestek, damp
      x.beginPath(); x.arc(0, d * 0.05, d * 0.27, 0, 7); x.fillStyle = KLEUR.wit; x.fill(); x.beginPath(); x.arc(0, d * 0.05, d * 0.17, 0, 7); x.fillStyle = "#f1effc"; x.fill();
      x.beginPath(); x.arc(-d * 0.04, d * 0.03, d * 0.07, 0, 7); x.fillStyle = KLEUR.oranje; x.fill(); x.beginPath(); x.arc(d * 0.06, d * 0.08, d * 0.05, 0, 7); x.fillStyle = KLEUR.groen; x.fill();
      x.strokeStyle = KLEUR.grijs; x.lineWidth = d * 0.025; x.beginPath(); x.moveTo(-d * 0.38, -d * 0.18); x.lineTo(-d * 0.38, d * 0.3); x.moveTo(d * 0.38, -d * 0.18); x.lineTo(d * 0.38, d * 0.3); x.stroke();
      x.strokeStyle = "rgba(255,255,255,.7)"; x.lineWidth = d * 0.02; for (let k = -1; k <= 1; k++) { x.beginPath(); for (let t = 0; t < 1; t += 0.05) { const yy = -d * 0.28 - t * d * 0.2, xx = k * d * 0.09 + Math.sin(t * 9 + s * 5 + k) * d * 0.025; t === 0 ? x.moveTo(xx, yy) : x.lineTo(xx, yy); } x.stroke(); }
    } else if (soort === "kapper") { // schaar en kam
      x.save(); const open = 0.25 + 0.15 * Math.sin(s * 6);
      for (const k of [-1, 1]) { x.save(); x.rotate(k * open); x.strokeStyle = KLEUR.grijs; x.lineWidth = d * 0.05; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -d * 0.36); x.stroke();
        x.beginPath(); x.arc(0, d * 0.13, d * 0.07, 0, 7); x.strokeStyle = KLEUR.roze; x.lineWidth = d * 0.035; x.stroke(); x.restore(); } x.restore();
      x.beginPath(); x.arc(0, 0, d * 0.03, 0, 7); x.fillStyle = KLEUR.wit; x.fill();
      rond(d * 0.18, -d * 0.3, d * 0.1, d * 0.5, 8, KLEUR.geel); for (let k = 0; k < 9; k++) rond(d * 0.12, -d * 0.27 + k * d * 0.055, d * 0.07, d * 0.02, 3, KLEUR.geel);
    } else { // zorg: hart met kruis en polslijn
      x.fillStyle = KLEUR.roze; x.beginPath(); const hs = d * 0.3 * (1 + 0.04 * Math.sin(s * 7));
      x.moveTo(0, hs * 0.9); x.bezierCurveTo(-hs * 1.3, hs * 0.1, -hs * 0.8, -hs * 0.9, 0, -hs * 0.35); x.bezierCurveTo(hs * 0.8, -hs * 0.9, hs * 1.3, hs * 0.1, 0, hs * 0.9); x.fill();
      rond(-d * 0.035, -d * 0.12, d * 0.07, d * 0.22, 4, KLEUR.wit); rond(-d * 0.11, -d * 0.045, d * 0.22, d * 0.07, 4, KLEUR.wit);
      x.strokeStyle = KLEUR.groen; x.lineWidth = d * 0.02; x.beginPath(); const lx = -d * 0.45, off = (s * 0.5) % 1;
      x.moveTo(lx, d * 0.38); x.lineTo(lx + d * 0.3, d * 0.38); x.lineTo(lx + d * 0.36, d * 0.3); x.lineTo(lx + d * 0.42, d * 0.45); x.lineTo(lx + d * 0.48, d * 0.38); x.lineTo(d * 0.45, d * 0.38); x.globalAlpha = 0.6 + 0.4 * off; x.stroke();
    }
    x.restore();
  },
  voorna(s, r) {
    const v = vak(), voor = r.beeld.endsWith("voor"), staand = H > W;
    if (voor) { const pw = Math.min(v.w * 0.7, 640), ph = Math.min(v.h * 0.8, pw * 1.2), px = v.cx - pw / 2, py = v.cy - ph / 2, q = ease(s * 3);
      x.save(); x.globalAlpha = q; x.translate(v.cx, v.cy); x.rotate(-0.04); x.translate(-v.cx, -v.cy); rond(px, py, pw, ph, 12, "#fffbe8");
      for (let k = 0; k < 9; k++) { x.beginPath(); x.moveTo(px + 30, py + 90 + k * ph * 0.09); x.lineTo(px + pw - 30, py + 90 + k * ph * 0.09); x.strokeStyle = "#cfe0f5"; x.lineWidth = 2; x.stroke(); }
      x.strokeStyle = "#2a2560"; x.lineWidth = 5; x.lineCap = "round";
      for (let k = 0; k < 3; k++) { const len = clamp(s * 1.3 - k * 0.4) * (pw - 120) * [0.9, 0.7, 0.8][k]; x.beginPath(); for (let t = 0; t <= len; t += 6) { const yy = py + 84 + k * ph * 0.09 - Math.abs(Math.sin(t * 0.09)) * 14; t === 0 ? x.moveTo(px + 50 + t, yy) : x.lineTo(px + 50 + t, yy); } x.stroke(); }
      x.restore(); }
    else { const bw = staand ? v.w : v.w * 0.9, bh = staand ? v.h * 0.8 : v.h, bx = v.cx - bw / 2, by = v.cy - bh / 2, q = terug(s * 2);
      x.save(); x.translate(v.cx, v.cy); x.scale(q, q); x.translate(-v.cx, -v.cy); browser(bx, by, bw, bh, "www.uwzaak.be", (px, py, w, h) => siteje(px, py, w, h, 6)); x.restore(); }
  },
  ultra3d(s) {
    const v = vak(), d = Math.min(v.w, v.h) * 0.24, cx = v.cx, cy = v.cy;
    const P = []; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) P.push([a, b, c]);
    const ra = s * 0.9, rb = 0.5 + Math.sin(s * 0.7) * 0.3;
    const pr = P.map(([a, b, c]) => { let x1 = a * Math.cos(ra) - c * Math.sin(ra), z1 = a * Math.sin(ra) + c * Math.cos(ra); let y1 = b * Math.cos(rb) - z1 * Math.sin(rb), z2 = b * Math.sin(rb) + z1 * Math.cos(rb); const f = 4 / (4 + z2); return [cx + x1 * d * f, cy + y1 * d * f, z2]; });
    const VL = [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]];
    VL.map((f, k) => [f, k, f.reduce((t, i) => t + pr[i][2], 0)]).sort((a, b) => b[2] - a[2]).forEach(([f, k]) => {
      x.beginPath(); f.forEach((i, j) => j ? x.lineTo(pr[i][0], pr[i][1]) : x.moveTo(pr[i][0], pr[i][1])); x.closePath();
      x.fillStyle = [KLEUR.roze, KLEUR.oranje, KLEUR.geel, "#7c6cff", KLEUR.groen, "#ff6fb5"][k]; x.fill(); x.strokeStyle = KLEUR.donker; x.lineWidth = 4; x.stroke(); });
    tekst("3D", cx, cy + d * 2.05, d * 0.5, KLEUR.wit, 900);
  },
  film(s) {
    const v = vak(), fw = v.w, fh = Math.min(v.h * 0.55, fw * 0.62), fx = v.l, fy = v.cy - fh / 2;
    rond(fx, fy, fw, fh, 20, "#0b0a1c");
    for (let k = 0; k < 14; k++) { const gx = fx + ((k * fw / 12 - s * 120) % (fw + 40) + fw + 40) % (fw + 40) - 20; rond(gx, fy + 14, 34, 22, 5, "#3a3577"); rond(gx, fy + fh - 36, 34, 22, 5, "#3a3577"); }
    x.save(); x.beginPath(); x.rect(fx + 10, fy + 50, fw - 20, fh - 100); x.clip();
    const sc = Math.floor(s / 1.2) % 3, f = (s % 1.2) / 1.2;
    x.fillStyle = [KLEUR.roze, KLEUR.oranje, "#7c6cff"][sc]; x.fillRect(fx, fy, fw, fh);
    x.beginPath(); x.arc(fx + fw * (0.2 + 0.6 * f), fy + fh * 0.5, fh * 0.18, 0, 7); x.fillStyle = KLEUR.geel; x.fill();
    tekst(["Uw naam", "Uw kleuren", "Uw foto's"][sc], fx + fw / 2, fy + fh * 0.75, fh * 0.12, KLEUR.wit, 900); x.restore();
    const q = 0.9 + 0.1 * Math.sin(s * 4); x.save(); x.translate(fx + fw / 2, fy + fh * 0.4); x.scale(q, q); x.beginPath(); x.arc(0, 0, fh * 0.13, 0, 7); x.fillStyle = "rgba(255,255,255,.9)"; x.fill();
    x.beginPath(); x.moveTo(-fh * 0.04, -fh * 0.06); x.lineTo(fh * 0.07, 0); x.lineTo(-fh * 0.04, fh * 0.06); x.fillStyle = KLEUR.donker; x.fill(); x.restore();
  },
  gsm(s) {
    const v = vak(), gh = v.h, gw = gh * 0.5, q = terug(s * 2);
    x.save(); x.translate(v.cx, v.cy); x.scale(q, q); x.rotate(0.05 * Math.sin(s * 1.5)); x.translate(-v.cx, -v.cy);
    gsm(v.cx - gw / 2, v.t, gw, gh, (px, py, w, h) => siteje(px, py - h * 0.35 * (0.5 - 0.5 * Math.cos(s * 1.2)), w, h * 1.35, 6, KLEUR.roze)); x.restore();
  },
  eind(s, r) {
    const v = vak(), q = terug(s * 2), g = H > W ? 150 : 120;
    x.save(); x.translate(v.cx, v.cy - g * 0.5); x.scale(q, q);
    x.font = `900 ${g}px ${FONT}`; const a = x.measureText("Punch").width, b = x.measureText("Site").width;
    tekst("Punch", -(a + b) / 2 + a / 2, 0, g, KLEUR.wit, 900); tekst("Site", (a + b) / 2 - b / 2, 0, g, KLEUR.roze, 900);
    rond(-(a + b) / 2, g * 0.62, (a + b) * ease(s * 1.5), 12, 6, KLEUR.geel); x.restore();
    const url = r.toon.includes("bestellen") ? "punchsite.be/bestellen" : "punchsite.be";
    x.save(); x.globalAlpha = ease((s - 0.3) * 2.5); tekst(url, v.cx, v.cy + g * 0.75, H > W ? 76 : 64, KLEUR.geel, 800);
    tekst("Websites voor zelfstandigen en kleine bedrijven", v.cx, v.cy + g * 1.4, H > W ? 38 : 34, KLEUR.grijs, 600); x.restore();
    return !/Bestel|Vraag/.test(r.toon); // alleen een aparte ondertitel als er een oproep bij staat
  },
};

// ---------- Reeks 2: echte beelden van de eigen sites (materiaal/) ----------
const DEMO = ["hotel", "kapper", "nagels", "aannemer", "restaurant", "praktijk", "boekhouder", "bakker"]; // verzonnen zaken (demo.mjs)
const MERKNAAM = { gevelzorg: "GevelZorg", punchsite: "PunchSite", keukensvoordeel: "KeukensVoordeel", badkamervoordeel: "BadkamerVoordeel", "ramen-en-deurenvoordeel": "Ramen & Deuren Voordeel",
  steigerdirect: "SteigerDirect", irondeal: "IronDeal", binnendeurenvoordeel: "BinnendeurenVoordeel" };
let INFO = {}, MATERIAAL = [];
const CACHE = new Map(); // bron -> ImageBitmap; hoogstens een paar tegelijk in het geheugen
async function laadBeeld(bron, breedte) {
  if (CACHE.has(bron)) { const b = CACHE.get(bron); CACHE.delete(bron); CACHE.set(bron, b); return b; }
  const antw = await fetch(bron); if (!antw.ok) { meld("/fout", `${id}: ontbreekt ${bron}`); return null; }
  const blob = await antw.blob();
  const b = await createImageBitmap(blob, breedte ? { resizeWidth: breedte, resizeQuality: "high" } : {});
  CACHE.set(bron, b);
  while (CACHE.size > 6) { const [k, oud] = CACHE.entries().next().value; oud.close(); CACHE.delete(k); }
  return b;
}
const beeld = (bron) => CACHE.get(bron);
const isGsm = (naam) => naam.endsWith("-gsm");
const paginaBron = (naam) => `/materiaal/${naam}/pagina.jpg`;
const reeksBron = (naam, i) => `/materiaal/${naam}/${String(i).padStart(4, "0")}.jpg`;
const reeksIndex = (naam, s, r) => { const n = INFO[naam]?.beelden || 1; // formulier: hele reeks over de regel verdeeld; film en 3D: echte snelheid
  return naam.startsWith("bestelformulier") ? Math.min(n - 1, Math.floor(clamp(s / Math.max(1, r.duur - 0.2)) * n)) : Math.min(n - 1, Math.floor(s * (INFO[naam]?.fps || 15)) % n); };
const PAGINABREEDTE = (naam) => (isGsm(naam) ? 420 : 900);
// welke bestanden een beeld op tijd s nodig heeft
function bronnen(r, s) {
  const [soort, naam] = r.beeld.split(":"), uit = [];
  if (soort === "laptop" || soort === "gsm" || soort === "live") { uit.push([paginaBron(naam), PAGINABREEDTE(naam)]);
    const maat = naam.replace(/-laptop$/, "-gsm"); if (soort === "laptop" && H > W && MATERIAAL.includes(maat)) uit.push([paginaBron(maat), PAGINABREEDTE(maat)]); }
  if ((soort === "film" || soort === "formulier") && naam) uit.push([reeksBron(naam, reeksIndex(naam, s, r)), isGsm(naam) ? 420 : 900]);
  if (soort === "mail" || soort === "correctie") uit.push([paginaBron("keukensvoordeel-laptop"), 900]);
  return uit;
}

const midden = (v, w) => (H > W ? v.t + Math.max(0, (v.h - w * 0.625 - 130) / 2) : v.t + 10); // laptop verticaal in het midden bij 9:16
function laptop(cx, top, w, inhoud) {
  const sw = w, sh = w * 0.625, x0 = cx - w / 2;
  rond(x0 - 18, top - 18, sw + 36, sh + 36, 26, "#0b0a1c", "#3a3577", 4);
  x.save(); x.beginPath(); x.rect(x0, top, sw, sh); x.clip(); x.fillStyle = "#fff"; x.fillRect(x0, top, sw, sh); inhoud(x0, top, sw, sh); x.restore();
  x.beginPath(); x.moveTo(x0 - 70, top + sh + 18); x.lineTo(x0 + sw + 70, top + sh + 18); x.lineTo(x0 + sw + 40, top + sh + 46); x.lineTo(x0 - 40, top + sh + 46); x.closePath();
  x.fillStyle = "#2a2560"; x.fill(); rond(cx - 70, top + sh + 18, 140, 10, 5, "#3a3577");
  return { x: x0, y: top, w: sw, h: sh, onder: top + sh + 46 };
}
function scrollPagina(naam, px, py, pw, ph, s, duur) {
  const b = beeld(paginaBron(naam)); if (!b) return;
  // eerst even de bovenkant (held), dan rustig scrollen door het mooiste deel: gsm het bovenste kwart, laptop de bovenste helft
  const sc = pw / b.width, totaal = b.height * sc, p = clamp((s - 0.9) / Math.max(1, duur - 1.1));
  const y = Math.max(0, totaal * (isGsm(naam) ? 0.26 : 0.5) - ph) * (1 - Math.cos(Math.PI * p)) / 2;
  x.drawImage(b, 0, y / sc, b.width, ph / sc, px, py, pw, ph);
}
function label(tekstje, px, py) {
  x.font = `700 30px ${FONT}`; const w = x.measureText(tekstje).width + 44;
  rond(px, py, w, 54, 27, "rgba(255,255,255,.95)"); tekst(tekstje, px + 22, py + 28, 30, KLEUR.donker, 700, "left"); return w;
}
const voorbeeldMerk = (naam) => { const m = naam.replace(/-(laptop|gsm|websites-laptop)$/, "").replace(/-websites$/, ""); if (m === "oud") return "Voorbeeld: verouderde site, verzonnen"; if (DEMO.includes(m)) return "Voorbeeld: verzonnen zaak"; return m === "punchsite" ? "Voorbeeld: punchsite.be" : `Voorbeeld: eigen merk ${MERKNAAM[m] || m}`; };
function stempel(px, py) { x.save(); x.translate(px, py); x.rotate(-0.08); rond(-110, -32, 220, 64, 14, null, KLEUR.roze, 6); tekst("VOORBEELD", 0, 2, 34, KLEUR.roze, 900); x.restore(); }
function scherm(px, py, w, h, kop) { // venster in huisstijl (mail, betalen)
  rond(px, py, w, h, 26, KLEUR.wit); rond(px, py, w, 84, [26, 26, 0, 0], "#f1effc");
  x.font = `900 34px ${FONT}`; const a = x.measureText("Punch").width; tekst("Punch", px + 34, py + 44, 34, KLEUR.donker, 900, "left"); tekst("Site", px + 34 + a, py + 44, 34, KLEUR.roze, 900, "left");
  tekst(kop, px + w - 34, py + 44, 28, "#6a6490", 600, "right");
}
function demoSite(px, py, w, h, s) { siteje(px, py, w, h, 6, KLEUR.oranje, "Voorbeeld Dakwerken"); }

const getekendeFilm = BEELD.film, getekendeGsm = BEELD.gsm; // reeks 1: getekende versies zonder opname
Object.assign(BEELD, {
  laptop(s, r) {
    const v = vak(), naam = r.beeld.split(":")[1], staand = H > W, w = staand ? v.w * 0.96 : Math.min(v.w * 0.92, (v.h - 70) / 0.625);
    const top = staand && MATERIAAL.includes(naam.replace(/-laptop$/, "-gsm")) ? v.t + 40 : midden(v, w), a = ease(s * 2.5);
    x.save(); x.globalAlpha = a; x.translate(0, (1 - a) * 50);
    const l = laptop(v.cx, top, w, (px, py, pw, ph) => scrollPagina(naam, px, py, pw, ph, s, r.duur));
    const maat = naam.replace(/-laptop$/, "-gsm");
    if (staand && MATERIAAL.includes(maat)) { const gh = Math.min(v.h * 0.5, v.b - l.onder - 50), gw = gh * 0.48, q = ease((s - 0.5) * 2);
      x.save(); x.globalAlpha = q; gsm(v.r - gw - 10, l.onder + 30 + (1 - q) * 80, gw, gh, (px, py, pw, ph) => scrollPagina(maat, px, py, pw, ph, s, r.duur)); x.restore(); }
    label(voorbeeldMerk(naam), v.l, staand ? l.onder + 40 : l.onder + 14);
    x.restore();
  },
  gsm(s, r) {
    if (!r.beeld.includes(":")) return getekendeGsm(s, r);
    const v = vak(), naam = r.beeld.split(":")[1], gh = v.h * 0.84, gw = gh * 0.48, q = terug(s * 2);
    x.save(); x.translate(v.cx, v.cy); x.scale(0.85 + 0.15 * q, 0.85 + 0.15 * q); x.rotate(-0.03 + 0.03 * ease(s)); x.translate(-v.cx, -v.cy);
    gsm(v.cx - gw / 2, v.t, gw, gh, (px, py, pw, ph) => scrollPagina(naam, px, py, pw, ph, s, r.duur)); x.restore();
    label(voorbeeldMerk(naam), v.l, v.t + gh + 18);
  },
  film(s, r, i) {
    if (!r.beeld.includes(":")) return getekendeFilm(s, r, i);
    const v = vak(), naam = r.beeld.split(":")[1], staand = H > W, w = staand ? v.w * 0.96 : Math.min(v.w * 0.92, (v.h - 70) / 0.625), top = midden(v, w);
    const l = laptop(v.cx, top, w, (px, py, pw, ph) => { const b = beeld(reeksBron(naam, reeksIndex(naam, s, r))); if (b) x.drawImage(b, px, py, pw, ph); });
    label(naam.includes("filmdemo") ? "Film als extra, voorbeeld" : "De film van punchsite.be", v.l, l.onder + (staand ? 40 : 14));
  },
  formulier(s, r) {
    const v = vak(), naam = r.beeld.split(":")[1], teken = (px, py, pw, ph) => { const b = beeld(reeksBron(naam, reeksIndex(naam, s, r))); if (b) x.drawImage(b, px, py, pw, ph); };
    let onder;
    if (isGsm(naam)) { const gh = v.h * 0.84, gw = gh * 0.46; gsm(v.cx - gw / 2, v.t, gw, gh, teken); onder = v.t + gh; }
    else { const staand = H > W, w = staand ? v.w * 0.96 : Math.min(v.w * 0.92, (v.h - 70) / 0.625); onder = laptop(v.cx, midden(v, w), w, teken).onder; }
    label(naam.includes("boeken") ? "Voorbeeld: boeken op maat" : "punchsite.be/bestellen, voorbeeldzaak", v.l, onder + 18);
  },
  betalen(s) {
    // vaste opmaak van 820 x 760, geschaald zodat ze in het vak past (1:1 is lager dan 9:16)
    const v = vak(), w = 820, h = 760, px = v.cx - w / 2, py = v.cy - h / 2, k = Math.min(1, v.w * 0.92 / w, v.h * 0.97 / h) * terug(s * 2.5);
    x.save(); x.translate(v.cx, v.cy); x.scale(k, k); x.translate(-v.cx, -v.cy);
    scherm(px, py, w, h, "Betalen");
    tekst("Uw bestelling", px + 40, py + 140, 40, KLEUR.donker, 800, "left");
    [["Ultra", "€299"], ["Bewegende film", "€49"]].forEach(([a1, b1], j) => { tekst(a1, px + 40, py + 210 + j * 58, 32, "#2a2560", 600, "left"); tekst(b1, px + w - 40, py + 210 + j * 58, 32, "#2a2560", 700, "right"); });
    // zoals de echte bestelpagina: de klant betaalt incl. btw
    rond(px + 40, py + 310, w - 80, 3, 1, "#e2dff5");
    tekst("Totaal excl. btw", px + 40, py + 350, 30, "#2a2560", 600, "left"); tekst("€348,00", px + w - 40, py + 350, 30, "#2a2560", 700, "right");
    tekst("Btw 21%", px + 40, py + 400, 30, "#2a2560", 600, "left"); tekst("€73,08", px + w - 40, py + 400, 30, "#2a2560", 700, "right");
    rond(px + 40, py + 435, w - 80, 4, 2, KLEUR.roze);
    tekst("Te betalen", px + 40, py + 482, 36, KLEUR.donker, 900, "left"); tekst("€421,08", px + w - 40, py + 482, 40, KLEUR.roze, 900, "right");
    tekst("Veilig online betalen via Mollie", px + 40, py + 540, 26, "#6a6490", 600, "left");
    const klik = 1.6, na = s > klik, bw = w - 80, by = py + h - 150;
    rond(px + 40, by, bw, 100, 50, na ? KLEUR.groen : KLEUR.roze); tekst(na ? "Betaald" : "Betalen", v.cx + (na ? 30 : 0), by + 52, 44, KLEUR.wit, 900);
    if (na) vinkje(v.cx - 110, by + 50, 30, (s - klik) * 1.5, "rgba(255,255,255,.3)");
    const m = ease(s / klik); cursor(px + w - 40 + (v.cx + 60 - px - w + 40) * m, py + h + 40 + (by + 60 - py - h - 40) * m, na && s < klik + 0.5 ? (s - klik) * 2 : 0);
    stempel(px + w - 140, py + 150); x.restore();
  },
  mail(s, r) {
    const v = vak(), soort = r.beeld.split(":")[1], w = Math.min(v.w * 0.92, 900), h = Math.min(v.h * 0.94, soort === "bevestiging" ? 720 : H > W ? 1000 : 700), px = v.cx - w / 2, py = v.cy - h / 2, a = ease(s * 3);
    x.save(); x.globalAlpha = a; x.translate(0, (1 - a) * 60);
    scherm(px, py, w, h, "Mail");
    const onderwerp = soort === "bevestiging" ? "Bedankt voor uw bestelling" : "Uw voorbeeld staat klaar";
    tekst("Van: PunchSite", px + 40, py + 130, 28, "#6a6490", 600, "left"); tekst(onderwerp, px + 40, py + 185, 42, KLEUR.donker, 900, "left");
    rond(px + 40, py + 225, w - 80, 3, 1, "#e2dff5");
    const zinnen = soort === "bevestiging" ? ["Beste Voorbeeld,", "We hebben uw bestelling en betaling goed ontvangen.", "Pakket: Ultra, met bewegende film.", "We beginnen aan uw website."]
      : ["Beste Voorbeeld,", "Uw voorbeeld staat klaar. Bekijk het rustig", "op uw computer en uw gsm.", "Wat beter kan, passen we aan."];
    zinnen.forEach((z, j) => { const q = clamp((s - 0.3 - j * 0.25) * 3); x.save(); x.globalAlpha = q; tekst(z, px + 40, py + 285 + j * 52, 30, "#2a2560", 500, "left"); x.restore(); });
    if (soort === "voorbeeld") { const tw = w - 80, th = Math.min(h - 560, tw * 0.5), ty = py + 520, q = ease((s - 1) * 2);
      x.save(); x.globalAlpha = q; rond(px + 40, ty, tw, th, 16, null, "#d6d2f5", 3); x.save(); x.beginPath(); x.roundRect(px + 40, ty, tw, th, 16); x.clip(); demoSite(px + 40, ty, tw, th * 1.6, s); x.restore();
      rond(v.cx - 190, ty + th - 100, 380, 76, 38, KLEUR.roze); tekst("Bekijk uw voorbeeld", v.cx, ty + th - 61, 32, KLEUR.wit, 800); x.restore(); }
    else { const q = terug((s - 1.1) * 2.5); if (q > 0) { x.save(); x.translate(px + 120, py + h - 120); x.scale(q, q); vinkje(0, 0, 60, 1); x.restore(); tekst("Betaald", px + 210, py + h - 118, 40, KLEUR.groen, 900, "left"); } }
    stempel(px + w - 140, py + 130); x.restore();
  },
  correctie(s) {
    const v = vak(), staand = H > W, w = staand ? v.w * 0.96 : Math.min(v.w * 0.92, (v.h - 70) / 0.625), top = midden(v, w);
    const l = laptop(v.cx, top, w, (px, py, pw, ph) => demoSite(px, py, pw, ph * 1.3, s));
    const notas = [["Andere foto bovenaan", 0.22, 0.25], ["Telefoonnummer groter", 0.6, 0.62]];
    notas.forEach(([t, fx, fy], j) => { const q = terug((s - 0.4 - j * 0.6) * 2.5); if (q <= 0) return; const nx = l.x + l.w * fx, ny = l.y + l.h * fy;
      x.save(); x.translate(nx, ny); x.scale(q, q); x.font = `700 28px ${FONT}`; const bw = x.measureText(t).width + 40; rond(0, -30, bw, 60, 16, KLEUR.geel); tekst(t, 20, 2, 28, KLEUR.donker, 700, "left");
      x.beginPath(); x.arc(-14, 0, 12, 0, 7); x.fillStyle = KLEUR.roze; x.fill(); x.restore(); });
    if (s > 2) { const q = terug((s - 2) * 2.5); x.save(); x.translate(l.x + l.w - 180, l.y + l.h - 60); x.scale(q, q); rond(-160, -38, 320, 76, 38, KLEUR.groen); tekst("Aangepast", 20, 2, 34, KLEUR.wit, 900); vinkje(-110, 0, 22, 1, "rgba(255,255,255,.3)"); x.restore(); }
    label("Correctieronde, voorbeeld", v.l, l.onder + (staand ? 40 : 14));
  },
  live(s, r) {
    const v = vak(), naam = r.beeld.split(":")[1], staand = H > W, w = staand ? v.w * 0.96 : Math.min(v.w * 0.92, (v.h - 70) / 0.625), top = midden(v, w);
    const l = laptop(v.cx, top, w, (px, py, pw, ph) => scrollPagina(naam, px, py, pw, ph, s, r.duur));
    if (s > 0.8) { const q = terug((s - 0.8) * 2.5); x.save(); x.translate(l.x + l.w - 150, l.y + 70); x.scale(q, q); rond(-130, -46, 260, 92, 46, KLEUR.groen);
      x.beginPath(); x.arc(-82, 0, 13 + 5 * Math.sin(s * 6), 0, 7); x.fillStyle = KLEUR.wit; x.fill(); tekst("Online", 20, 3, 42, KLEUR.wit, 900); x.restore(); }
    label(voorbeeldMerk(naam), v.l, l.onder + (staand ? 40 : 14));
  },
});

// ---------- Bibliotheek (b-id's, 9:16): de site vult het beeld (70 à 85% van de hoogte), trage zoom, ondertitel over het toestel ----------
const groot = () => H > W && /^b\d/.test(id);
function vakGroot() { const v = vak(), t = VRIJ.boven + 90, b = H - VRIJ.onder - 30; return { ...v, t, b, h: b - t, cy: (t + b) / 2 }; }
function scrollZoom(naam, px, py, pw, ph, s, duur) { // zoals scrollPagina, met een trage zoom naar het midden
  const b = beeld(paginaBron(naam)); if (!b) return;
  if (b.height * pw / b.width < ph) return dekkend(b, px, py, pw, ph); // korte pagina: vul het venster
  const z = 1, sw = b.width / z, sc = pw / sw, totaal = b.height * sc, p = clamp((s - 0.7) / Math.max(1, duur - 0.9));
  const y = Math.max(0, totaal * (isGsm(naam) ? 0.26 : 0.45) - ph) * (1 - Math.cos(Math.PI * p)) / 2;
  x.drawImage(b, (b.width - sw) / 2, y / sc, sw, ph / sc, px, py, pw, ph);
}
function venster(v, inhoud) { // browservenster over de volle breedte
  const w = v.w, h = v.h * 0.86, x0 = v.l, y0 = v.t;
  rond(x0 - 8, y0 - 8, w + 16, h + 16, 32, "#0b0a1c", "#3a3577", 4); rond(x0, y0, w, 58, [26, 26, 0, 0], "#2a2560");
  for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(x0 + 34 + i * 30, y0 + 29, 9, 0, 7); x.fillStyle = [KLEUR.roze, KLEUR.geel, KLEUR.groen][i]; x.fill(); }
  x.save(); x.beginPath(); x.roundRect(x0, y0 + 58, w, h - 58, [0, 0, 26, 26]); x.clip(); x.fillStyle = "#fff"; x.fillRect(x0, y0 + 58, w, h - 58); inhoud(x0, y0 + 58, w, h - 58); x.restore();
  return { onder: y0 + h };
}
const reeksBeeld = (naam, s, r) => beeld(reeksBron(naam, reeksIndex(naam, s, r)));
function dekkend(b, px, py, pw, ph) { if (!b) return; const k = Math.max(pw / b.width, ph / b.height), sw = pw / k, sh = ph / k; x.drawImage(b, (b.width - sw) / 2, (b.height - sh) / 2, sw, sh, px, py, pw, ph); }
const labelOnder = (tekstje) => { x.font = `700 30px ${FONT}`; label(tekstje, W - VRIJ.rechts - 20 - x.measureText(tekstje).width - 44, VRIJ.boven + 10); };
const duw = (s, duur) => { const k = 1 + 0.05 * ease(s / Math.max(1, duur)), m = vakGroot(); x.translate(m.cx, m.cy); x.scale(k, k); x.translate(-m.cx, -m.cy); }; // trage zoom op het hele toestel
const GROTE = {
  laptop(s, r) { const v = vakGroot(), naam = r.beeld.split(":")[1], a = ease(s * 3); x.save(); x.globalAlpha = a; x.translate(0, (1 - a) * 40); duw(s, r.duur);
    venster(v, (px, py, pw, ph) => scrollZoom(naam, px, py, pw, ph, s, r.duur)); x.restore(); labelOnder(voorbeeldMerk(naam)); },
  live(s, r) { GROTE.laptop(s, r); const v = vakGroot(); if (s > 0.8) { const q = terug((s - 0.8) * 2.5); x.save(); x.translate(v.r - 170, v.t + 130); x.scale(q, q); rond(-140, -50, 280, 100, 50, KLEUR.groen);
    x.beginPath(); x.arc(-88, 0, 14 + 5 * Math.sin(s * 6), 0, 7); x.fillStyle = KLEUR.wit; x.fill(); tekst("Online", 20, 3, 46, KLEUR.wit, 900); x.restore(); } },
  gsm(s, r) { const v = vakGroot(), naam = r.beeld.split(":")[1], gh = v.h * 0.97, gw = gh * 0.48, q = terug(s * 2.5);
    x.save(); x.translate(v.cx, v.cy); x.scale(0.9 + 0.1 * q, 0.9 + 0.1 * q); x.translate(-v.cx, -v.cy); duw(s, r.duur);
    gsm(v.cx - gw / 2, v.t, gw, gh, (px, py, pw, ph) => scrollZoom(naam, px, py, pw, ph, s, r.duur)); x.restore(); labelOnder(voorbeeldMerk(naam)); },
  formulier(s, r) { const v = vakGroot(), naam = r.beeld.split(":")[1], teken = (px, py, pw, ph) => { const b = reeksBeeld(naam, s, r); if (b) x.drawImage(b, px, py, pw, ph); };
    if (isGsm(naam)) { const gh = v.h * 0.97, gw = gh * 0.46; gsm(v.cx - gw / 2, v.t, gw, gh, teken); } else venster(v, (px, py, pw, ph) => dekkend(reeksBeeld(naam, s, r), px, py, pw, ph));
    labelOnder(naam.includes("boeken") ? "Voorbeeld: boeken op maat" : "punchsite.be/bestellen, voorbeeldzaak"); },
  film(s, r) { const v = vakGroot(), naam = r.beeld.split(":")[1]; venster(v, (px, py, pw, ph) => dekkend(reeksBeeld(naam, s, r), px, py, pw, ph));
    labelOnder(naam.includes("filmdemo") ? "Film als extra, voorbeeld" : "De film van punchsite.be"); },
};
for (const k of Object.keys(GROTE)) { const klein = BEELD[k]; BEELD[k] = (s, r, i) => (groot() && r.beeld.includes(":") ? GROTE[k](s, r, i) : klein(s, r, i)); }

function achtergrond(t) {
  const g = x.createLinearGradient(0, 0, W * 0.4, H); g.addColorStop(0, KLEUR.donker); g.addColorStop(1, KLEUR.diep); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.save(); x.globalAlpha = 0.18;
  for (let k = 0; k < 3; k++) { x.beginPath(); x.arc(W * [0.1, 0.9, 0.7][k] + Math.sin(t * 0.3 + k) * 40, H * [0.15, 0.35, 0.92][k] + Math.cos(t * 0.25 + k) * 40, W * [0.35, 0.28, 0.4][k], 0, 7);
    x.fillStyle = [KLEUR.roze, KLEUR.oranje, "#7c6cff"][k]; x.fill(); } x.restore();
}
function ondertitel(t, r) {
  const max = W - 2 * Math.max(70, VRIJ.rechts) - 40;
  let g = H > W ? 64 : 54, regels = regelsPassend(r.toon, max, g, 800);
  // nooit tekst weglaten: eerst de handmatige regelbreuk loslaten, dan kleiner tot alles op 2 regels past
  if (regels.length > 2) regels = regelsPassend(r.toon.replace(/\n/g, " "), max, g, 800);
  while (regels.length > 2 && g > 36) { g -= 2; regels = regelsPassend(r.toon.replace(/\n/g, " "), max, g, 800); }
  const hoog = regels.length * g * 1.25 + 44;
  const y = H > W ? H - VRIJ.onder - 40 - hoog : H - VRIJ.onder - 20 - hoog, a = clamp((t - r.van + 0.12) * 8);
  x.save(); x.globalAlpha = a; x.font = `800 ${g}px ${FONT}`;
  const bw = Math.max(...regels.map((l) => x.measureText(l).width)) + 70;
  const sterk = /^(prijzen|eind)/.test(r.beeld); // prijs en oproep: geel vlak, donkere tekst
  rond(W / 2 - bw / 2 - (VRIJ.rechts - 60) / 2, y, bw, hoog, 26, sterk ? KLEUR.geel : "rgba(10,8,30,.82)");
  regels.forEach((l, j) => tekst(l, W / 2 - (VRIJ.rechts - 60) / 2, y + 22 + g * 0.62 + j * g * 1.25, g, sterk ? KLEUR.donker : KLEUR.wit, 800));
  x.restore();
}
function merkje(t) { if (t < 1.5) return; x.save(); x.globalAlpha = clamp((t - 1.5) * 2) * 0.9; const y = VRIJ.boven + 20;
  x.font = `900 38px ${FONT}`; const a = x.measureText("Punch").width; tekst("Punch", 60, y, 38, KLEUR.wit, 900, "left"); tekst("Site", 60 + a, y, 38, KLEUR.roze, 900, "left"); x.restore(); }

// Snelle shots: "a|b|c" verdeelt de regel in gelijke stukken, elk met een eigen beeld.
function deel(r, s) { const d = r.beeld.split("|"); if (d.length === 1) return [r, s]; const len = r.duur / d.length, k = Math.min(d.length - 1, Math.floor(s / len)); return [{ ...r, beeld: d[k], duur: len }, s - k * len]; }
function toonBeeld(r, s, i) { const [r2, s2] = deel(r, s); return BEELD[r2.beeld.split(":")[0]](s2, r2, i); }
// Laadt vooraf de foto's die het beeld op tijd t nodig heeft (pagina's, beelden uit een reeks).
async function bereid(t) {
  const R = T.regels, start = (i) => (i === 0 ? 0 : R[i].van - 0.3);
  let i = R.length - 1; while (i > 0 && t < start(i)) i--;
  const nodig = bronnen(...deel(R[i], t - start(i))); if (i > 0 && t - start(i) < 0.3) nodig.push(...bronnen(...deel(R[i - 1], t - start(i - 1))));
  for (const [bron, breedte] of nodig) await laadBeeld(bron, breedte);
}
// Welk beeld hoort bij tijd t. Een beeld begint iets voor de stem, en vloeit over in het volgende.
function teken(t) {
  achtergrond(t);
  const R = T.regels, start = (i) => (i === 0 ? 0 : R[i].van - 0.3);
  let i = R.length - 1; while (i > 0 && t < start(i)) i--;
  const r = R[i], s = t - start(i), overgang = clamp(s / 0.3);
  if (i > 0 && overgang < 1) { x.save(); x.globalAlpha = 1 - overgang; toonBeeld(R[i - 1], t - start(i - 1), i - 1); x.restore(); }
  x.save(); x.globalAlpha = overgang; x.translate(0, (1 - ease(overgang)) * 40);
  const geenOndertitel = toonBeeld(r, s, i); x.restore();
  if (r.beeld !== "haak" && r.beeld !== "eind") merkje(t);
  if (!geenOndertitel && t >= r.van - 0.12) ondertitel(t, r);
  else if (r.beeld === "eind" && /Bestel|Vraag/.test(r.toon) && t >= r.van - 0.12) ondertitel(t, r);
}

async function start() {
  const [videos, tijdlijn, vrij] = await Promise.all([fetch("/videos.json").then((r) => r.json()), fetch(`/werk/${id}/tijdlijn.json`).then((r) => r.json()), fetch("/vrij.json").then((r) => r.json())]);
  V = videos.find((v) => v.id === id); T = tijdlijn; VRIJ = vrij[V.platform];
  [W, H] = V.formaat === "9:16" ? [1080, 1920] : [1080, 1080]; C.width = W; C.height = H;
  // duur per beeld (voor scrollen en reeksen) en het beschikbare materiaal van reeks 2
  const st = (i) => (i === 0 ? 0 : T.regels[i].van - 0.3);
  T.regels.forEach((r, i) => { r.duur = (i + 1 < T.regels.length ? st(i + 1) : T.duur) - st(i); });
  MATERIAAL = await fetch("/materiaal.json").then((r) => r.json()).catch(() => []);
  for (const naam of new Set(T.regels.map((r) => r.beeld.split(":")[1]).filter((n) => n && MATERIAAL.includes(n))))
    INFO[naam] = await fetch(`/materiaal/${naam}/info.json`).then((r) => r.json());
  // de haak toont meteen beeld en tekst: de eerste regel staat al vanaf 0 s groot in beeld
  if (proef) { for (const t of proef.split(",").map(Number)) { await bereid(t); teken(t); await meld(`/beeld/${id}/${t}`, await new Promise((ok) => C.toBlob(ok, "image/png"))); } await meld("/klaar", id); return; }

  // Beeld per beeld coderen (WebCodecs), niet in echte tijd: elke video krijgt precies 30 beelden per seconde,
  // ook als de pc traag is. maak-video.mjs zet de stukken daarna in een gewone MP4 (mp4.mjs).
  const FPS = 30, HZ = 48000, beelden = Math.ceil(T.duur * FPS);
  const wav = await (await fetch(`/werk/${id}/stem.wav`)).arrayBuffer();
  const ruw = await new OfflineAudioContext(1, 1, HZ).decodeAudioData(wav);
  const om = new OfflineAudioContext(1, Math.ceil(ruw.duration * HZ), HZ); const b = om.createBufferSource(); b.buffer = ruw; b.connect(om.destination); b.start();
  const pcm = (await om.startRendering()).getChannelData(0);

  const stukken = { video: [], audio: [] }, uitleg = {};
  const bewaar = (soort) => (chunk, meta) => { const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d);
    stukken[soort].push({ t: chunk.timestamp, sleutel: chunk.type === "key", d }); if (meta?.decoderConfig?.description) uitleg[soort] = new Uint8Array(meta.decoderConfig.description); };
  let fout = null; const opFout = (e) => { fout = e; };
  const ve = new VideoEncoder({ output: bewaar("video"), error: opFout });
  ve.configure({ codec: "avc1.640028", width: W, height: H, bitrate: Number(new URLSearchParams(location.search).get("br")) || 6000000, framerate: FPS, avc: { format: "avc" }, latencyMode: "quality" });
  const ae = new AudioEncoder({ output: bewaar("audio"), error: opFout });
  ae.configure({ codec: "mp4a.40.2", sampleRate: HZ, numberOfChannels: 1, bitrate: 128000 });

  for (let p = 0; p < pcm.length; p += 1024) { const deel = pcm.slice(p, Math.min(pcm.length, p + 1024));
    const a = new AudioData({ format: "f32-planar", sampleRate: HZ, numberOfFrames: deel.length, numberOfChannels: 1, timestamp: Math.round(p / HZ * 1e6), data: deel }); ae.encode(a); a.close(); }
  for (let n = 0; n < beelden; n++) {
    await bereid(n / FPS); teken(n / FPS);
    const f = new VideoFrame(C, { timestamp: Math.round(n * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
    ve.encode(f, { keyFrame: n % (FPS * 2) === 0 }); f.close();
    while (ve.encodeQueueSize > 4) await new Promise((ok) => setTimeout(ok, 5));
    if (fout) throw fout;
  }
  await ve.flush(); await ae.flush(); if (fout) throw fout;

  // pakket: [4 bytes lengte kop][kop als JSON][alle data achter elkaar]
  const kop = { w: W, h: H, fps: FPS, hz: HZ, beelden, uitleg: { video: [...uitleg.video], audio: [...uitleg.audio] },
    video: stukken.video.map((s) => [s.t, s.sleutel ? 1 : 0, s.d.length]), audio: stukken.audio.map((s) => [s.t, 0, s.d.length]) };
  const kb = new TextEncoder().encode(JSON.stringify(kop)), lengte = new Uint8Array(4); new DataView(lengte.buffer).setUint32(0, kb.length);
  await meld(`/opslaan/${id}`, new Blob([lengte, kb, ...stukken.video.map((s) => s.d), ...stukken.audio.map((s) => s.d)]));
}
start().catch((e) => meld("/fout", `${id}: ${e.stack || e}`));
