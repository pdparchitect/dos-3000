"use strict";
(() => {
const $ = (id) => document.getElementById(id), enc = new TextEncoder(), dec = new TextDecoder("latin1");
const cfg = { card: "svga_et4000", speed: "30000", tube: 1, flat: 0, bare: false, model: MODELS[0].id, tint: null, capture: false }; let ci = null, up = false, drives = [], images = [], disk = "", lastTree = null, stopping = false;
const touchy = navigator.maxTouchPoints > 0 && matchMedia("(pointer: coarse)").matches;
const ops = (list, rescan) => ({ type: "noodle-fs", ops: list, rescan });
let NAME = document.title;                                 // the computer's name comes from "title" in noodlet.json and nowhere else
// On its web page (a frame of no origin, with nothing but its own files) there is no folder, no Finder and no window to close, and files last until the page goes.
const WEB = !(window.noodle && noodle.features && noodle.features.includes("network")), MAC = /Mac|iPhone|iPad/.test(navigator.platform), LASTS = "Files here last until you close this page.";
const unzipped = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u.split("/").pop()} didn't arrive. Check the connection and try again.`); return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); };
let toastT; function toast(t, long) { const e = $("toast"); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (e.hidden = true), long ? 9000 : 2600); }

// ---------- the machine as the drives see it ----------
let busy = 0;
const machine = {
  read: (p) => ci.fsReadFile(p).catch(() => null), put: (p, u, at) => ci.fsWriteFile(p + "\u0001" + at, u.slice()),
  remove: async (p) => ci.sendBackendEvent(ops([["unlink", p]])), rescan() {},
  tell: toast, saving(on) { busy += on ? 1 : -1; touchDisk(); },
};
const dig = (t, path) => path.split("/").filter(Boolean).reduce((n, x) => n && (n.nodes || []).find((c) => c.name === x), t);
let job = Promise.resolve();
const inTurn = (f) => (job = job.then(f, f));
async function out(now) { if (!ci || !up) return 0; const t = await Promise.race([ci.fsTree(), nap(4000)]); if (!t) return 0; lastTree = t; let n = 0; for (const d of drives) { const node = dig(t, d.store); if (node) n += await d.push(machine, node, now); } await printer(t, now); return n; }
async function into(loud) { if (!ci || !up) return; let n = 0; for (const d of drives) n += await d.pull(machine); if (n) machine.rescan(); showDisks(); if (loud) toast(n ? `${n} file${n > 1 ? "s" : ""} updated from the folder` : "The folder is up to date"); else if (n) toast(`${n} file${n > 1 ? "s" : ""} arrived${WEB ? "" : " from the Mac"}`); return n; }
const flush = () => inTurn(() => out(true));

// ---------- printer ----------
let sheetNo = 0, printing = false;
async function printer(t, now) {
  const n = dig(t, "printer/LPT1.TXT"); if (!n) return; printing = n.busy;          // the engine closes the file two seconds after the last page and starts it afresh for the next job
  const stamp = n.size + "@" + n.mtime; if (!n.size || stamp === printer.done || (n.busy && !now)) return;
  const u = await machine.read("printer/LPT1.TXT"); printer.done = stamp; if (!u || !u.length) return;
  const used = await data.list("A/Printed/"); do sheetNo++; while (used.some((e) => e.path.includes(`Print ${String(sheetNo).padStart(3, "0")}.`)));
  const name = `A/Printed/Print ${String(sheetNo).padStart(3, "0")}`; machine.saving(true);
  try {
    if (/^\s*(\x1b%-12345X[^%]*)?%!/.test(dec.decode(u.subarray(0, 300)))) await data.write(name + ".ps", u);
    else { await data.write(name + ".txt", enc.encode(printed(u).map((p) => Array.from(p, (l) => Array.from(l || [], (c) => (c ? c.c : " ")).join("").replace(/ +$/, "")).join("\n")).join("\n\f"))); await data.write(name + ".pdf", pdf(printed(u))); }
    toast("Printed to A:, in the folder “Printed”", true);
  } finally { machine.saving(false); }
}

