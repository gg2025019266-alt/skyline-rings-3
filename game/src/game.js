"use strict";
/* Skyline Rings — original chase-view flight game.
   Take off from the valley strip, thread 12 glowing rings in order,
   then line up on the far runway and land for a scored touchdown.
   Pure canvas, no network, no assets. */
const cv = document.getElementById("cv");
const ctx = cv.getContext("2d");
const W = 1280, H = 800, HORIZON = 330;
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Course: 12 rings down a valley, then a landing strip.
const RINGS = [];
{
  const xs = [0, -60, 70, -110, 40, 130, -40, -140, 90, 0, -80, 30];
  const ys = [90, 130, 80, 160, 110, 190, 140, 90, 170, 120, 80, 70];
  for (let i = 0; i < 12; i++) RINGS.push({ z: 900 + i * 650, x: xs[i], y: ys[i], r: 55, state: "wait" });
}
const STRIP_Z = 900 + 12 * 650 + 700; // far runway threshold
const COURSE_END = STRIP_Z + 900;

const S = {
  phase: "title", // title | roll | fly | land | done | crash
  x: 0, y: 0, z: 0, speed: 0, throttle: 0, pitch: 0, bank: 0,
  vy: 0, score: 0, ring: 0, time: 0, paused: false, msg: "", msgT: 0,
  touchdown: null, best: Number(localStorage.getItem("skyline-best") || 0),
};
const keys = {};
addEventListener("keydown", (e) => {
  keys[e.key.toLowerCase()] = true;
  if (e.key === " ") keys.space = true;
  if (e.key === "Enter" && (S.phase === "title" || S.phase === "done" || S.phase === "crash")) start();
  if (e.key.toLowerCase() === "p") S.paused = !S.paused;
  if (e.key.toLowerCase() === "r") start();
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
});
addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; if (e.key === " ") keys.space = false; });
const down = (...ks) => ks.some((k) => keys[k]);

function start() {
  Object.assign(S, { phase: "roll", x: 0, y: 0, z: 0, speed: 0, throttle: 0, pitch: 0, bank: 0, vy: 0, score: 0, ring: 0, time: 0, paused: false, touchdown: null });
  RINGS.forEach((r) => (r.state = "wait"));
  flash("TAKE OFF!", "Shift = throttle up · pull W at 90 kt");
}
function flash(m, sub) { S.msg = m + (sub ? "\n<small>" + sub + "</small>" : ""); S.msgT = 2.6; }

function step(dt) {
  if (S.paused || S.phase === "title" || S.phase === "done" || S.phase === "crash") return;
  S.time += dt;
  if (down("shift")) S.throttle = clamp(S.throttle + dt * 0.7, 0, 1);
  if (down("control")) S.throttle = clamp(S.throttle - dt * 0.7, 0, 1);
  const boost = keys.space && S.phase !== "roll" ? 55 : 0;
  const target = S.throttle * 210 + boost;
  S.speed = lerp(S.speed, target, dt * (S.phase === "roll" ? 0.55 : 0.8));
  const pitchIn = (down("w", "arrowup") ? 1 : 0) - (down("s", "arrowdown") ? 1 : 0);
  const bankIn = (down("d", "arrowright") ? 1 : 0) - (down("a", "arrowleft") ? 1 : 0);
  S.pitch = lerp(S.pitch, pitchIn, dt * 4);
  S.bank = lerp(S.bank, bankIn, dt * 4);
  S.z += S.speed * dt * 2.2;
  if (S.phase === "roll") {
    S.x = clamp(S.x + S.bank * dt * 26, -46, 46);
    if (S.speed > 88 && pitchIn > 0) { S.phase = "fly"; S.y = 4; flash("AIRBORNE!", "Thread ring 1 — follow the gold ring"); }
    if (S.z > 780 && S.y === 0) crash("Ran off the strip");
    return;
  }
  S.x = clamp(S.x + S.bank * dt * (60 + S.speed * 0.55), -330, 330);
  const lift = (S.speed - 78) / 130;
  S.vy = S.pitch * 95 * clamp(lift + 0.35, 0.15, 1.25) - (lift < 0 ? (0 - lift) * 130 : 0);
  S.y += S.vy * dt;
  if (S.y > 420) { S.y = 420; }
  // Rings
  const r = RINGS[S.ring];
  if (r && S.z >= r.z) {
    const d = Math.hypot(S.x - r.x, S.y - r.y);
    if (d <= r.r) {
      r.state = "hit";
      const pts = 300 + Math.round((1 - d / r.r) * 400) + (d < 14 ? 250 : 0);
      S.score += pts;
      flash(d < 14 ? "BULLSEYE +" + pts : "RING " + (S.ring + 1) + " +" + pts, S.ring === 11 ? "Now land on the far strip" : "");
    } else {
      r.state = "miss";
      flash("MISSED RING " + (S.ring + 1), "Next ring ahead");
    }
    S.ring++;
    if (S.ring >= RINGS.length) S.phase = "land";
  }
  // Ground contact
  if (S.y <= 0) {
    S.y = 0;
    const onStrip = S.z > STRIP_Z - 60 && S.z < COURSE_END && Math.abs(S.x) < 42;
    if (S.phase === "land" && onStrip) {
      const sink = Math.abs(Math.min(0, S.vy));
      const centre = 1 - Math.abs(S.x) / 42;
      const soft = clamp(1 - sink / 55, 0, 1);
      const pts = Math.round(500 + centre * 600 + soft * 700 + (S.speed < 120 ? 300 : 0));
      S.score += pts;
      S.touchdown = { sink: Math.round(sink * 12), centre: Math.round(centre * 100), pts };
      S.phase = "done";
      if (S.score > S.best) { S.best = S.score; localStorage.setItem("skyline-best", String(S.best)); }
      flash("TOUCHDOWN +" + pts, "");
    } else if (S.phase === "land" && S.z > COURSE_END) crash("Overshot the valley");
    else crash(onStrip ? "Touched down too early" : "Hit the valley floor");
  }
  if (S.z > COURSE_END + 400 && S.phase !== "done") crash("Flew past the strip");
}
function crash(why) { S.phase = "crash"; S.crashWhy = why; flash("CRASHED", why + " — Enter to retry"); }

