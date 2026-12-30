/* PowerPoint, PDF and Word files for the Projector desk. All is done on this device, nothing is sent away.
   PowerPoint and PDF become pictures, so they look as they were made. Word becomes large words, one thought on each slide. */
const at = f => new URL("../vendor/decks/" + f, import.meta.url).href, wait = ms => new Promise(r => setTimeout(r, ms));
export const KINDS = ".pptx,.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const isDeck = f => /\.(pptx?|ppsx?|pdf|docx?|odp|odt|rtf|key)$/i.test(f.name) || /pdf|officedocument|msword|ms-powerpoint/.test(f.type);
export const warm = () => ["pptx.js", "pdf.js", "pdf.worker.js", "openjpeg.wasm", "jbig2.wasm", "qcms_bg.wasm"].forEach(f => fetch(at(f)).catch(() => {}));

/* gives { name, pictures: [{ blob, label }] } or { name, slides: [{ heading, lines }], pictures } */
export async function readDeck(file, say = () => {}) {
  const name = file.name.replace(/\.[^.]+$/, ""), b = new Uint8Array(await file.slice(0, 8).arrayBuffer()), is = (...x) => x.every((v, i) => b[i] === v);
  if (file.size > 12e7) throw Error("This file is larger than 120 MB. Make a smaller one, for example with smaller pictures.");
  if (is(0x25, 0x50, 0x44, 0x46)) return { name, kind: "PDF", ...await pdf(file, say) };
  if (is(0xd0, 0xcf, 0x11, 0xe0)) throw Error("This is an old kind of file, or it has a password. Open it in PowerPoint or Word, choose Save as, and take PPTX, DOCX or PDF.");
  if (is(0x50, 0x4b)) { const Z = await zip(file), has = p => Z.names.some(n => n.startsWith(p)); if (has("ppt/slides/")) { const d = await pptx(file, say); return { name, kind: "PowerPoint", ...d, notes: await notes(Z, d.pictures.length).catch(() => ({})) }; } if (has("word/document")) return { name, kind: "Word", ...await word(Z, say) }; }
  throw Error("JWT opens PowerPoint (PPTX), PDF and Word (DOCX). For another kind, save it as a PDF first.");
}
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.round(w); c.height = Math.round(h); return c; }, blob = c => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(Error("The picture could not be made. Close other programs and try again.")), "image/webp", .9));

async function pdf(file, say) {
  const P = await import(at("pdf.js")); P.GlobalWorkerOptions.workerSrc = at("pdf.worker.js"); let doc;
  try { doc = await P.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false, enableXfa: false, wasmUrl: at("") }).promise; } catch (e) { throw Error(e?.name === "PasswordException" ? "This PDF has a password. Save it without one, then open it again." : "This PDF could not be read. It may be damaged."); }
  const out = [], N = Math.min(doc.numPages, 300);
  for (let i = 1; i <= N; i++) { say(`Page ${i} of ${N}`); const p = await doc.getPage(i), v = p.getViewport({ scale: 1 }), tall = v.height > v.width * 1.1, k = p.getViewport({ scale: Math.min(1920 / v.width, tall ? 9 : 1200 / v.height) }), c = canvas(k.width, k.height); await p.render({ canvas: c, viewport: k, background: "#ffffff" }).promise;
    /* a tall page is shown as its upper and its lower half, so the church can read it */
    if (tall) for (const [j, t] of [[0, "upper half"], [1, "lower half"]]) { const h = c.height * .53, d = canvas(c.width, h); d.getContext("2d").drawImage(c, 0, j ? c.height - h : 0, c.width, h, 0, 0, d.width, d.height); if (!j || !empty(d)) out.push({ blob: await blob(d), label: `Page ${i}, ${t}` }); }
    else out.push({ blob: await blob(c), label: "Page " + i }); p.cleanup(); c.width = 0; }
  const left = doc.numPages - N; doc.loadingTask?.destroy?.(); return { pictures: out, more: left > 0 ? `Only the first ${N} pages were taken.` : "" };
}
const empty = c => { const s = canvas(48, 27), g = s.getContext("2d", { willReadFrequently: true }); g.drawImage(c, 0, 0, 48, 27); const d = g.getImageData(0, 0, 48, 27).data; for (let i = 0; i < d.length; i += 4) if (d[i] < 244 || d[i + 1] < 244 || d[i + 2] < 244) return false; return true; };