// ---------- power on ----------
async function programs() {                             // C: as it comes: one file with everything, listed in index.json
  const [i, b] = await Promise.all([fetch("programs/index.json").then((r) => r.json()), unzipped("programs/drive-c.bin")]); let at = 0;
  return i.map(([path, size, when]) => { let bytes = new Uint8Array(b, at, size); at += size; if (/^(AUTOEXEC\.BAT|GUIDE\.TXT|DEMO\/README\.TXT)$/.test(path)) { let t = dec.decode(bytes).replace(/@NAME@/g, NAME); if (WEB) for (const [a, b] of WEBTEXT) t = t.replace(a, b); bytes = enc.encode(t); size = bytes.length; } return { path, size, bytes, at: when }; });
}
const README = () => `DRIVE A:

Put DOS programs and documents in this folder and they are on drive A:
in ${NAME}. Folders work too. New files show up in DOS within
a few seconds, even while it is running.

Anything a DOS program saves on A: appears here as a normal file.

 - Long names are shortened for DOS: "Letter to Ann.txt" is LETTER~1.TXT.
 - Deleting in DOS only hides a file from DOS. Delete it here to get rid
   of it.
 - If a file is changed here and in DOS at the same time, both are kept.
 - What DOS replaces is copied to the folder "Backups" next to this one.
 - Files over 16 MB are left out.
 - Programs on several floppies: make a folder for each, such as DISK1
   and DISK2, and choose the disk from the computer's menu. Floppy images (.img)
   work the same way.
`;
const WEBTEXT = [["your folder on the Mac\r\n  C: ", "for your own files\r\n  C: "], ["your folder on the Mac", "your own files, until you close the page"], ["  Put each floppy in its own folder in A on the Mac, such as DISK1 and\r\n  DISK2. Click", "  Put each floppy in its own folder, such as DISK1 and DISK2, and drop\r\n  the folders on the computer. Click"], ["Then they are ordinary\r\nfiles on your Mac too.", "On a web\r\npage they last until you close it."], ["Each print-out\r\n  becomes a PDF and a text file in A, in the folder Printed.", "Each print-out\r\n  becomes a text file in A, in the folder Printed."]];
const WEBREADME = () => `DRIVE A:

Drop DOS programs, folders or zips on the computer and they are on
drive A: a few seconds later.

This is the web page, so files last only until you close it. The
installed ${NAME} keeps them in an ordinary folder.
`;
async function boot() {
  if (typeof WebAssembly.Suspending !== "function" || window.__plain) throw new Error(WEB ? "It needs a newer browser:\nChrome or Edge 137, Firefox 153, or Safari 27." : "It needs macOS 27 or iOS 27, or later.");
  $("note").textContent = ""; stopping = false; booting = true;
  for (const [k, d] of Object.entries(cfg)) { const v = await noodle.storage.get(k); if (v != null) cfg[k] = v; } apply();
  await fontReady; beamOn(); const say = [NAME, "", "16384K memory"]; selfTest(say); let all = await data.list(""); for (const l of WEB ? ["A"] : ["A", "D"]) if (!all.some((e) => e.path.startsWith(l + "/"))) await data.write(l + "/README.TXT", enc.encode((WEB ? WEBREADME() : l === "A" ? README() : README().split("\n\n").slice(0, 3).join("\n\n").replace(/A:/g, l + ":") + "\n").replace(/\n/g, "\r\n")));
  all = await data.list(""); const letters = [...new Set(all.map((e) => (e.path.match(/^([AD-Y])\//) || [])[1]).filter(Boolean))].sort();
  drives = [new Drive("C", { base: await programs() }), ...letters.map((l) => new Drive(l))];
  const init = []; for (const d of drives) init.push(...(await d.load((n, of) => { if (of > 20 && n % 10 && n < of) return; selfTest([...say, `Drive ${d.letter}:  ${n} of ${of} files`]); touchDisk(); }))); selfTest([...say, ...drives.map((d) => `Drive ${d.letter}:  ${d.files.size} file${d.files.size === 1 ? "" : "s"}`)]);
  disk = ""; findDisks();
  const pics = (await noodle.storage.get("images")) === true && images.length, a = drives.find((d) => d.letter === "A");
  const links = [["mkdir", "drives"], ["mkdir", "printer"], ...drives.flatMap((d) => [["mkdir", "store/" + d.letter], ...d.dirs.map((x) => ["mkdir", d.store + d.toDos(x)]), ["link", "store/" + d.letter, "drives/" + d.letter]])];
  init.push({ path: "noodle-fs.json", contents: enc.encode(JSON.stringify(ops(links))) }, { path: "printer/LPT1.TXT", contents: new Uint8Array(0) });
  const lines = ["@echo off", "mount c drives/C -nocachedir >nul", ...(pics ? [`imgmount a ${images.map((i) => `"store/A/${i}"`).join(" ")} -t floppy >nul`, "mount b drives/A -nocachedir >nul"] : ["mount a drives/A -t floppy -size 512,64,960,960 -nocachedir >nul"]), ...drives.filter((d) => !"AC".includes(d.letter)).map((d) => `mount ${d.letter.toLowerCase()} drives/${d.letter} -nocachedir >nul`), "c:", "set PATH=C:\\DOS;C:\\APPS;Z:\\;Z:\\SYSTEM;Z:\\BIN;Z:\\DOS", "set PROMPT=$P$G", "set TEMP=C:\\TEMP", "set TMP=C:\\TEMP", ":on", "@Z:\\COMMAND.COM /K C:\\DOS\\START.BAT", "@cls", "@echo.", `@echo   The computer is switched off${WEB ? "" : ", and your files are being saved"}.`, "@echo.", "@pause", "@cls", "@goto on"];
  const conf = `[sdl]\nautolock=false\nmouse_emulation=${cfg.capture ? "locked" : "integration"}\n[dosbox]\nmachine=${cfg.card}\nmemsize=16\nstartbanner=false\nquit warning=false\n[render]\naspect=false\n[cpu]\ncore=auto\ncputype=pentium\ncycles=fixed ${cfg.speed}\n[mixer]\nrate=44100\n[sblaster]\nsbtype=sb16\noplmode=auto\n[dos]\nver=6.22\nxms=true\nems=true\numb=true\nlfn=false\nshare=true\nfiles=200\n[parallel]\nparallel1=file file:/home/web_user/printer/LPT1.TXT timeout:2000\n[autoexec]\n${lines.join("\n")}\n`;
  init.unshift({ dosboxConf: conf, jsdosConf: { version: "8" } }); const em = await engine(); em.pathPrefix = new URL("engine/", location.href).href;
  const own = window.Worker; if (WEB) { if (runs) runs.terminate(); window.Worker = class extends own { constructor(...a) { super(...a); runs = this; } }; }      // in the page itself the engine before has to be stopped outright
  try { ci = await em.dosboxXJspiWorker(init, {}); } finally { window.Worker = own; } up = true; const ev = ci.events();
  ev.onFrameSize(frameSize); ev.onFrame(frame); ev.onSoundPush(sound); ev.onStdout((m) => { log.push(m); if (m.includes("is switched off")) setTimeout(() => ci && off(), 1100); if (log.length > 400) log.splice(0, 200); }); ev.onMessage((k, ...x) => { if (k === "log") { if (String(x[0]).startsWith("[disk]")) touchDisk(); return; } if (k !== "log") log.push(`[${k}] ${x.join(" ")}\n`); });
  ev.onExit(() => off()); frameSize(ci.width(), ci.height()); $("note").textContent = ""; booting = false; showDisks(); focus();
  if (WEB && !told) { told = true; setTimeout(() => toast(LASTS, true), 2500); }
}
let told = false;
let room_ = null;                                       // every start gets a fresh frame for the engine: a second one in the same page runs very slowly
let runs = null; const build = () => unzipped("engine/wdosbox-x-jspi.bin").then((b) => WebAssembly.compile(b));      // compiled for each start: one compiled copy used twice gets slower every time
async function engine() { const [em, wasmModule] = await Promise.all([WEB ? inPage() : inFrame(), build()]), one = async () => ({ wasmModule }); em.wasmModulesPromise = Promise.resolve({ dosboxxJspi: one }); return em; }
// a web page may not open frames, so there the script runs in the page itself, afresh for every start
function inPage() { return new Promise((ok, no) => { const s = document.createElement("script"); s.onload = () => { s.remove(); window.emulators ? ok(window.emulators) : no(new Error("The engine didn't load.")); }; s.onerror = () => no(new Error("The engine didn't load.")); s.src = "engine/emulators.js"; document.body.append(s); }); }
function inFrame() { if (room_) room_.remove(); return new Promise((ok, no) => { const f = room_ = document.createElement("iframe"); f.hidden = true; f.onload = () => (f.contentWindow && f.contentWindow.emulators ? ok(f.contentWindow.emulators) : no(new Error("The engine didn't load."))); f.onerror = no; f.src = "engine/frame.html"; document.body.append(f); }); }
const log = []; log.length = 0;
async function off() { if (stopping) return; stopping = true; beamOff(); const c = ci; try { await Promise.race([flush(), nap(6000)]); } catch (e) {} up = false; ci = null; try { c.exit(); } catch (e) {} blankPicture(); lampsNow(); }
async function restart() { await flush(); stopping = true; up = false; const c = ci; ci = null; beamOff(); try { await Promise.race([Promise.all([c && c.exit(), nap(700)]), nap(1500)]); } catch (e) {} blankPicture(); await start(); }
let booting = false; const start = async () => { if (booting) return; try { imaged = (await noodle.storage.get("images")) === true; await boot(); if (!images.length && imaged) { imaged = false; await noodle.storage.set("images", false); showDisks(); } } catch (e) { booting = false; stopping = true; console.error(e); lampsNow(); $("note").textContent = "The computer didn't start.\n" + (e.message || e); } };
const switchOn = () => { if (!ci && !booting) start(); };

// ---------- disks in drive A: ----------
const NUM = (s) => s.replace(/\d+/g, (x) => x.padStart(6, "0"));
function findDisks() { const a = drives.find((d) => d.letter === "A"); images = [...a.files.keys()].filter((f) => /\.(IMG|IMA|DSK|FLP)$/.test(f)).sort((x, y) => (NUM(x) < NUM(y) ? -1 : 1)); a.tops = [...new Set([...a.files.keys()].filter((f) => f.includes("/")).map((f) => f.split("/")[0]))].filter((x) => x !== "PRINTED").sort((x, y) => (NUM(x) < NUM(y) ? -1 : 1)); const w = [...new Set([...a.files.keys()].filter((f) => f.split("/").length > 2).map((f) => f.split("/").slice(0, 2).join("/")))].filter((x) => /\/(DISK|DISC|D|FLOPPY)?_?-?\d{1,2}$/.test(x)); a.tops.push(...w); }
let imaged = false;
function diskList() {
  const a = drives.find((d) => d.letter === "A"); if (!a) return []; const l = [["Whole folder", ""], ...a.tops.map((t) => [a.toReal(t).replace("/", " / "), t])];
  if (images.length) l.push([imaged ? "Next floppy image" : `Use ${images.length} floppy image${images.length > 1 ? "s" : ""}`, "*img"]); if (imaged) l.push(["Back to the folder", "*folder"]); return l;
}
function showDisks() { if (drives.length) findDisks(); }
async function chooseDisk(v) {
  focus(); if (!ci) return;
  if (v === "*img") { if (imaged) { ci.sendBackendEvent({ type: "wc-trigger-event", event: "hand_swapimg" }); toast("Next floppy is in drive A:"); showDisks(); } else { await noodle.storage.set("images", true); toast("Restarting with the floppy images in A:"); restart(); } return; }
  if (v === "*folder") { await noodle.storage.set("images", false); return restart(); }
  disk = v; await flush(); ci.sendBackendEvent(ops([["link", "store/A" + (v ? "/" + v : ""), "drives/A"]])); touchDisk(); toast(v ? `${v.replace("/", "\\")} is now in drive A:` : "Drive A: shows the whole folder");
}

// ---------- picture ----------
const src = { width: 0, height: 0 }, LEVEL = [0, 0.62, 1], cv = $("gl"); let img = null, frames = 0, gfx = null, fresh = false, looping = false, drew = 0;
const calm = matchMedia("(prefers-reduced-motion: reduce)"), inWindow = !!(window.noodle && noodle.features && noodle.features.includes("window")) && !touchy;
let beam = 0, beamT = 0, beamFrom = 0, settle = 0, lampPower = 0, lampDisk = 0, diskT = 0, heat = 0, fine = 1, slow = 0, lastT = 0;
function touchDisk() { diskT = performance.now(); go(); }
const lampsNow = () => { settle = 30; go(); };
function beamOn() { beam = 1; beamT = performance.now(); go(); } function beamOff() { beam = 0; beamT = performance.now(); go(); }
function blankPicture() { if (img) { for (let i = 0; i < img.length; i += 4) img[i] = img[i + 1] = img[i + 2] = 0; fresh = true; } settle = 30; go(); }
function frameSize(w, h) { if (!w || !h) return; src.width = w; src.height = h; img = new Uint8ClampedArray(w * h * 4); for (let i = 3; i < img.length; i += 4) img[i] = 255; if (gfx) gfx.shape(w, h); fresh = true; settle = 12; go(); }
let cameAt = 0;                                         // the afterglow is only drawn out while the picture keeps changing, not for a blinking cursor
function frame(rgb, rgba) { const d = img; if (!d) return; const n = src.width * src.height; frames++; if (rgba) { d.set(rgba.subarray(0, n * 4)); for (let i = 3; i < n * 4; i += 4) d[i] = 255; } else if (rgb) for (let i = 0, a = 0, b = 0; i < n; i++, a += 4) { d[a] = rgb[b++]; d[a + 1] = rgb[b++]; d[a + 2] = rgb[b++]; } fresh = true; { const t = performance.now(); settle = t - cameAt < 180 ? 7 : 2; cameAt = t; } watched(); go(); }
let away = false; addEventListener("hiddenchange", (e) => { away = !!(e.detail && e.detail.hidden); if (!away) { settle = 4; go(); } });      // nothing is drawn while the window is put away
function go() { if (!looping && !away) { looping = true; requestAnimationFrame(paint); setTimeout(() => looping && performance.now() - drew > 200 && paint(performance.now()), 220); } }
const ease = (k) => 1 - (1 - k) ** 3, mid = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
function shape(now) {                                   // the picture opens from a bright line as the tube warms, and falls to a dot when it goes off
  const t = (now - beamT) / 1000; if (calm.matches || !level()) return [1, 1, beam ? mid(t, 0, .15) : 1 - mid(t, 0, .15)];
  if (beam) { const x = ease(mid(t, .10, .38)), y = ease(mid(t, .34, .80)); return [.02 + .98 * x, .004 + .996 * y, mid(t, .08, .3) * (1 + 1.3 * (1 - mid(t, .3, 1.1))) * (.35 + .65 * mid(t, .3, 1.7))]; }
  const y = 1 - ease(mid(t, 0, .20)), x = 1 - ease(mid(t, .16, .42)); return [.006 + .994 * x, .005 + .995 * y, (1 + 1.6 * mid(t, 0, .2)) * (1 - mid(t, .40, .62))];
}
function paint(now) {
  if (!looping) return; now = performance.now(); if (now - drew < 15) { requestAnimationFrame(paint); return; } looping = false; const dt = Math.min(100, now - drew), before = drew; drew = now; if (!gfx || !box) return;
  const onNow = up || booting ? 1 : 0, diskNow = busy > 0 || now - diskT < 85 || diskT > before ? 1 : 0, k = 1 - Math.exp(-dt / 28); lampPower += (onNow - lampPower) * k; lampDisk += (diskNow - lampDisk) * k; heat += (onNow - heat) * (1 - Math.exp(-dt / (onNow ? 900 : 500)));
  if (fresh && img) { gfx.picture(img); fresh = false; } const s = shape(now), moving = now - beamT < 1900;
  if (dt < 60 && dt > 26) slow++; else if (dt < 20) slow = Math.max(0, slow - .5); if (slow > 24 && fine > .6) { fine *= .82; slow = 0; fit(); }   // a slow machine gets a slightly softer case, never a slower one. Before the drawing, as a new size wipes the picture
  count++; gfx.draw({ level: level(), fade: settle > 1 ? Math.pow(.5, dt / 14) : 0, bare, model, amber: amber(), glass: glassPx, box, beam: s, heat, power: lampPower, disk: lampDisk });
  if (settle > 0) settle--; if (settle > 0 || fresh || moving || Math.abs(onNow - lampPower) > .01 || Math.abs(diskNow - lampDisk) > .01 || Math.abs(onNow - heat) > .01) go(); else if (diskNow) setTimeout(go, 90);
}
// The few lines a computer shows while it checks itself. They stand on the glass until DOS draws its first picture.
function selfTest(lines) {
  if (!glyphs || up) return; frameSize(720, 400); lines.forEach((t, r) => [...t].forEach((ch, c) => { const g = glyphs[CP437.indexOf(ch)]; if (!g) return; for (let y = 0; y < 16; y++) { const v = parseInt(g.slice(y * 2, y * 2 + 2), 16); for (let x = 0; x < 8; x++) if (v & (128 >> x)) { const o = (((r + 1) * 16 + y) * 720 + (c + 2) * 9 + x) * 4; img[o] = img[o + 1] = img[o + 2] = 170; } } })); fresh = true; settle = 12; go();
}
// ---------- where things are ----------
let count = 0, bare = false, box = null, glassPx = null, inkSize = "";
let model = MODELS[0], keysOn = touchy, line3 = "";
const PLAIN = "window", plain = () => cfg.model === PLAIN, level = () => LEVEL[plain() ? cfg.flat : cfg.tube];      // "Just a window" keeps its own choice of screen, flat to begin with
const amber = () => (cfg.tint == null ? !plain() && model.screen === "amber" : cfg.tint === "amber");
const full = () => innerWidth >= screen.width - 1 && innerHeight >= screen.height - 80 && inWindow;
const BAR = 38;
function fit() {
  const vv = window.visualViewport, W = innerWidth, H = Math.round(Math.min(innerHeight, vv ? vv.height : innerHeight)), room = Math.max(80, H - $("tray").offsetHeight); if (!W) return; const F = full(), win = plain() && !F && !touchy;
  bare = plain() || F || (touchy && room < 430 && W > room); const c = document.body.classList; c.toggle("bare", bare); c.toggle("win", win); c.toggle("full", F);
  const r = Math.min(devicePixelRatio || 1, 2) * fine; let L = 0, T = 0, cw = W, ch = room, x, y, w, h, gx, gy, gw, gh; const at = (e, a, b, c, d) => Object.assign($(e).style, { left: a + "px", top: b + "px", width: c + "px", height: d + "px" });
  if (win) {                                              // an ordinary window around the picture: as large as fits, with nothing left over at the sides
    cw = Math.floor(Math.min(W, (room - BAR) * 4 / 3)); ch = Math.round(cw * 3 / 4); L = Math.round((W - cw) / 2); T = Math.round((room - ch - BAR) / 2); at("frame", L, T, cw, ch + BAR); at("bar", L, T, cw, BAR); T += BAR;
  }
  at("gl", L, T, cw, ch); cv.width = Math.max(2, Math.round(cw * r)); cv.height = Math.max(2, Math.round(ch * r));
  if (bare) { gw = Math.min(cw, ch * 4 / 3); gh = gw * 3 / 4; gx = (cw - gw) / 2; gy = (ch - gh) / 2; x = y = 0; w = cw; h = ch; }
  else { const R = Machine.aspect(model); w = Math.min(W, room * R); h = w / R; x = (W - w) / 2; y = touchy && room > h ? Math.min((room - h) / 2, 40) : (room - h) / 2; const G = Machine.glass(model); gx = x + G.x * w; gy = y + G.y * h; gw = G.w * w; gh = G.h * h; }
  box = [x * r, y * r, w * r, h * r]; glassPx = [gx * r, gy * r, gw * r, gh * r]; at("screen", L + gx, T + gy, gw, gh); at("case", x, y, w, h); for (const [n, [a, b, z, c, d]] of Object.entries(model.spots)) { const [u, v] = Machine.at(model, a, b, z), k = 1 / (model.hi[0] - model.lo[0]); at(n, x + u * w - c * k * w / 2, y + v * h - d * k * w / 2, c * k * w, d * k * w); }
  if (!bare) print(Math.round(w * r)); settle = 2; go();
}
function print(w) {                                     // the lettering on the plastic: the name and the two key signs
  if (!gfx) return; w = Math.min(2048, Math.max(400, w)); const key = w + NAME + model.id; if (key === inkSize) return; inkSize = key; const h = Math.round(w / Machine.aspect(model)), c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), u = w / (model.hi[0] - model.lo[0]), P = (a, b, z) => { const [i, j] = Machine.at(model, a, b, z); return [i * w, j * h]; }, sp = (v) => { if ("letterSpacing" in x) x.letterSpacing = v + "px"; };
  const FACE = '"Helvetica Neue", Helvetica, Arial, sans-serif', m = NAME.match(/^(.*?)\s*(\d[\w-]*)$/), word = m ? m[1] : NAME, num = m ? m[2] : "", [ax, ay, az, k, color] = model.badge, [bx, by] = P(ax, ay, az), size = k * u; x.textBaseline = "alphabetic";
  x.fillStyle = color; sp(size * .05); x.font = `700 ${size}px ${FACE}`; x.fillText(word, bx, by); const end = bx + x.measureText(word).width + size * .20; if (num) { sp(size * .10); x.font = `300 ${size}px ${FACE}`; x.fillText(num, end, by); } sp(0);
  x.lineCap = "round"; const [s1, s2, k2] = model.signs, R = .0125 * u * k2; x.lineWidth = .0052 * u * k2; const [q1, q2, q3] = model.spots.power, [r1, r2, r3] = model.spots.menuB; let [px, py] = P(q1, q2 + .002, q3 + .004); x.strokeStyle = s1; x.beginPath(); x.arc(px, py, R, -Math.PI / 2 + .62, Math.PI * 1.5 - .62); x.stroke(); x.beginPath(); x.moveTo(px, py - R * 1.25); x.lineTo(px, py - R * .15); x.stroke();
  x.strokeStyle = s2; [px, py] = P(r1, r2 + .002, r3 + .004); for (const d of [-1, 0, 1]) { x.beginPath(); x.moveTo(px - R * 1.05, py + d * R * .72); x.lineTo(px + R * 1.05, py + d * R * .72); x.stroke(); }
  gfx.ink(c);
}
const draws = () => { settle = 30; go(); };
let asked = 0; async function useModel(id) { const m = MODELS.find((x) => x.id === id) || model, n = ++asked; if (!gfx) return; const put = await gfx.art("models/" + m.id); if (n !== asked) return; put(); model = m; fit(); draws(); }
async function look() { try { gfx = Machine.make(cv); } catch (e) { console.error("picture", e); } if (!gfx) { $("note").textContent = "This device can't draw the screen."; return; } for (const k of ["tube", "flat", "bare", "model", "tint", "capture"]) { const v = await noodle.storage.get(k); if (v != null) cfg[k] = v; } if (cfg.bare) { cfg.model = PLAIN; cfg.bare = false; noodle.storage.set("model", PLAIN); noodle.storage.set("bare", false); }      // the older way of asking for the same thing
  document.body.classList.toggle("glassy", inWindow); apply(); await useModel(cfg.model); macMenu(); document.body.classList.add("ready"); }
cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); setTimeout(() => location.reload(), 300); });
addEventListener("resize", () => fit()); if (window.visualViewport) visualViewport.addEventListener("resize", () => fit());

// ---------- sound ----------
let ac = null, vol = null, next = 0;
const wake = () => { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: ci ? ci.soundFrequency() : 44100 }); vol = ac.createGain(); vol.gain.value = 1; vol.connect(ac.destination); } if (ac.state !== "running") ac.resume().catch(() => {}); };
let heard = 0;
function sound(s) { let m = 0; for (let i = 0; i < s.length; i += 16) m = Math.max(m, Math.abs(s[i])); heard = Math.max(heard, m); if (!ac || ac.state !== "running" || !ci) return; const b = ac.createBuffer(1, s.length, ci.soundFrequency()); b.getChannelData(0).set(s); const n = ac.createBufferSource(); n.buffer = b; n.connect(vol); const t = ac.currentTime; if (next < t + 0.01) next = t + 0.06; if (next > t + 0.35) return; n.start(next); next += b.duration; }