// ---------- rendering ----------
function project(x, y, z) {
  const dz = z - S.z;
  if (dz < 8) return null;
  const s = 620 / dz;
  return { sx: W / 2 + (x - S.x) * s, sy: 400 + (42 - (y - S.y)) * s * 0.8, s, dz };
}
function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 80);
  g.addColorStop(0, "#2b6cb8"); g.addColorStop(0.55, "#7db9e8"); g.addColorStop(1, "#f6d9a8");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON + 80);
  // sun + clouds
  ctx.fillStyle = "#fff3b0"; ctx.beginPath(); ctx.arc(1050, 105, 46, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(255,244,190,.45)"; ctx.beginPath(); ctx.arc(1050, 105, 74, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.88)";
  for (let i = 0; i < 9; i++) {
    const cx = ((i * 317 - S.z * (2 + i % 3)) % 1500 + 1500) % 1500 - 110;
    const cy = 52 + (i * 41) % 170, r = 26 + (i % 4) * 11;
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.9, r * 0.62, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + r, cy - r * 0.4, r * 1.2, r * 0.55, 0, 0, 7); ctx.fill();
  }
  // far ridge
  ctx.fillStyle = "#5d84ad";
  ctx.beginPath(); ctx.moveTo(0, HORIZON + 30);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, HORIZON - 58 - 46 * Math.abs(Math.sin(x * 0.011 + 2)) - ((x * 7) % 29));
  ctx.lineTo(W, HORIZON + 30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.75)";
  for (let x = 40; x < W; x += 128) { const y = HORIZON - 96 - ((x * 7) % 29); ctx.beginPath(); ctx.moveTo(x - 18, y + 20); ctx.lineTo(x, y); ctx.lineTo(x + 18, y + 20); ctx.closePath(); ctx.fill(); }
}
function drawGround() {
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, "#7fae5a"); g.addColorStop(0.5, "#4d8a3d"); g.addColorStop(1, "#2f6428");
  ctx.fillStyle = g; ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // valley walls
  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? "#3d7040" : "#356638";
    ctx.beginPath();
    const top = project(side * 430, 210, S.z + 2600), bot = project(side * 430, 0, S.z + 30);
    if (top && bot) { ctx.moveTo(side < 0 ? 0 : W, HORIZON - 40); ctx.lineTo(top.sx, top.sy); ctx.lineTo(bot.sx, H); ctx.lineTo(side < 0 ? 0 : W, H); ctx.closePath(); ctx.fill(); }
  }
  // field stripes rushing past
  for (let i = 0; i < 26; i++) {
    const z = Math.floor(S.z / 180) * 180 + i * 180;
    const a = project(-430, 0, z), b = project(430, 0, z);
    if (!a || !b) continue;
    ctx.strokeStyle = i % 2 ? "rgba(255,255,210,.20)" : "rgba(20,60,20,.25)";
    ctx.lineWidth = Math.max(1, a.s * 3);
    ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
  }
  // river
  ctx.strokeStyle = "rgba(90,180,240,.8)"; ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const z = S.z + 40 + i * 130;
    const p = project(Math.sin(z * 0.0016) * 210 - 120, 0, z);
    if (!p) continue;
    ctx.lineWidth = Math.max(2, p.s * 26);
    if (i === 0) ctx.moveTo(p.sx, p.sy); else ctx.lineTo(p.sx, p.sy);
  }
  ctx.stroke();
  // trees
  for (let i = 0; i < 60; i++) {
    const z = Math.floor(S.z / 140) * 140 + (i * 137) % 2600;
    const x = ((i * 389) % 760) - 380;
    if (Math.abs(x) < 70) continue;
    const p = project(x, 0, z);
    if (!p || p.sy > H + 40) continue;
    const h = 34 * p.s;
    ctx.fillStyle = "#5a3d22"; ctx.fillRect(p.sx - 2 * p.s, p.sy - h * 0.35, 4 * p.s, h * 0.35);
    ctx.fillStyle = i % 3 ? "#1f5c2e" : "#2a7a3c";
    ctx.beginPath(); ctx.moveTo(p.sx, p.sy - h); ctx.lineTo(p.sx - h * 0.34, p.sy - h * 0.25); ctx.lineTo(p.sx + h * 0.34, p.sy - h * 0.25); ctx.closePath(); ctx.fill();
  }
}
function drawStrip(z0, z1, label) {
  z0 = Math.max(z0, S.z + 24);
  if (z1 <= z0) return;
  const a = project(-42, 0, z0), b = project(42, 0, z0), c = project(42, 0, z1), d = project(-42, 0, z1);
  if (!a || !b || !c || !d) return;
  ctx.fillStyle = "#3c4148";
  ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.lineTo(c.sx, c.sy); ctx.lineTo(d.sx, d.sy); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#f4f6f8"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(d.sx, d.sy); ctx.moveTo(b.sx, b.sy); ctx.lineTo(c.sx, c.sy); ctx.stroke();
  for (let z = z0 + 30; z < z1; z += 90) {
    const p = project(0, 0, z), q = project(0, 0, z + 42);
    if (!p || !q) continue;
    ctx.strokeStyle = "#ffd75e"; ctx.lineWidth = Math.max(2, p.s * 5);
    ctx.beginPath(); ctx.moveTo(p.sx, p.sy); ctx.lineTo(q.sx, q.sy); ctx.stroke();
  }
  const t = project(0, 26, z0);
  if (t && t.dz < 2400) { ctx.fillStyle = "#fff"; ctx.font = "800 " + Math.round(clamp(t.s * 30, 13, 34)) + "px Arial"; ctx.textAlign = "center"; ctx.fillText(label, t.sx, t.sy); }
}
function drawRings() {
  for (let i = RINGS.length - 1; i >= 0; i--) {
    const r = RINGS[i], p = project(r.x, r.y, r.z);
    if (!p || p.dz > 3200) continue;
    const rad = r.r * p.s;
    const isNext = i === S.ring && (S.phase === "fly");
    ctx.lineWidth = clamp(rad * 0.14, 2, 16);
    ctx.strokeStyle = r.state === "hit" ? "rgba(55,214,122,.55)" : r.state === "miss" ? "rgba(255,84,112,.5)" : isNext ? "#ffd75e" : "rgba(255,150,60,.85)";
    if (isNext) { ctx.shadowColor = "#ffd75e"; ctx.shadowBlur = 26; }
    ctx.beginPath(); ctx.ellipse(p.sx, p.sy, rad, rad * 0.94, 0, 0, 7); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = clamp(rad * 0.045, 1, 5);
    ctx.beginPath(); ctx.ellipse(p.sx, p.sy, rad * 0.86, rad * 0.81, 0, 0, 7); ctx.stroke();
    if (rad > 16) {
      ctx.fillStyle = "#fff"; ctx.font = "900 " + Math.round(clamp(rad * 0.5, 13, 44)) + "px Arial"; ctx.textAlign = "center";
      ctx.fillText(String(i + 1), p.sx, p.sy - rad - 8);
    }
    // guide beam to next ring
    if (isNext && p.dz > 120) {
      ctx.strokeStyle = "rgba(255,215,94,.35)"; ctx.lineWidth = 2; ctx.setLineDash([8, 10]);
      ctx.beginPath(); ctx.moveTo(W / 2, H - 210); ctx.lineTo(p.sx, p.sy); ctx.stroke(); ctx.setLineDash([]);
    }
  }
}
function drawPlane() {
  const cx = W / 2, cy = H - 168 + Math.sin(S.time * 2.1) * 4 - S.pitch * 16;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(S.bank * 0.42);
  // shadow handled on ground separately; wings
  const wing = ctx.createLinearGradient(-260, 0, 260, 0);
  wing.addColorStop(0, "#c33"); wing.addColorStop(0.5, "#e8483f"); wing.addColorStop(1, "#c33");
  ctx.fillStyle = wing;
  ctx.beginPath(); ctx.moveTo(-268, 34); ctx.lineTo(-58, -6); ctx.lineTo(58, -6); ctx.lineTo(268, 34); ctx.lineTo(238, 58); ctx.lineTo(-238, 58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff";
  for (const sx of [-196, -128, 128, 196]) ctx.fillRect(sx - 17, 22, 34, 12);
  // tail
  ctx.fillStyle = "#b02a24";
  ctx.beginPath(); ctx.moveTo(-96, 86); ctx.lineTo(96, 86); ctx.lineTo(64, 108); ctx.lineTo(-64, 108); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-12, 44); ctx.lineTo(0, -6); ctx.lineTo(14, 44); ctx.closePath(); ctx.fill();
  // fuselage
  const fus = ctx.createLinearGradient(0, -120, 0, 120);
  fus.addColorStop(0, "#ffffff"); fus.addColorStop(0.6, "#dfe9f2"); fus.addColorStop(1, "#aebfd0");
  ctx.fillStyle = fus;
  ctx.beginPath(); ctx.ellipse(0, 8, 42, 118, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#e8483f"; ctx.beginPath(); ctx.ellipse(0, -96, 30, 34, 0, 0, 7); ctx.fill();
  // canopy
  const can = ctx.createLinearGradient(0, -70, 0, 10);
  can.addColorStop(0, "#bfe6ff"); can.addColorStop(1, "#2b6cb8");
  ctx.fillStyle = can; ctx.beginPath(); ctx.ellipse(0, -26, 27, 46, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.beginPath(); ctx.ellipse(-9, -44, 8, 22, -0.3, 0, 7); ctx.fill();
  // prop blur
  if (S.speed > 4) {
    ctx.strokeStyle = "rgba(40,40,50,.35)"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(0, -118, 74, 13, 0, 0, 7); ctx.stroke();
  }
  ctx.restore();
  // ground shadow
  const sh = project(S.x, 0, S.z + 130);
  if (sh) {
    ctx.fillStyle = "rgba(0,0,0," + clamp(0.4 - S.y / 900, 0.06, 0.4) + ")";
    ctx.beginPath(); ctx.ellipse(W / 2, Math.min(H - 40, sh.sy + 130), 120, 20, 0, 0, 7); ctx.fill();
  }
}
function drawTitle() {
  ctx.fillStyle = "rgba(6,18,36,.45)"; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd75e"; ctx.font = "900 92px Arial";
  ctx.fillText("SKYLINE RINGS", W / 2, 240);
  ctx.fillStyle = "#fff"; ctx.font = "700 34px Arial";
  ctx.fillText("12 rings · valley course · scored landing", W / 2, 300);
  ctx.font = "600 24px Arial"; ctx.fillStyle = "#cfe8ff";
  ctx.fillText("Take off, thread every gold ring in order, then grease the landing.", W / 2, 368);
  ctx.fillText("Centre hits and a soft, centred touchdown earn the big points.", W / 2, 406);
  ctx.fillStyle = "#37d67a"; ctx.font = "900 36px Arial";
  ctx.fillText("PRESS ENTER TO FLY", W / 2, 500);
  if (S.best) { ctx.fillStyle = "#ffd75e"; ctx.font = "700 24px Arial"; ctx.fillText("Best score: " + S.best, W / 2, 552); }
}
function drawEnd() {
  ctx.fillStyle = "rgba(6,18,36,.5)"; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  const hits = RINGS.filter((r) => r.state === "hit").length;
  ctx.fillStyle = S.phase === "done" ? "#37d67a" : "#ff5470"; ctx.font = "900 76px Arial";
  ctx.fillText(S.phase === "done" ? "FLIGHT COMPLETE" : "CRASHED", W / 2, 230);
  ctx.fillStyle = "#fff"; ctx.font = "700 32px Arial";
  ctx.fillText("Rings " + hits + " / 12      Time " + fmtTime(S.time), W / 2, 310);
  if (S.touchdown) ctx.fillText("Touchdown: sink " + S.touchdown.sink + " fpm · centre " + S.touchdown.centre + "% · +" + S.touchdown.pts, W / 2, 362);
  if (S.crashWhy && S.phase === "crash") ctx.fillText(S.crashWhy, W / 2, 362);
  ctx.fillStyle = "#ffd75e"; ctx.font = "900 64px Arial";
  ctx.fillText("SCORE " + S.score, W / 2, 470);
  const grade = S.score >= 6500 ? "S — Skyline ace" : S.score >= 5000 ? "A — Smooth operator" : S.score >= 3500 ? "B — Valley regular" : S.score >= 1800 ? "C — Getting there" : "D — Keep practising";
  ctx.font = "800 34px Arial"; ctx.fillStyle = "#fff"; ctx.fillText(grade, W / 2, 530);
  ctx.fillStyle = "#37d67a"; ctx.font = "900 30px Arial"; ctx.fillText("ENTER — FLY AGAIN", W / 2, 610);
}
function fmtTime(t) { const m = Math.floor(t / 60), s = t - m * 60; return m + ":" + s.toFixed(1).padStart(4, "0"); }
function hud() {
  $("phase").textContent = S.paused ? "PAUSED" : { title: "READY", roll: "TAKEOFF", fly: "RING " + Math.min(12, S.ring + 1) + " / 12", land: "LANDING", done: "COMPLETE", crash: "CRASHED" }[S.phase];
  $("spd").textContent = Math.round(S.speed);
  $("alt").textContent = Math.round(S.y * 3.2);
  $("vs").textContent = Math.round(S.vy * 12);
  $("hdg").textContent = String(90 + Math.round(S.bank * 18)).padStart(3, "0") + "°";
  $("thr").style.width = Math.round(S.throttle * 100) + "%";
  $("thrv").textContent = Math.round(S.throttle * 100) + "%";
  $("score").textContent = "SCORE " + S.score;
  $("rings").textContent = RINGS.filter((r) => r.state === "hit").length + " / 12";
  $("time").textContent = fmtTime(S.time);
  const r = RINGS[S.ring];
  $("next").textContent = S.phase === "land" ? Math.max(0, Math.round(STRIP_Z - S.z)) + " m strip" : r ? Math.max(0, Math.round(r.z - S.z)) + " m" : "—";
  $("best").textContent = S.best || "—";
  $("pips").innerHTML = RINGS.map((rr, i) => '<i class="' + (rr.state === "hit" ? "hit" : rr.state === "miss" ? "miss" : i === S.ring ? "now" : "") + '"></i>').join("");
  $("msg").innerHTML = S.msgT > 0 ? S.msg : "";
}
function render() {
  drawSky(); drawGround();
  drawStrip(-80, 760, "SKYLINE FIELD");
  drawStrip(STRIP_Z, COURSE_END, "LAND HERE");
  drawRings(); drawPlane();
  if (S.phase === "title") drawTitle();
  if (S.phase === "done" || S.phase === "crash") drawEnd();
  hud();
}
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  if (S.msgT > 0) S.msgT -= dt;
  step(dt); render();
  requestAnimationFrame(frame);
}
// Demo poses for screenshots / verification: ?demo=title|roll|ring|land|done
const demo = new URLSearchParams(location.search).get("demo");
if (demo === "roll") { start(); Object.assign(S, { speed: 96, throttle: 1, z: 420, y: 0, time: 6.4 }); }
if (demo === "ring") { start(); Object.assign(S, { phase: "fly", speed: 168, throttle: 0.82, z: RINGS[4].z - 520, x: RINGS[4].x - 18, y: RINGS[4].y - 8, ring: 4, score: 2350, time: 41.2, bank: 0.35 }); RINGS.forEach((r, i) => { if (i < 4) r.state = i === 2 ? "miss" : "hit"; }); flash("RING 5 AHEAD", "Centre it for the bullseye bonus"); }
if (demo === "land") { start(); Object.assign(S, { phase: "land", speed: 112, throttle: 0.34, z: STRIP_Z - 620, x: 9, y: 64, ring: 12, score: 5120, time: 88.6, vy: -14 }); RINGS.forEach((r, i) => (r.state = i === 7 ? "miss" : "hit")); flash("FINAL APPROACH", "Centreline · gentle sink · slow"); }
if (demo === "done") { start(); Object.assign(S, { phase: "done", speed: 0, throttle: 0, z: STRIP_Z + 420, x: 4, y: 0, ring: 12, score: 6880, time: 97.3, msg: "", msgT: 0, touchdown: { sink: 96, centre: 90, pts: 1760 } }); RINGS.forEach((r, i) => (r.state = i === 7 ? "miss" : "hit")); }
window.__game = { S, RINGS, start, step, STRIP_Z };
requestAnimationFrame(frame);
