"use strict";
// Drives backed by ordinary folders in this applet's data: A/ is drive A:, D/ is D:, and so on.
// DOS sees short 8.3 names. The rules that keep the person's files safe:
//  - only files that DOS really changed are written back, once the program has closed them;
//  - if the Mac's copy changed too, DOS's version is saved beside it under a new name;
//  - the Mac's previous version is copied to "Backups" before the first replacement in a session;
//  - deleting in DOS only hides the file from DOS. Nothing is ever removed from the Mac's folder.
const LIMIT = 16 * 1024 * 1024;
const hashOf = (u) => { let a = 0x811c9dc5, b = 5381; for (let i = 0; i < u.length; i++) { a = Math.imul(a ^ u[i], 16777619); b = (Math.imul(b, 33) + u[i]) | 0; } return u.length + ":" + (a >>> 0) + ":" + (b >>> 0); };
const data = {
  async list(p) { for (let n = 0; ; n++) try { return (await noodle.data.list(p)).map((e) => ({ path: e.path, size: e.size, modified: e.modified })); } catch (e) { if (n > 1) throw e; await nap(300); } },
  async read(p) { for (let n = 0; ; n++) try { const b = await noodle.data.read(p); return b ? new Uint8Array(await b.arrayBuffer()) : null; } catch (e) { if (n > 1) throw e; await nap(300); } },
  async write(p, u) { for (let n = 0; ; n++) try { return await noodle.data.write(p, u); } catch (e) { if (n > 1) throw e; await nap(300); } },
};
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
async function pool(items, width, job) { let i = 0; await Promise.all(Array.from({ length: width }, async () => { while (i < items.length) { const k = i++; await job(items[k], k); } })); }