// ---------- keyboard ----------
const K = { Escape: 256, Enter: 257, Tab: 258, Backspace: 259, Insert: 260, Delete: 261, ArrowRight: 262, ArrowLeft: 263, ArrowDown: 264, ArrowUp: 265, PageUp: 266, PageDown: 267, Home: 268, End: 269, CapsLock: 280, ScrollLock: 281, NumLock: 282, PrintScreen: 283, Pause: 284, ShiftLeft: 340, ControlLeft: 341, AltLeft: 342, ShiftRight: 344, ControlRight: 345, AltRight: 346, Space: 32, Minus: 45, Equal: 61, BracketLeft: 91, BracketRight: 93, Backslash: 92, Semicolon: 59, Quote: 39, Backquote: 96, Comma: 44, Period: 46, Slash: 47, IntlBackslash: 348, NumpadDecimal: 330, NumpadDivide: 331, NumpadMultiply: 332, NumpadSubtract: 333, NumpadAdd: 334, NumpadEnter: 335 };
for (let i = 0; i < 26; i++) K["Key" + String.fromCharCode(65 + i)] = 65 + i; for (let i = 0; i < 10; i++) { K["Digit" + i] = 48 + i; K["Numpad" + i] = 320 + i; } for (let i = 1; i < 13; i++) K["F" + i] = 289 + i;
const SHIFTED = { "!": 49, "@": 50, "#": 51, "$": 52, "%": 53, "^": 54, "&": 55, "*": 56, "(": 57, ")": 48, "_": 45, "+": 61, "{": 91, "}": 93, "|": 92, ":": 59, '"': 39, "~": 96, "<": 44, ">": 46, "?": 47 }, FLAT = "-=[]\\;'`,./ ";
const charKey = (c) => /^[a-z]$/.test(c) ? [c.charCodeAt(0) - 32, false] : /^[A-Z]$/.test(c) ? [c.charCodeAt(0), true] : /^[0-9]$/.test(c) || FLAT.includes(c) ? [c.charCodeAt(0), false] : SHIFTED[c] ? [SHIFTED[c], true] : c === "\n" || c === "\r" ? [257, false] : c === "\t" ? [258, false] : null;
const held = new Map(), sticky = { 340: false, 341: false, 342: false }; let shift = 0;
const send = (k, on) => ci && ci.sendKeyEvent(k, on);
function tap(k, needShift) { const flip = needShift != null && needShift !== shift > 0; if (flip) send(340, needShift); send(k, true); send(k, false); if (flip) send(340, !needShift && shift > 0); }
function release() { for (const k of held.values()) send(k, false); held.clear(); shift = 0; for (const k in sticky) if (sticky[k]) { sticky[k] = false; send(+k, false); } strip(); }
const free = () => { for (const k in sticky) if (sticky[k]) { sticky[k] = false; send(+k, false); } strip(); };
function onKey(e) {
  if (!$("sheet").hidden) { if (e.key === "Escape" && e.type === "keydown") closeSheet(); return; }
  if (!$("menu").hidden) return menuKey(e);
  if (e.target.tagName === "SELECT" || (e.target.tagName === "BUTTON" && (e.key === "Enter" || e.key === " " || e.key === "Tab"))) return;
  const down = e.type === "keydown"; if (down) wake();
  if (!ci) { if (down && !up && stopping && !e.metaKey && !e.repeat) switchOn(); return; }
  if (e.key === "Meta" && down && caught()) document.exitPointerLock();
  if (e.metaKey) {                                       // Command with 1 to 0, - and = stands in for F1 to F12
    const i = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal"].indexOf(e.code);
    if (down && i >= 0) { e.preventDefault(); tap(290 + i); } else if (down && e.code === "KeyC") { e.preventDefault(); copy(); } return;
  }
  if (WEB && !MAC && e.ctrlKey && e.shiftKey && (e.code === "KeyC" || e.code === "KeyV")) { if (down && e.code === "KeyC") { e.preventDefault(); copy(); } return; }      // Ctrl+C alone belongs to DOS
  if (e.isComposing || e.key === "Process" || e.key === "Unidentified" || e.keyCode === 229) return;
  if (!down) { const k = held.get(e.code); held.delete(e.code); if (k === 340 || k === 344) shift = Math.max(0, shift - 1); if (k) { send(k, false); e.preventDefault(); } if (k && k < 340) free(); return; }
  e.preventDefault(); let k = K[e.code] || K[e.key];
  if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !sticky[341] && !sticky[342] && !e.code.startsWith("Numpad")) {      // letters go by what is printed on the key, whatever the Mac's layout
    const c = charKey(e.key); if (!c) { if (e.key.charCodeAt(0) > 126) altCode(e.key); return; }
    if (c[1] !== shift > 0 && !sticky[340] && !/[a-z]/i.test(e.key)) { tap(c[0], c[1]); return; } k = c[0];
  }
  if (!k) return; if (held.get(e.code) === k) { send(k, true); return; } held.set(e.code, k); if (k === 340 || k === 344) shift++; send(k, true);
}
function altCode(c) { const i = CP437.indexOf(c); if (i < 0) return; send(342, true); for (const d of String(i)) { send(320 + +d, true); send(320 + +d, false); } send(342, false); }
addEventListener("keydown", onKey, true); addEventListener("keyup", onKey, true); addEventListener("blur", release);
$("type").addEventListener("beforeinput", (e) => { if (e.inputType === "insertFromPaste") return; e.preventDefault(); if (!ci) return; if (e.inputType.startsWith("delete")) return tap(259); if (e.inputType === "insertLineBreak" || e.inputType === "insertParagraph") return tap(257); for (const c of e.data || "") { const k = charKey(c); if (k) tap(k[0], k[1]); else altCode(c); } free(); });
const focus = () => { if (!touchy) $("type").focus({ preventScroll: true }); };
function strip() { for (const b of document.querySelectorAll("#keys .m")) b.classList.toggle("on", sticky[b.dataset.k]); }
{ const box = $("keys"); for (const [t, k] of [["Shift", 340], ["Ctrl", 341], ["Alt", 342]]) { const b = document.createElement("button"); b.className = "m"; b.textContent = t; b.dataset.k = k; b.onclick = () => { sticky[k] = !sticky[k]; send(k, sticky[k]); strip(); focus(); }; box.append(b); }
  const shut = document.createElement("button"); shut.className = "shut"; shut.textContent = "×"; shut.setAttribute("aria-label", "Hide the function keys"); shut.title = "Hide"; shut.onclick = () => toggleKeys(); box.before(shut);
  for (const [t, k] of [...Array.from({ length: 12 }, (_, i) => ["F" + (i + 1), 290 + i]), ["Esc", 256], ["Tab", 258], ["Ins", 260], ["Del", 261], ["Home", 268], ["End", 269], ["PgUp", 266], ["PgDn", 267], ["←", 263], ["↑", 265], ["↓", 264], ["→", 262]]) { const b = document.createElement("button"); b.textContent = t; b.onpointerdown = (e) => { e.preventDefault(); wake(); }; b.onclick = () => { tap(k); free(); if (!touchy) focus(); }; box.append(b); } }

