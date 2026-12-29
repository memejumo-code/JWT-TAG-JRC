import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds as ok, assertFails as no } from "@firebase/rules-unit-testing";
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, Timestamp, where, writeBatch } from "firebase/firestore";

// The writes are the same as in assets/js/jwt-help.js and assets/js/jwt-support.js.
describe("support chats and help on the screen", () => {
  let env; const as = uid => env.authenticatedContext(uid, { email: uid + "@example.com" }).firestore();
  const people = [["boss", "super_admin", "active"], ["md", "music_director", "active"], ["adm", "admin", "active"], ["ann", "member", "active"], ["ben", "member", "active"], ["new", "member", "pending"]];
  function send(by, person, text, more = {}, msg = {}) {
    const db = as(by), b = writeBatch(db), chat = doc(db, "supportChats", person);
    b.set(doc(collection(chat, "messages")), { by, byName: by, text, page: "index.html", at: serverTimestamp(), ...msg });
    b.set(chat, { name: person, lastText: text.slice(0, 160), lastBy: by, lastAt: serverTimestamp(), [by === "boss" ? "newForMember" : "newForAdmin"]: true, ...more }, { merge: true });
    return b.commit();
  }
  const first = by => by === "boss" ? { newForAdmin: false, sharing: false } : { newForMember: false, sharing: false };
  const live = (by, person, state = "on", more = {}) => setDoc(doc(as(by), "supportLive", person), { sid: "s1", state, page: "index.html", at: serverTimestamp(), ...more });
  const press = (by, person, more = {}) => addDoc(collection(as(by), "supportLive", person, "press"), { sid: "s1", kind: "press", h: 4, y: 0, to: "", n: 1, at: serverTimestamp(), ...more });
  const view = (by, person) => setDoc(doc(as(by), "supportLive", person, "view", "now"), { sid: "s1", z: "0{}", at: serverTimestamp() });
  before(async () => { env = await initializeTestEnvironment({ projectId: "jwt-support", firestore: { rules: readFileSync(process.env.RULES || "firestore.rules.live", "utf8") } }); });
  after(async () => env.cleanup());
  beforeEach(async () => { await env.clearFirestore(); await env.withSecurityRulesDisabled(async c => { const f = c.firestore(); for (const [id, role, status] of people) await setDoc(doc(f, "users", id), { displayName: id, role, status, memberTypes: [] }); }); });

  test("a member writes, the Super Admin reads and answers", async () => {
    await ok(send("ann", "ann", "Hello", first("ann"))); await ok(send("ann", "ann", "Again"));
    const b = as("boss"); await ok(getDocs(query(collection(b, "supportChats"), orderBy("lastAt", "desc"), limit(100)))); await ok(getDocs(query(collection(b, "supportChats"), where("newForAdmin", "==", true)))); await ok(getDocs(query(collection(b, "supportChats", "ann", "messages"), orderBy("at"))));
    await ok(setDoc(doc(b, "supportChats", "ann"), { newForAdmin: false }, { merge: true })); await ok(send("boss", "ann", "Yes"));
    await ok(getDocs(collection(as("ann"), "supportChats", "ann", "messages"))); await ok(setDoc(doc(as("ann"), "supportChats", "ann"), { newForMember: false }, { merge: true })); await ok(getDoc(doc(as("ben"), "supportChats", "ben")));
  });
  test("the Super Admin may write first", async () => { await ok(send("boss", "ben", "Hello Ben", first("boss"))); });
  // The marks are in firestore.rules.next until the owner agrees, so they are only checked there.
  test("delivered and read: each side marks only for itself, with the time of now", async t => {
    if (!readFileSync(process.env.RULES || "firestore.rules.live", "utf8").includes("ownMarks")) return t.skip("not in these rules");
    const put = (x, v, id = "ann") => setDoc(doc(as(x), "supportChats", id), v, { merge: true }), now = serverTimestamp(), old = Timestamp.fromMillis(Date.now() - 3600000);
    await ok(send("ann", "ann", "Hello", first("ann"))); await ok(put("boss", { gotAdmin: now })); await ok(put("boss", { readAdmin: now })); await ok(put("boss", { newForAdmin: false }));
    await no(put("ann", { gotAdmin: now })); await no(put("ann", { readAdmin: now })); await no(put("boss", { gotMember: now })); await no(put("boss", { readMember: now })); await no(put("boss", { readAdmin: old })); await no(put("boss", { readAdmin: true }));
    await ok(send("boss", "ann", "Yes")); await ok(put("ann", { gotMember: now })); await ok(put("ann", { readMember: now })); await ok(put("ann", { newForMember: false })); await ok(send("ann", "ann", "Thank you"));
    await no(send("ann", "ann", "x", { readAdmin: now })); await no(send("boss", "ann", "x", { readMember: now })); for (const x of ["md", "ben", "new"]) await no(put(x, { gotAdmin: now })); await no(put("ann", { other: 1 }));
  });
  test("nobody else reads or writes a chat, leaders included", async () => {
    await send("ann", "ann", "Private", first("ann"));
    for (const x of ["md", "adm", "ben", "new"]) { const d = as(x); await no(getDoc(doc(d, "supportChats", "ann"))); await no(getDocs(collection(d, "supportChats"))); await no(getDocs(collection(d, "supportChats", "ann", "messages"))); await no(send(x, "ann", "Hi")); await no(deleteDoc(doc(d, "supportChats", "ann"))); }
    await no(send("new", "new", "Hi", first("new")));
  });
  test("a message cannot be false, empty, too long or changed", async () => {
    await no(send("ann", "ann", "x", first("ann"), { by: "boss" })); await no(send("ann", "ann", "", first("ann"))); await no(send("ann", "ann", "y".repeat(2001), first("ann"))); await no(send("ann", "ann", "x", { ...first("ann"), role: "super_admin" })); await no(send("ann", "ann", "x", { ...first("ann"), lastBy: "boss" }));
    await send("ann", "ann", "Hello", first("ann")); const m = (await getDocs(collection(as("ann"), "supportChats", "ann", "messages"))).docs[0]; await no(setDoc(doc(as("ann"), "supportChats", "ann", "messages", m.id), { text: "Other" }, { merge: true })); await no(setDoc(doc(as("boss"), "supportChats", "ann", "messages", m.id), { text: "Other" }, { merge: true }));
  });
  test("only the member switches sharing on", async () => {
    await no(live("boss", "ann")); await no(live("md", "ann")); await no(live("ben", "ann")); await no(live("new", "new")); await send("ann", "ann", "Hi", first("ann")); await no(send("boss", "ann", "Hi", { sharing: true })); await ok(send("ann", "ann", "Hi", { sharing: true })); await ok(send("boss", "ann", "Hi")); await ok(live("ann", "ann")); await ok(view("ann", "ann")); await no(view("boss", "ann"));
  });
  test("the Super Admin sees and presses only while it is on", async () => {
    await no(press("boss", "ann")); const see = x => getDoc(doc(as(x), "supportLive", "ann", "view", "now")); await no(see("boss"));
    await live("ann", "ann"); await view("ann", "ann"); await ok(see("boss")); await ok(press("boss", "ann")); await ok(press("boss", "ann", { kind: "go", to: "tuner.html" })); await no(press("boss", "ann", { sid: "old" })); await no(press("boss", "ann", { kind: "type" })); await no(press("boss", "ann", { text: "x" }));
    for (const x of ["md", "adm", "ben", "ann"]) await no(press(x, "ann")); for (const x of ["md", "adm", "ben"]) await no(see(x));
    const q = await ok(getDocs(query(collection(as("ann"), "supportLive", "ann", "press"), where("sid", "==", "s1")))); await ok(deleteDoc(doc(as("ann"), "supportLive", "ann", "press", (await getDocs(query(collection(as("ann"), "supportLive", "ann", "press"), where("sid", "==", "s1")))).docs[0].id)));
    await ok(live("ann", "ann", "off")); await no(see("boss")); await no(press("boss", "ann")); await ok(deleteDoc(doc(as("ann"), "supportLive", "ann", "view", "now")));
  });
  test("sharing that was forgotten ends by itself", async () => {
    await env.withSecurityRulesDisabled(async c => { const f = c.firestore(); await setDoc(doc(f, "supportLive", "ann"), { sid: "s1", state: "on", page: "x", at: Timestamp.fromMillis(Date.now() - 36 * 60000) }); await setDoc(doc(f, "supportLive", "ann", "view", "now"), { sid: "s1", z: "0", at: Timestamp.now() }); });
    await no(getDoc(doc(as("boss"), "supportLive", "ann", "view", "now"))); await no(press("boss", "ann"));
  });
  test("asking to see the screen", async () => {
    const ask = x => setDoc(doc(as(x), "supportLive", "ann", "boss", "now"), { ask: true, name: "Boss", sid: "q1", at: serverTimestamp() }); await ok(ask("boss")); await no(ask("md")); await no(ask("ann")); await ok(getDoc(doc(as("ann"), "supportLive", "ann", "boss", "now"))); await no(getDoc(doc(as("ben"), "supportLive", "ann", "boss", "now")));
  });
});