const OK83 = /^[A-Z0-9!#$%&'()\-@^_`{}~]{1,8}(\.[A-Z0-9!#$%&'()\-@^_`{}~]{1,3})?$/, DEVICES = /^(CON|PRN|AUX|NUL|CLOCK\$|COM[1-4]|LPT[1-3])(\.|$)/;
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
const BARE = /^\.[A-Z0-9]{1,3}$/;                         // some DOS programs save to a name that is only an extension, such as .INI
function shorten(name, taken) {                          // LETTER TO ANN.DOCX -> LETTER~1.DOC
  const up = plain(name); if (OK83.test(up) && !DEVICES.test(up) && !taken.has(up)) return up;
  const dot = up.lastIndexOf("."), wash = (s) => s.replace(/[ .]/g, "").replace(/[^A-Z0-9!#$%&'()\-@^_`{}~]/g, "_");
  const base = wash(dot > 0 ? up.slice(0, dot) : up) || "FILE", ext = dot > 0 ? wash(up.slice(dot + 1)).slice(0, 3) : "";
  for (let n = 1; ; n++) { const t = "~" + n, s = base.slice(0, 8 - t.length) + t + (ext ? "." + ext : ""); if (!taken.has(s)) return s; }
}

class Drive {
  constructor(letter, o = {}) {
    this.letter = letter; this.root = letter + "/"; this.store = "store/" + letter + "/";
    this.base = o.base || null; this.backup = !o.base; this.files = new Map(); this.names = {}; this.hidden = {}; this.dirs = []; this.tooBig = new Set(); this.seen = 0;
  }
  key() { return "drive:" + this.letter; }
  async remember() { const s = JSON.stringify([this.names, this.hidden, this.dirs]); if (s !== this.kept) { this.kept = s; await noodle.storage.set(this.key(), { names: this.names, hidden: this.hidden, dirs: this.dirs }); } }
  /** The DOS path of a path on the Mac, giving each part a short name that stays the same from now on. */
  toDos(real) {
    let at = "", out = [];
    for (const part of real.split("/")) {
      const box = (this.names[at.toLowerCase()] ||= {}); let s = box[part];
      if (!s) { const taken = new Set(Object.values(box)); for (const f of this.files.keys()) { const pre = out.length ? out.join("/") + "/" : ""; if (f.startsWith(pre)) taken.add(f.slice(pre.length).split("/")[0]); }
        const same = plain(part); s = BARE.test(part) ? part : OK83.test(same) && !DEVICES.test(same) && !Object.values(box).includes(same) ? same : shorten(part, taken); box[part] = s; }      // a name that suits DOS is that very file or folder, not a second one
      out.push(s); at += (at ? "/" : "") + part;
    }
    return out.join("/");
  }
  /** The Mac path for a file DOS made: known folders keep their own names. */
  toReal(dos) {
    let at = "", out = [];
    for (const part of dos.split("/")) { const box = this.names[at.toLowerCase()] || {}; const hit = Object.keys(box).find((k) => box[k] === part); const name = hit || part; out.push(name); at += (at ? "/" : "") + name; }
    return out.join("/");
  }
  async entries() {
    const all = await data.list(this.root); this.tooBig.clear();
    const ok = all.map((e) => ({ ...e, real: e.path.slice(this.root.length) })).filter((e) => e.real && !e.real.split("/").some((x) => (x.startsWith(".") && !BARE.test(x)) || x === "Icon\r"));
    for (const e of ok) if (e.size > LIMIT) this.tooBig.add(e.real);
    // names that already suit DOS go first, so they never lose out to a shortened one
    return ok.filter((e) => e.size <= LIMIT).sort((a, b) => (OK83.test(plain(b.real.split("/").pop())) - OK83.test(plain(a.real.split("/").pop()))) || (a.real < b.real ? -1 : 1));
  }
  /** Everything the machine needs at power-on. */
  async load(tick) {
    const k = await noodle.storage.get(this.key()); if (k) { this.names = k.names || {}; this.hidden = k.hidden || {}; this.dirs = k.dirs || []; }
    if (this.base) for (const box of Object.values(this.names)) for (const part in box) { const same = plain(part); if (box[part] !== same && OK83.test(same) && !Object.values(box).includes(same)) box[part] = same; }      // earlier versions gave changed files in the built-in folders a twin, such as DEMO~1
    const out = [];
    for (const b of this.base || []) { if (this.hidden["*" + b.path]) continue; this.files.set(b.path, { base: true, size: b.size, hash: hashOf(b.bytes) }); out.push({ path: b.path, bytes: b.bytes, at: b.at }); }
    const list = await this.entries(); this.seen = list.length; let n = 0;
    await pool(list, 6, async (e) => {
      const h = this.hidden[e.real]; if (h && h === e.size + "@" + e.modified) return; delete this.hidden[e.real];
      const u = await data.read(e.path); tick && tick(++n, list.length); if (!u) return;
      const dos = this.toDos(e.real), i = out.findIndex((x) => x.path === dos); if (i >= 0) out.splice(i, 1);
      this.files.set(dos, { real: e.real, size: e.size, modified: e.modified, hash: hashOf(u) }); out.push({ path: dos, bytes: u, at: Date.parse(e.modified) || Date.now() });
    });
    await this.remember();
    return out.map((x) => ({ path: this.store + x.path + "\u0001" + x.at, contents: x.bytes.slice() }));
  }
  walk(node, pre = "", out = { files: new Map(), dirs: [] }) { for (const c of node ? node.nodes || [] : []) { const p = pre + c.name; if (c.nodes) { out.dirs.push(p); this.walk(c, p + "/", out); } else out.files.set(p, c); } return out; }

  /** DOS to Mac. `now` skips the wait that lets a program finish writing. */
  async push(machine, root, now) {
    const t = this.walk(root); let wrote = 0;
    const dirs = t.dirs.map((d) => this.toReal(d)).filter((d) => d); if (dirs.join("|") !== this.dirs.join("|")) this.dirs = dirs;
    for (const [dos, n] of t.files) {
      const f = this.files.get(dos), stamp = n.size + "@" + n.mtime;
      if (f && f.stamp === undefined && f.size === n.size && !now) { f.stamp = stamp; if (!f.check) continue; }
      if (f && f.stamp === stamp) continue;
      if (n.busy && !now) { (f || this.fresh(dos)).wait = ""; continue; }
      const g = f || this.fresh(dos); if (!now && g.wait !== stamp) { g.wait = stamp; continue; }
      const u = await machine.read(this.store + dos); if (!u) continue; const h = hashOf(u);
      if (h === g.hash) { g.stamp = stamp; continue; }
      if (u.length > LIMIT) { if (!g.big) { g.big = true; machine.tell(`${this.letter}:\\${dos.replace(/\//g, "\\")} is over 16 MB, so it can't be saved to the folder.`, true); } g.stamp = stamp; continue; }
      machine.saving(true);
      try { await this.save(machine, dos, g, u, h); g.stamp = stamp; wrote++; } finally { machine.saving(false); }
    }
    for (const [dos, f] of [...this.files]) if (!t.files.has(dos)) {          // deleted or renamed in DOS: hidden from DOS, kept on the Mac
      this.files.delete(dos); if (f.base) this.hidden["*" + dos] = 1; if (f.real && f.hash) this.hidden[f.real] = f.size + "@" + f.modified;
    }
    await this.remember(); return wrote;
  }
  fresh(dos) { const f = { hash: "" }; this.files.set(dos, f); return f; }
  async save(machine, dos, f, u, h) {
    let real = f.real || this.toReal(dos); const look = async () => (await data.list(this.root + real)).find((e) => e.path === this.root + real);
    const differs = (c) => c && (!f.real || c.size !== f.size || c.modified !== f.modified) && !(this.hidden[real] === c.size + "@" + c.modified);
    let cur = await look();
    if (cur && !differs(cur) && this.backup && !f.saved && cur.size) { const old = await data.read(this.root + real); if (old && hashOf(old) !== h) await data.write("Backups/" + this.root + real, old); cur = await look(); }   // then look again: the Mac may have saved meanwhile
    const changed = differs(cur);
    if (changed) {                                       // both sides changed: keep both
      const theirs = await data.read(this.root + real);
      if (theirs && hashOf(theirs) !== h) {
        const cut = real.lastIndexOf("."), b = cut > real.lastIndexOf("/") ? real.slice(0, cut) : real, x = b === real ? "" : real.slice(cut); let n = 1, alt;
        const all = new Set((await data.list(this.root)).map((e) => e.path.slice(this.root.length).toLowerCase())); do alt = `${b} (DOS copy${n > 1 ? " " + n : ""})${x}`; while (n++ && all.has(alt.toLowerCase()));
        await data.write(this.root + alt, u); machine.tell(`${real} was changed on the Mac as well, so the DOS version is saved as “${alt}”.`, true);
        const e = (await data.list(this.root + alt)).find((q) => q.path === this.root + alt), d = this.toDos(alt); this.files.set(d, { real: alt, size: e.size, modified: e.modified, hash: h, check: true }); await machine.put(this.store + d, u, Date.now());
        await machine.put(this.store + dos, theirs, Date.parse(cur.modified)); Object.assign(f, { real, size: cur.size, modified: cur.modified, hash: hashOf(theirs), stamp: undefined }); this.names[parentOf(real).toLowerCase()] ||= {}; machine.rescan(); return;
      }
    }
    await data.write(this.root + real, u); f.saved = true; f.base = false; delete this.hidden[real];
    const box = (this.names[parentOf(real).toLowerCase()] ||= {}); box[real.split("/").pop()] = dos.split("/").pop();
    const e = (await data.list(this.root + real)).find((q) => q.path === this.root + real); Object.assign(f, { real, size: e ? e.size : u.length, modified: e ? e.modified : "", hash: h });
  }

  /** Mac to DOS: new, changed and removed files. Returns how many changed. */
  async pull(machine) {
    const list = await this.entries(), byReal = new Map(list.map((e) => [e.real, e])), have = new Map(); let n = 0;
    for (const [dos, f] of this.files) if (f.real) have.set(f.real, [dos, f]);
    for (const e of list) {
      const h = have.get(e.real); if (h && h[1].size === e.size && h[1].modified === e.modified) continue;
      if (this.hidden[e.real] === e.size + "@" + e.modified) continue; delete this.hidden[e.real];
      if (h && (h[1].wait === "" || (h[1].wait && h[1].wait !== h[1].stamp))) continue;    // being written in DOS: settled when it is saved
      const u = await data.read(e.path); if (!u) continue; const dos = h ? h[0] : this.toDos(e.real);
      const f = { real: e.real, size: e.size, modified: e.modified, hash: hashOf(u) }; this.files.set(dos, f); await machine.put(this.store + dos, u, Date.parse(e.modified) || Date.now()); n++;
    }
    const gone = [...have].filter(([real, [, f]]) => !byReal.has(real) && !f.wait);
    if (gone.length && !list.length && have.size > 1) { this.odd = (this.odd || 0) + 1; if (this.odd < 3) return n; } else this.odd = 0;   // a folder that seems empty all at once is checked again first
    for (const [, [dos]] of gone) { this.files.delete(dos); await machine.remove(this.store + dos); n++; }
    this.seen = list.length; if (n) await this.remember(); return n;
  }
}
const parentOf = (p) => p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "";

// ---------- zip files dropped on the window are unpacked into a folder ----------
async function unzip(u) {
  const d = new DataView(u.buffer, u.byteOffset, u.length), out = []; let e = u.length - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error("not a zip file");
  let p = d.getUint32(e + 16, true);
  for (let n = d.getUint16(e + 10, true); n--;) {
    const how = d.getUint16(p + 10, true), size = d.getUint32(p + 20, true), nl = d.getUint16(p + 28, true), raw = u.subarray(p + 46, p + 46 + nl), at = d.getUint32(p + 42, true), utf = d.getUint16(p + 8, true) & 0x800, name = new TextDecoder(utf ? "utf-8" : "latin1").decode(raw).replace(/\\/g, "/"), from = at + 30 + d.getUint16(at + 26, true) + d.getUint16(at + 28, true), body = u.subarray(from, from + size);
    if (d.getUint16(p + 8, true) & 1) throw new Error("the zip has a password"); p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
    if (name.endsWith("/") || name.startsWith("__MACOSX/") || name.split("/").some((x) => x === ".." || x.startsWith("."))) continue;
    if (how !== 0 && how !== 8) throw new Error("the zip uses an older kind of compression; open it in the file manager instead");
    out.push([name, how ? new Uint8Array(await new Response(new Blob([body]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()) : body.slice()]);
  }
  return out;
}

// ---------- printing: what a program sends to LPT1 becomes a text file and a PDF ----------
const CP437 = "\u0000☺☻♥♦♣♠•◘○◙♂♀♪♫☼►◄↕‼¶§▬↨↑↓→←∟↔▲▼" + Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("") + "⌂ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0";
function printed(u) {                                    // plain printer text: tabs, overstrikes (bold, underline), page breaks; printer codes are skipped
  const pages = [[]]; let row = 0, col = 0, i = 0; const put = (c) => { const p = pages[pages.length - 1], l = (p[row] ||= []), was = l[col]; if (was && was.c !== " ") { if (c === "_") was.u = true; else if (was.c === "_") l[col] = { c, u: true }; else if (c !== " ") was.b = true; } else l[col] = { c }; col++; };
  while (i < u.length) {
    const c = u[i++];
    if (c === 13) col = 0; else if (c === 10) { row++; if (row >= 66) { pages.push([]); row = 0; } } else if (c === 12) { pages.push([]); row = 0; col = 0; } else if (c === 8) col = Math.max(0, col - 1); else if (c === 9) col = (col >> 3) + 1 << 3;
    else if (c === 27) { const k = String.fromCharCode(u[i++] || 0); if (k === "&" || k === "(" || k === ")" || k === "*") { while (i < u.length && !(u[i] >= 64 && u[i] <= 90)) i++; i++; } else if ("3AJCQlNRWSk!xpt-aUrw%I".includes(k)) i++; } else if (c >= 32) put(CP437[c]); else if (c === 26) break;
  }
  while (pages.length > 1 && !pages[pages.length - 1].some(Boolean)) pages.pop(); return pages;
}
function pdf(pages) {
  const win = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ", low = { "─": "-", "═": "=", "│": "|", "║": "|", "■": "*", "•": "\u0095" };
  const enc = (s) => [...s].map((c) => { const k = c.charCodeAt(0); if (k < 127 || (k > 159 && k < 256)) return c; const w = win.indexOf(c); return w >= 0 ? String.fromCharCode(128 + w) : low[c] || (k >= 0x2500 && k < 0x2580 ? "+" : "?"); }).join("").replace(/[\\()]/g, "\\$&");
  const o = [], add = (s) => (o.push(s), o.length), kids = []; add("<</Type/Catalog/Pages 2 0 R>>"); add(""); add("<</Type/Font/Subtype/Type1/BaseFont/Courier/Encoding/WinAnsiEncoding>>"); add("<</Type/Font/Subtype/Type1/BaseFont/Courier-Bold/Encoding/WinAnsiEncoding>>");
  for (const p of pages) {
    const wide = Math.max(80, ...Array.from(p, (l) => (l ? l.length : 0))), size = Math.min(10, 522 / wide / 0.6), W = 612, H = 792, lead = 12; let s = "";
    p.forEach((l, r) => { if (!l) return; const y = H - 12 - r * lead, x = 40; for (const bold of [false, true]) { const t = Array.from(l, (c) => (c && !!c.b === bold ? c.c : " ")).join("").replace(/ +$/, ""); if (t) s += `BT /F${bold ? 2 : 1} ${size.toFixed(2)} Tf ${x} ${y} Td (${enc(t)}) Tj ET\n`; } l.forEach((c, k) => { if (c && c.u) s += `${(x + k * size * 0.6).toFixed(1)} ${y - 1.5} ${(size * 0.6).toFixed(1)} 0.6 re f\n`; }); });
    const c = add(`<</Length ${s.length}>>stream\n${s}endstream`); kids.push(add(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Contents ${c} 0 R/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>>>`));
  }
  o[1] = `<</Type/Pages/Count ${kids.length}/Kids[${kids.map((k) => k + " 0 R").join(" ")}]>>`; let f = "%PDF-1.4\n"; const at = o.map((b, i) => { const p = f.length; f += `${i + 1} 0 obj\n${b}\nendobj\n`; return p; }), x = f.length;
  f += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${at.map((a) => String(a).padStart(10, "0") + " 00000 n \n").join("")}trailer<</Size ${o.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF\n`; return Uint8Array.from(f, (c) => c.charCodeAt(0) & 255);
}