// ---------- copy and paste ----------
async function pasteText(t) { if (!ci || !t) return; const s = [...t.replace(/\r\n?/g, "\n")].slice(0, 20000); for (let i = 0; i < s.length; i++) { const k = charKey(s[i]); if (k) tap(k[0], k[1]); else altCode(s[i]); if (s[i] === "\n") { await tick(); await tick(); await tick(); } else if (i % 5 === 4) await tick(); } }
addEventListener("paste", (e) => { if (!$("sheet").hidden) return; e.preventDefault(); pasteText(e.clipboardData.getData("text/plain")); });
let font = null, glyphs = null; const fontReady = fetch("font.json").then((r) => (r.ok ? r.json() : null)).then((f) => { glyphs = f; font = f && new Map(f.map((k, i) => [k, i])); }).catch(() => {});
function screenText() {                                  // reads the letters back from the picture, by the shapes of the built-in font
  const W = src.width, H = src.height, cw = W === 720 ? 9 : 8, ch = 16; if (!img || !font || H !== 400 || (W !== 720 && W !== 640)) return null; const d = img, rows = [];
  for (let y = 0; y < 25; y++) { let s = ""; for (let x = 0; x < W / cw; x++) { const at = (r, c) => { const i = ((y * 16 + r) * W + x * cw + c) * 4; return (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; }; const bg = at(0, 0); let k = "", inv = "", any = false; for (let r = 0; r < 16; r++) { let v = 0; for (let c = 0; c < 8; c++) if (at(r, c) !== bg) { v |= 128 >> c; any = true; } k += v.toString(16).padStart(2, "0"); inv += (255 - v).toString(16).padStart(2, "0"); } const i = !any ? 32 : font.get(k) ?? font.get(inv); s += i === undefined ? (any ? "?" : " ") : CP437[i] || " "; } rows.push(s.replace(/\s+$/, "")); }
  return rows.join("\n").replace(/\n+$/, "\n");
}
async function copy() { const t = screenText(); if (t === null) return toast("Only text screens can be copied"); try { await navigator.clipboard.writeText(t); toast("The text on the screen is copied"); } catch (e) { const a = $("type"); let ok = false; a.value = t; a.focus(); a.select(); try { ok = document.execCommand("copy"); } catch (x) {} a.value = ""; toast(ok ? "The text on the screen is copied" : WEB ? "The browser didn't allow copying" : "The Mac didn't allow copying"); } }

// ---------- mouse ----------
// DOS programs look at the mouse only now and then, so everything goes through a short queue: the pointer first, then the press a
// moment later, held long enough to be seen, then the release. The engine is told where the pointer is, never how far it moved,
// so the DOS pointer stays under the Mac's.
const g = $("screen"), SEE = 40, HOLD = 95; let line = [], spot = null, repeats = 0, clock = 0, waitT = 0; const down = new Set();
const where = (e) => { const r = g.getBoundingClientRect(), [x, y] = Machine.bend((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1, level()); return [Math.min(1, Math.max(0, x / 2 + .5)), Math.min(1, Math.max(0, y / 2 + .5))]; };
// Some programs write their own idea of the position back to the driver and can lose a move that way, so the last one is said three times.
function put(k) { if (!ci) return; if (k.move) { const l = line[line.length - 1]; if (l && l.move) l.move = k.move; else if (!l && spot && spot[0] === k.move[0] && spot[1] === k.move[1] && repeats === 0) return; else line.push(k); } else line.push(k); work(); }
let bell = null; try { bell = new Worker(URL.createObjectURL(new Blob(["let t;onmessage=(e)=>{clearTimeout(t);t=setTimeout(()=>postMessage(0),e.data)}"]))); bell.onmessage = () => work(); bell.onerror = () => { bell = null; work(); }; } catch (e) {}      // a page's own timers slow down when it is covered
function later(ms) { ms = Math.max(1, ms); if (bell) bell.postMessage(ms); else { clearTimeout(waitT); waitT = setTimeout(work, ms); } }
function work() {
  if (!ci) { line = []; repeats = 0; return; } const now = performance.now(), k = line[0];
  if (k && k.move) { line.shift(); spot = k.move; repeats = 2; ci.sendMouseMotion(...spot); clock = Math.max(clock, now + SEE); return line.length ? work() : later(clock - now); }
  if (now < clock) return later(clock - now);
  if (repeats > 0) { repeats--; ci.sendMouseMotion(...spot); clock = now + SEE; return later(SEE); }
  if (!k) return; line.shift(); ci.sendMouseButton(k.button, k.on); clock = now + (k.on ? HOLD : SEE); later(clock - now);
}
const which = (e) => (e.button === 2 || (e.button === 0 && e.ctrlKey) ? 1 : e.button === 1 ? 2 : 0);
function lift() { for (const b of [...down]) { down.delete(b); put({ button: b, on: false }); } }
const canCapture = inWindow && !!g.requestPointerLock, caught = () => document.pointerLockElement === g; let rel = [0, 0], relT = 0;
function drift(e) { rel[0] += e.movementX; rel[1] += e.movementY; const n = performance.now(); if (n - relT < 7 || !ci) return; relT = n; ci.sendMouseRelativeMotion(rel[0], rel[1]); rel = [0, 0]; }
document.addEventListener("pointerlockchange", () => { if (caught()) toast("The mouse is in the computer. ⌘ lets it out.", true); else lift(); }); document.addEventListener("pointerlockerror", () => toast("The mouse couldn't be captured"));
// The Mac's pointer steps aside where a DOS program draws its own: that is, when the picture changes under it as it moves.
let seen = 0, look2 = null; function patch(m) { if (!img || !src.width) return null; const cx = Math.round(m[0] * (src.width - 1)), cy = Math.round(m[1] * (src.height - 1)); let a = 0; for (let y = Math.max(0, cy - 10); y < Math.min(src.height, cy + 18); y += 2) for (let x = Math.max(0, cx - 12); x < Math.min(src.width, cx + 16); x += 2) { const i = (y * src.width + x) * 4; a = (Math.imul(a, 31) + img[i] + img[i + 1] * 3 + img[i + 2] * 7) | 0; } return a; }
function watch(m) { const n = performance.now(); if (look2 && n - look2.t > 130) { const d = Math.abs(m[0] - look2.m[0]) * src.width + Math.abs(m[1] - look2.m[1]) * src.height; if (look2.hit) seen = Math.min(3, seen + 1); else if (d > 14) seen = Math.max(-2, seen - 1); g.style.cursor = seen >= 2 ? "none" : "default"; look2 = null; } if (!look2) look2 = { m, t: n, was: patch(m), hit: false }; }
function watched() { if (look2 && !look2.hit && performance.now() - look2.t < 400 && patch(look2.m) !== look2.was) look2.hit = true; }
g.onpointermove = (e) => { if (caught()) return drift(e); const m = where(e); if (!e.buttons) watch(m); put({ move: m }); }; g.onpointerenter = (e) => put({ move: where(e) });
g.onpointerdown = (e) => { wake(); if (!ci) { if (stopping) switchOn(); return; } if (cfg.capture && canCapture && !caught()) { try { const r = g.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (x) {} focus(); return; } if (caught()) { const b = which(e); if (!down.has(b)) { down.add(b); put({ button: b, on: true }); } return; } try { g.setPointerCapture(e.pointerId); } catch (x) {} const b = which(e); put({ move: where(e) }); if (!down.has(b)) { down.add(b); put({ button: b, on: true }); } if (!touchy) { e.preventDefault(); focus(); } };
g.onpointerup = (e) => { if (!caught()) put({ move: where(e) }); if (!e.buttons) lift(); else { const b = which(e); if (down.delete(b)) put({ button: b, on: false }); } }; g.onpointercancel = lift; g.oncontextmenu = (e) => e.preventDefault(); addEventListener("blur", lift);

// ---------- files dropped on the window go to A: ----------
async function take(list) {                              // [[path, File]]
  let n = 0; const have = new Set((await data.list("A/")).map((e) => e.path.slice(2).toLowerCase())); machine.saving(true);
  const add = async (p, u) => { if (u.length > LIMIT) return toast(`${p} is over 16 MB, so it was left out.`, true); let q = p; const c = p.lastIndexOf("."), i = c > p.lastIndexOf("/") ? c : p.length; for (let k = 2; have.has(q.toLowerCase()); k++) q = p.slice(0, i) + " " + k + p.slice(i); have.add(q.toLowerCase()); await data.write("A/" + q, u); n++; };
  try { for (const [p, f] of list) { if (f.name.startsWith(".")) continue; const u = new Uint8Array(await f.arrayBuffer()); if (/\.zip$/i.test(p)) { let z; try { z = await unzip(u); } catch (e) { toast(`${f.name} is kept as a zip: ${e.message}`, true); await add(p, u); continue; } const top = p.slice(0, -4), one = new Set(z.map(([x]) => x.split("/")[0])); const strip = one.size === 1 && z.every(([x]) => x.includes("/")); for (const [x, b] of z) await add(top + "/" + (strip ? x.slice(x.indexOf("/") + 1) : x), b); } else await add(p, u); } } finally { machine.saving(false); }
  await inTurn(() => into()); if (n) toast(`${n} file${n > 1 ? "s" : ""} added to ${WEB ? "drive A. " + LASTS : "A:"}`, WEB);
}
async function dropped(dt) { const out = [], walk = async (e, pre) => { if (e.isFile) out.push([pre + e.name, await new Promise((ok, no) => e.file(ok, no))]); else { const r = e.createReader(); for (;;) { const some = await new Promise((ok, no) => r.readEntries(ok, no)); if (!some.length) break; for (const x of some) await walk(x, pre + e.name + "/"); } } }; const es = [...dt.items].map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean), fs = [...dt.files]; if (es.length) for (const e of es) await walk(e, ""); else for (const f of fs) out.push([f.name, f]); return out; }
addEventListener("dragover", (e) => { e.preventDefault(); document.body.classList.add("drop"); }); addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("drop"); });
addEventListener("drop", (e) => { e.preventDefault(); document.body.classList.remove("drop"); dropped(e.dataTransfer).then(take).catch((x) => toast("Couldn't add that: " + x.message, true)); });
$("pick").onchange = (e) => take([...e.target.files].map((f) => [f.name, f]));