async function pptx(file, say) {
  const { PptxViewer, RECOMMENDED_ZIP_LIMITS } = await import(at("pptx.js")), host = document.createElement("div"), out = []; host.style.cssText = "position:fixed;left:-20000px;top:0;width:1280px;background:#fff;color:#000;contain:layout style;pointer-events:none"; host.setAttribute("aria-hidden", "true"); const root = host.attachShadow({ mode: "open" }), box = document.createElement("div"); box.style.width = "1280px"; root.append(box); document.body.append(host);
  try { let v; try { v = await PptxViewer.open(await file.arrayBuffer(), box, { renderMode: "list", listOptions: { windowed: false }, fitMode: "none", zipLimits: { ...RECOMMENDED_ZIP_LIMITS } }); } catch (e) { console.warn(e); throw Error("This PowerPoint file could not be read. In PowerPoint choose Save as, PDF, and open the PDF here."); }
    await wait(600); await Promise.all([...box.querySelectorAll("img")].map(m => m.complete ? 0 : Promise.race([m.decode().catch(() => {}), wait(8000)])));
    const S = [...box.querySelectorAll("[data-slide-index]")]; for (let i = 0; i < S.length; i++) { say(`Slide ${i + 1} of ${S.length}`); const e = S[i].firstElementChild?.firstElementChild || S[i]; out.push({ blob: await blob(await shot(e, e.offsetWidth, e.offsetHeight)), label: "Slide " + (i + 1) }); await wait(0); }
    v.destroy?.(); } finally { host.remove(); }
  if (!out.length) throw Error("There are no slides in this file."); return { pictures: out };
}
const asData = async u => { const b = await (await fetch(u)).blob(); return new Promise(r => { const x = new FileReader; x.onload = () => r(x.result); x.readAsDataURL(b); }); };
/* a drawn slide becomes one picture */
async function shot(el, w, h) {
  const c = el.cloneNode(true), A = [...el.querySelectorAll("canvas")]; [...c.querySelectorAll("canvas")].forEach((x, i) => { const m = document.createElement("img"); m.src = A[i].toDataURL(); m.style.cssText = x.style.cssText; m.width = A[i].clientWidth; m.height = A[i].clientHeight; x.replaceWith(m); });
  for (const m of c.querySelectorAll("img")) if (m.src && !m.src.startsWith("data:")) m.src = await asData(m.src).catch(() => "");
  for (const m of c.querySelectorAll("image")) { const k = m.getAttribute("href") || m.getAttribute("xlink:href"); if (k && !k.startsWith("data:")) { m.removeAttribute("xlink:href"); m.setAttribute("href", await asData(k).catch(() => "")); } }
  for (const m of [c, ...c.querySelectorAll('[style*="blob:"]')]) { let s = m.getAttribute("style") || ""; for (const u of new Set([...s.matchAll(/blob:[^"')\s&]+/g)].map(x => x[0]))) s = s.replaceAll(u, await asData(u).catch(() => "")); m.setAttribute("style", s); }
  c.querySelectorAll("video,audio,iframe,script,object").forEach(x => x.remove()); c.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%">${new XMLSerializer().serializeToString(c)}</foreignObject></svg>`, im = new Image; im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); await im.decode();
  const k = canvas(1920, 1920 * h / w), g = k.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, k.width, k.height); g.drawImage(im, 0, 0, k.width, k.height); return k;
}

/* the notes that the teacher wrote under the slides in PowerPoint */
async function notes(Z, n) {
  const X = async p => { const d = await Z.get(p); return d ? new DOMParser().parseFromString(new TextDecoder().decode(d), "application/xml") : null; }, R = async p => [...(await X(p))?.getElementsByTagName("Relationship") || []].map(r => ({ id: r.getAttribute("Id"), type: r.getAttribute("Type") || "", to: r.getAttribute("Target") || "" }));
  const rel = await R("ppt/_rels/presentation.xml.rels"), order = [...(await X("ppt/presentation.xml")).getElementsByTagName("p:sldId")].map(e => rel.find(r => r.id === e.getAttribute("r:id"))?.to.replace(/^\/?(ppt\/)?/, "")).filter(Boolean), out = {}; if (order.length !== n) return out;
  for (let i = 0; i < n; i++) { const f = order[i].split("/").pop(), t = (await R("ppt/slides/_rels/" + f + ".rels")).find(r => r.type.endsWith("/notesSlide"))?.to; if (!t) continue; const d = await X("ppt/notesSlides/" + t.split("/").pop()); if (!d) continue;
    const body = [...d.getElementsByTagName("p:sp")].find(s => s.getElementsByTagName("p:ph")[0]?.getAttribute("type") === "body"), w = body && [...body.getElementsByTagName("a:p")].map(p => [...p.getElementsByTagName("a:t")].map(x => x.textContent).join("")).join("\n").trim(); if (w) out[i] = w; }
  return out;
}

/* ---------- Word ---------- */
async function zip(f) { const b = new Uint8Array(await f.arrayBuffer()), v = new DataView(b.buffer); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw Error("This file is damaged. Copy it again."); const M = new Map; let p = v.getUint32(e + 16, true); for (let i = v.getUint16(e + 10, true); i > 0 && p + 46 <= b.length && v.getUint32(p, true) === 0x02014b50; i--) { const n = v.getUint16(p + 28, true); M.set(new TextDecoder().decode(b.subarray(p + 46, p + 46 + n)), [v.getUint16(p + 10, true), v.getUint32(p + 20, true), v.getUint32(p + 42, true), v.getUint32(p + 24, true)]); p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
  return { names: [...M.keys()], async get(n) { const x = M.get(n); if (!x || x[3] > 6e7) return null; const s = x[2] + 30 + v.getUint16(x[2] + 26, true) + v.getUint16(x[2] + 28, true), r = b.subarray(s, s + x[1]); return x[0] === 0 ? r : new Uint8Array(await new Response(new Blob([r]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()); } }; }
const MAX = 34, count = t => t.split(/\s+/).filter(Boolean).length;
/* long text is cut after a sentence, or after a comma, so no slide is too full */
function cut(t) { if (count(t) <= MAX) return [t]; const out = []; let now = ""; for (const s of t.match(/[^.!?;]+[.!?;]*["”’)]*\s*/g) || [t]) { if (now && count(now + s) > MAX) { out.push(now.trim()); now = ""; } if (count(s) > MAX) { const w = s.trim().split(/\s+/), n = Math.ceil(w.length / MAX); let a = 0; for (let i = 1; i <= n; i++) { let z = i === n ? w.length : Math.round(w.length * i / n); if (i < n) for (let k = 0; k < 6; k++) if (/,$/.test(w[z - 1 - k] || "")) { z -= k; break; } out.push(w.slice(a, z).join(" ")); a = z; } } else now += s; } if (now.trim()) out.push(now.trim()); return out; }
async function word(Z, say) {
  say("Reading the words"); const X = async n => { const d = await Z.get(n); return d ? new DOMParser().parseFromString(new TextDecoder().decode(d), "application/xml") : null; }, doc = await X("word/document.xml"), W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"; if (!doc) throw Error("This Word file could not be read. Save it as a PDF and open that.");
  const q = (e, n) => [...e.getElementsByTagNameNS(W, n)], val = (e, n) => { const x = e && q(e, n)[0]; return x ? x.getAttributeNS(W, "val") ?? x.getAttribute("w:val") ?? "" : null; }, rels = Object.fromEntries([...(await X("word/_rels/document.xml.rels"))?.getElementsByTagName("Relationship") || []].map(r => [r.getAttribute("Id"), r.getAttribute("Target")])), names = {}; for (const s of q(await X("word/styles.xml") || doc, "style")) { const id = s.getAttributeNS(W, "styleId") || s.getAttribute("w:styleId"); if (id) names[id] = val(s, "name") || id; }
  const S = [], pictures = []; let head = "", lines = [], n = 0; const flush = () => { if (lines.length) S.push({ heading: head, align: lines.some(l => l.b) ? "left" : "", lines: lines.map((l, index) => ({ text: l.t, index })) }); lines = []; n = 0; };
  const put = (t, b) => cut(t).forEach((x, i) => { const w = count(x), text = b && !i ? "•  " + x : x; if (lines.length && (n + w > MAX || lines.length >= 6)) flush(); lines.push({ t: text, b }); n += w; });
  const text = p => { let t = ""; const go = e => { for (const c of e.childNodes) { const k = c.localName; if (k === "t") t += c.textContent; else if (k === "tab") t += " "; else if (k === "br" || k === "cr") t += "\n"; else if (!["del", "instrText", "pPr", "rPr", "drawing", "pict", "txbxContent", "Fallback"].includes(k)) go(c); } }; go(p); return t.replace(/[ \t]+/g, " ").trim(); };
  const body = q(doc, "body")[0]; for (const e of body?.children || []) await each(e);
  async function each(e) { if (e.localName === "sdt") { for (const c of q(e, "sdtContent")[0]?.children || []) await each(c); return; } if (e.localName === "tbl") { flush(); for (const r of q(e, "tr")) { const c = [...r.children].filter(x => x.localName === "tc").map(x => q(x, "p").map(text).filter(Boolean).join(" ")).filter(Boolean); if (c.length) put(c.join("  |  ")); } flush(); return; } if (e.localName !== "p") return;
    const pr = q(e, "pPr")[0], st = (names[val(pr, "pStyle")] || "").toLowerCase(), t = text(e), h = /^(heading|title|kichwa|titre)/.test(st) || val(pr, "outlineLvl") !== null && +val(pr, "outlineLvl") < 9, first = [...e.getElementsByTagNameNS(W, "r")].filter(r => r.textContent.trim()), bold = !h && t && count(t) <= 9 && first.length && first.every(r => { const b = val(q(r, "rPr")[0], "b"); return b !== null && !/^(0|false)$/.test(b); });
    if (t && (h || bold)) { flush(); if (S.length && S.at(-1).only) S.pop(); head = t.replace(/\n/g, " "); S.push({ heading: head, lines: [{ text: head, index: 0 }], only: true, title: /^title/.test(st) }); if (S.at(-1).title) S.at(-1).only = false; } else if (t) { if (S.at(-1)?.only) S.pop(); const b = q(pr || e, "numPr").length > 0 || /list|bullet/.test(st); t.split("\n").filter(x => x.trim()).forEach(x => put(x.trim(), b)); }
    for (const b of e.getElementsByTagNameNS("http://schemas.openxmlformats.org/drawingml/2006/main", "blip")) { const f = rels[b.getAttribute("r:embed")], d = f && /\.(png|jpe?g|gif|webp|bmp)$/i.test(f) && await Z.get("word/" + f.replace(/^\/?(word\/)?/, "")); if (d) { flush(); S.push({ heading: "Picture " + (pictures.length + 1), lines: [], pic: pictures.length }); pictures.push({ blob: new Blob([d], { type: "image/" + f.split(".").pop().toLowerCase().replace("jpg", "jpeg") }), label: "Picture " + (pictures.length + 1) }); } } }
  flush(); const slides = S.map(({ only, title, ...s }) => s); if (!slides.length) throw Error("There are no words in this file."); return { slides, pictures };
}