// ---------- the folder on the Mac ----------
let linked = false;                                      // whether the package holds the shortcut named A. A copy from the internet doesn't
const HOW = "Choose File, then Show in Finder. The folder A is inside.";
function showFolder() { toast(HOW, true); focus(); }     // when Applet lets a page open Finder, call it here and nowhere else
noodle.storage.get("finder").then((v) => { linked = !!v; macMenu(); }).catch(() => {});

// ---------- sheets ----------
function closeSheet() { $("sheet").hidden = true; focus(); } $("sheet").onclick = (e) => { if (e.target.id === "sheet" || e.target.dataset.close) closeSheet(); };
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
function help() { $("page").innerHTML = `<h2>${esc(NAME)}</h2>
<p>Type <code>MENU</code> for a list of what's on it, or <code>MC</code> for the file manager.</p>
<h3>Your files</h3><p>Drop programs, documents, folders or zips on the window. They're on drive <code>A:</code> a few seconds later. ${WEB ? `<b>This is the web page, so they last only until you close it.</b> Install ${esc(NAME)} to keep them, and to get copies of what DOS programs save.` : "<b>Files on A:</b> in the menu lists everything there, including what DOS programs save, and gives you copies."} ${linked ? HOW.replace("The folder A", "The folder <b>A</b>") : ""}</p>
<h3>Programs on several floppies</h3><p>Make a folder in A for each floppy, such as DISK1 and DISK2. Click the disk drive on the front, choose the first one, type <code>A:</code> and run the installer. When it asks for the next disk, choose that one and carry on. Floppy images work too.</p>
<h3>Function keys</h3><ul><li><b>Show function keys</b> in the menu puts them under the computer, with Shift, Ctrl and Alt that stay down for one key.</li><li>${MAC ? `On the keyboard, hold <code>fn</code> with F1 to F12${WEB ? "" : ", or press <code>⌘1</code> to <code>⌘0</code> for F1 to F10, and <code>⌘-</code> and <code>⌘=</code> for F11 and F12"}. Add Shift, Control or Option as usual. Option is Alt.` : "F1 to F12 on the keyboard work too. Use the strip for any your browser keeps to itself."}</li></ul>
<h3>Printing</h3><p>Print to <code>LPT1</code> with a plain text or standard printer, and ${WEB ? "a text file lands" : "a PDF and a text file land"} in A, in the folder Printed.</p>
<h3>Speed and graphics</h3><p>Both are in the menu. There are two graphics cards. Standard suits nearly everything. Choose high-resolution if a program asks for VESA or SVGA modes; some programs show wrong colours with it.</p><h3>BASIC</h3><p>Type <code>DEMO</code> to see a graphics and sound demo, and <code>EDITDEMO</code> to change it.</p><h3>Copy and paste</h3><p><code>${MAC ? "⌘C" : "Ctrl+Shift+C"}</code> copies the text on the screen and <code>${MAC ? "⌘V" : "Ctrl+Shift+V"}</code> types what you copied${WEB ? "" : " on the Mac"}.</p>
<h3>Saving</h3><p>${WEB ? "Save in your programs as usual. Everything is gone when you close the page." : "Files are stored a few seconds after a program closes them. The amber light on the disk drive is on while that happens. Drive C: is kept too."}</p>${canCapture ? "<h3>Games that steer with the mouse</h3><p>Choose <b>Capture the mouse</b> in the menu, then click the screen. Press <code>⌘</code> to get the pointer back. Esc still goes to DOS, but it lets the pointer out too; click the screen to go on.</p>" : ""}<h3>The case</h3><p>The two keys on the front are the power switch and the menu. ${WEB ? "" : "The two small buttons at the top left close and minimise the window. Drag the case to move it. "}<b>Model</b> in the menu changes the whole machine and leaves DOS running. It also has <b>Just a window</b>, with no computer around the screen. The portable has an amber screen; <b>Screen</b> in the menu switches it to full colour.</p><button data-close="1">Close</button>`; $("sheet").hidden = false; }
async function filesSheet() {
  const list = (await data.list("A/")).filter((e) => !e.path.split("/").some((x) => x.startsWith("."))); $("page").innerHTML = `<h2>Files on A:</h2><p>${list.length} file${list.length === 1 ? "" : "s"}. ${WEB ? LASTS + " To save copies on your computer, install " + esc(NAME) + "." : "They're kept as ordinary files with this applet."}</p><p><button id="addf">Add files</button> ${WEB ? "" : `<button id="scan">Check the folder now</button>`} <button data-close="1">Close</button></p><div>${list.slice(0, 400).map((e, i) => `<div class="f"><span>${esc(e.path.slice(2))}</span>${WEB ? "" : `<button data-i="${i}">Save a copy</button>`}</div>`).join("")}</div>`;
  $("sheet").hidden = false; $("addf").onclick = () => $("pick").click(); if (!WEB) $("scan").onclick = () => { closeSheet(); inTurn(() => into(true)); };
  $("page").onclick = async (e) => { const i = e.target.dataset && e.target.dataset.i; if (i == null) return; const u = await data.read(list[i].path), a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([u])); a.download = list[i].path.split("/").pop(); a.click(); };
}

// ---------- the menu on the case, and the Mac's menus ----------
const SPEEDS = [["1983", "400"], ["1988", "3000"], ["1991", "10000"], ["1994", "30000"], ["Fastest", "80000"]], CARDS = [["Standard", "svga_et4000"], ["High-resolution (VESA)", "svga_s3"]], TUBES = [["Plain", 0], ["Tube", 1], ["Old tube", 2]];
const set = (k, v) => { cfg[k] = v; noodle.storage.set(k, v); apply(); };
function apply() { document.body.classList.toggle("keys", keysOn); $("title").textContent = NAME; fit(); macMenu(); }
const again = (k, v) => { if (cfg[k] === v) return; set(k, v); toast("Restarting with the new setting"); if (ci) restart(); };
const setTube = (v) => { set(plain() ? "flat" : "tube", v); draws(); focus(); }, toggleKeys = () => { keysOn = !keysOn; apply(); focus(); };
const power = () => { wake(); if (ci) off(); else switchOn(); }, fullScreen = () => noodle.window.toggleFullScreen(), canFull = inWindow && noodle.window && noodle.window.toggleFullScreen;
async function pasteNow() { try { await pasteText(await navigator.clipboard.readText()); } catch (e) { toast(WEB && !MAC ? "Press Ctrl+Shift+V to paste" : "Press ⌘V to paste"); } focus(); }
const pages = {
  main: () => [["Disk in drive A", "disk", (diskList().find((d) => d[1] === disk) || ["Whole folder"])[0]], ["Speed", "speed", SPEEDS.find((x) => x[1] === String(cfg.speed))?.[0] || ""], ["Graphics card", "card", CARDS.find((x) => x[1] === cfg.card)?.[0].split(" ")[0] || ""], ["Screen", "tube", TUBES[plain() ? cfg.flat : cfg.tube][0]], ["Model", "model", plain() ? "Just a window" : model.name], null,
    [keysOn ? "Hide function keys" : "Show function keys", toggleKeys], ...(touchy ? [["Keyboard", () => $("type").focus()]] : []), ["Copy the screen's text", () => { copy(); focus(); }], ["Paste", pasteNow], ...(canCapture ? [[cfg.capture ? "Stop capturing the mouse" : "Capture the mouse, for games", () => again("capture", !cfg.capture)]] : []), null, ["Files on A:", () => filesSheet()], ["How to use it", () => help()], ...(canFull ? [["Full screen", fullScreen]] : []), null, ["Restart", () => (ci ? restart() : switchOn())], [ci || booting ? "Switch off" : "Switch on", power]],
  disk: () => [...diskList().map(([t, v]) => [t, () => chooseDisk(v), v === disk && !(imaged && !v)]), null, ["Add files to A:", () => $("pick").click()], ...(WEB ? [] : [["Check the folder now", () => inTurn(() => into(true))]]), ...(linked ? [["Find this folder on the Mac", showFolder]] : [])],
  speed: () => SPEEDS.map(([t, v]) => [t, () => again("speed", v), String(cfg.speed) === v]), card: () => CARDS.map(([t, v]) => [t, () => again("card", v), cfg.card === v]),
  tube: () => [...TUBES.map(([t, v]) => [t, () => setTube(v), (plain() ? cfg.flat : cfg.tube) === v]), null, ["Full colour", () => setTint("colour"), !amber()], ["Amber", () => setTint("amber"), amber()]],
};
pages.model = () => [...MODELS.map((m) => [m.name, () => setModel(m.id), !plain() && m === model]), null, ["Just a window", () => setModel(PLAIN), plain()]];
const setModel = async (id) => { set("model", id);  set("tint", null); try { if (id !== PLAIN) await useModel(id); fit(); draws(); } catch (e) { console.error(e); toast("That model couldn't be shown"); } macMenu(); focus(); }, setTint = (v) => { set("tint", v); draws(); focus(); };
const TITLES = { model: "Model", disk: "Disk in drive A", speed: "Speed", card: "Graphics card", tube: "Screen" }; let pageNow = "";
function openMenu(name = "main", from = "menuB") {
  release(); pageNow = name; const m = $("menu"); m.replaceChildren(); m.dataset.from = from; if (name !== "main") { const b = document.createElement("button"); b.className = "back"; b.textContent = TITLES[name]; b.onclick = () => openMenu("main", from); m.append(b); }
  for (const it of pages[name]()) { if (!it) { m.append(document.createElement("hr")); continue; } const [t, f, x] = it, b = document.createElement("button"); b.setAttribute("role", "menuitem"); const s = document.createElement("span"); s.textContent = t; b.append(s); if (typeof f === "string") { const v = document.createElement("i"); v.textContent = x; b.append(v); b.classList.add("more"); b.onclick = () => openMenu(f, from); } else { if (x) { b.classList.add("on"); b.setAttribute("aria-checked", "true"); } if (typeof x === "boolean") b.classList.add("pick"); b.onclick = () => { closeMenu(); f(); }; } m.append(b); }
  m.hidden = false; const a = $(from).getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight, right = from === "drive" || from === "barMenu"; m.style.left = Math.max(8, Math.min(innerWidth - w - 8, right ? a.right - w : a.left)) + "px"; m.style.top = Math.max(8, Math.min(innerHeight - h - 8, from === "barMenu" ? a.bottom + 6 : a.top - h - 8)) + "px"; m.querySelector("button")?.focus({ preventScroll: true });
}
function closeMenu() { $("menu").hidden = true; focus(); }
function menuKey(e) { if (e.type !== "keydown") return; const l = [...$("menu").querySelectorAll("button")], i = l.indexOf(document.activeElement), k = e.key; if (e.metaKey) return; if (k === "Escape") { pageNow === "main" ? closeMenu() : openMenu("main", $("menu").dataset.from); } else if (k === "ArrowDown") l[(i + 1) % l.length].focus(); else if (k === "ArrowUp") l[(i - 1 + l.length) % l.length].focus(); else if (k === "ArrowRight" && l[i]?.classList.contains("more")) l[i].click(); else if (k === "ArrowLeft" && pageNow !== "main") openMenu("main", $("menu").dataset.from); else if (k === "Enter" || k === " ") l[i]?.click(); else return; e.preventDefault(); }
$("power").onclick = power; $("menuB").onclick = $("menu2").onclick = (e) => ($("menu").hidden ? openMenu("main", e.currentTarget.id === "menu2" ? "menu2" : "menuB") : closeMenu()); $("drive").onclick = () => ($("menu").hidden ? openMenu("disk", "drive") : closeMenu());
addEventListener("pointerdown", (e) => { if (!$("menu").hidden && !e.target.closest("#menu,#menuB,#menu2,#menu3,#drive,#barMenu")) closeMenu(); }, true);
$("close").onclick = async () => { try { await Promise.race([flush(), nap(2500)]); } catch (e) {} noodle.window.close(); }; $("small").onclick = () => noodle.window.minimize();
if (touchy) document.body.classList.add("touch"); if (WEB) document.body.classList.add("web"); $("menu3").onclick = () => ($("menu").hidden ? openMenu("main", "menu3") : closeMenu()); $("barMenu").onclick = () => ($("menu").hidden ? openMenu("main", "barMenu") : closeMenu()); $("barClose").onclick = () => $("close").onclick(); $("barSmall").onclick = () => noodle.window.minimize(); $("barFull").onclick = fullScreen; $("bar").ondblclick = (e) => { if (e.target.closest("button")) return; try { noodle.window.zoom(); } catch (x) {} }; $("kb").onclick = () => { wake(); $("type").focus(); }; for (const b of ["power", "menuB", "drive", "close", "small", "barMenu", "barClose", "barSmall", "barFull"]) $(b).onpointerdown = (e) => { if (!touchy) e.preventDefault(); };
let idleT; addEventListener("pointermove", () => { document.body.classList.add("near"); clearTimeout(idleT); idleT = setTimeout(() => document.body.classList.remove("near"), 2200); });
const M = (id, o) => { try { window.noodle && noodle.menu && noodle.menu.set(id, o); } catch (e) {} };
function macMenu() { M("keys", { checked: keysOn }); M("capture", { checked: !!cfg.capture }); }
const near = () => (document.body.classList.contains("win") ? "barMenu" : bare ? "menu2" : "menuB");      // the button the menu on the computer hangs from
// The Mac has one menu for all of it; the choices open the same lists as the menu on the case.
addEventListener("menu", (e) => { const id = e.detail.id, [a, v] = id.split(/-(.*)/s), f = { power, open: () => openMenu(v, v === "disk" && near() === "menuB" ? "drive" : near()), restart: () => (ci ? restart() : switchOn()), help, speed: () => again("speed", v), card: () => again("card", v), tube: () => setTube(+v), model: () => setModel(v), tint: () => setTint(v), keys: toggleKeys, capture: () => again("capture", !cfg.capture), folder: showFolder, copy, paste: pasteNow, whole: () => chooseDisk(""), choose: () => openMenu("disk", document.body.classList.contains("win") ? "barMenu" : bare ? "menu2" : "drive"), next: () => { const l = diskList().filter((d) => d[1] && d[1][0] !== "*"), i = l.findIndex((d) => d[1] === disk); if (imaged) chooseDisk("*img"); else if (l.length) chooseDisk(l[(i + 1) % l.length][1]); else toast("There are no disks in the folder A"); }, add: () => $("pick").click(), files: filesSheet, scan: () => inTurn(() => into(true)) }[a]; if (f) { if (!$("menu").hidden) closeMenu(); f(); } });

let waiting = []; const tick = () => new Promise((r) => waiting.push(r)); let beat = 0;
function pulse() { const w = waiting; waiting = []; for (const r of w) r(); if (printing && beat % 4 === 2 && up && !pulse.on) { pulse.on = true; inTurn(async () => { try { const t = await Promise.race([ci.fsTree(), nap(3000)]); if (t) await printer(t); } finally { pulse.on = false; } }); }
  if (++beat % 16 === 0 && up) { const n = beat / 16; if (!pulse.on) { pulse.on = true; inTurn(async () => { try { await out(); if (n % 3 === 0 && !document.hidden) await into(); } catch (e) { console.warn("sync", e.message); } finally { pulse.on = false; } }); } } }
try { const w = new Worker(URL.createObjectURL(new Blob(["setInterval(()=>postMessage(0),90)"]))); w.onmessage = pulse; w.onerror = () => setInterval(pulse, 90); } catch (e) { setInterval(pulse, 90); }
addEventListener("focus", () => { focus(); if (up) inTurn(() => into()); }); document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); else if (up) inTurn(() => into()); }); addEventListener("pagehide", () => flush());
window.__dos = {
  // for making the icon: one still picture of the machine with something else on its glass
  portrait: async (pic, n) => { const f = document.createElement("canvas"); f.width = 1024; f.height = Math.round(1024 / Machine.aspect(model)); const m = Machine.make(f); (await m.art("models/" + model.id))(); const w = pic.width, h = pic.height; m.shape(w, h); m.picture(pic.getContext("2d").getImageData(0, 0, w, h).data); const G = Machine.glass(model), box = [0, 0, f.width, f.height]; m.draw({ level: 1, fade: 0, bare: false, model, amber: false, glass: [G.x * f.width, G.y * f.height, G.w * f.width, G.h * f.height], box, beam: [1, 1, 1.25], heat: 1, power: 1, disk: 1 });
    const o = document.createElement("canvas"); o.width = o.height = n; const x = o.getContext("2d"), g = x.createLinearGradient(0, 0, 0, n); g.addColorStop(0, "#c9d3d6"); g.addColorStop(.55, "#8fa0a8"); g.addColorStop(1, "#4d5a63"); x.fillStyle = g; x.fillRect(0, 0, n, n); x.imageSmoothingQuality = "high"; const k = n * .95, H = k / Machine.aspect(model); x.drawImage(f, (n - k) / 2, (n - H) / 2 - n * .008, k, H); return o.toDataURL("image/png"); },
  cost: (n = 40) => { const g = gfx.gl, px = new Uint8Array(4), one = () => { gfx.draw({ level: level(), fade: .5, bare, model, amber: amber(), glass: glassPx, box, beam: [1, 1, 1], heat: 1, power: 1, disk: 0 }); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); }; one(); const t = performance.now(); for (let i = 0; i < n; i++) one(); return [(performance.now() - t) / n, cv.width, cv.height, fine]; }, draws: () => count, img: () => img, ci: () => ci, log, drives: () => drives, tap, type: pasteText, send, flush, into: () => inTurn(() => into()), take, screenText, frames: () => frames, heard: () => heard, src, state: () => ({ up, disk, images, imaged, note: $("note").textContent, level: cfg.tube, model: model.id, amber: amber(), booting, lamps: [lampPower, lampDisk], toast: $("toast").hidden ? "" : $("toast").textContent }) };
(async () => {
  NAME = (await fetch("noodlet.json").then((r) => r.json()).catch(() => ({}))).title || NAME; document.title = NAME; await look(); fit(); start();
})();
})();
