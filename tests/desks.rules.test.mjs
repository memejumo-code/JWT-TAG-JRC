import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds as ok, assertFails as no } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";

// The writes are the same as in assets/js/jwt-desk-phone.js (the computer) and assets/js/jwt-remote.js (the phone).
describe("phone control of the projector", () => {
  let env; const D = "deskabcdef12", as = uid => env.authenticatedContext(uid, { email: uid + "@example.com" }).firestore();
  const people = [["boss", "super_admin", []], ["md", "music_director", []], ["adm", "admin", []], ["pro", "member", ["projector_operator"]], ["med", "member", ["media"]], ["box", "member", [], "active", "projector"], ["lead", "member", ["vocalist"]],
    ["ann", "member", ["vocalist"]], ["snd", "member", ["sound_engineer"]], ["tea", "member", ["teacher"]], ["old", "member", ["projector_operator"], "suspended"], ["wait", "member", ["media"], "pending"]];
  const may = ["boss", "md", "adm", "pro", "med", "box", "lead"], not = ["ann", "snd", "tea", "old", "wait"];
  const desk = (by, more = {}) => ({ name: "Church computer", by, byName: by, s: { at: "a#1", title: "Song", words: ["one"], i: 1, n: 4 }, at: serverTimestamp(), ...more });
  const press = (by, more = {}) => ({ do: "next", from: "a#1", item: "", n: 0, t: Date.now(), by, byName: by, at: serverTimestamp(), ...more });
  const at = (u, id = D) => doc(as(u), "desks", id), to = (u, id) => doc(as(u), "desks", D, "press", id);
  before(async () => { env = await initializeTestEnvironment({ projectId: "jwt-desks", firestore: { rules: readFileSync(process.env.RULES || "firestore.rules.live", "utf8") } }); });
  after(async () => env.cleanup());
  beforeEach(async () => { await env.clearFirestore(); await env.withSecurityRulesDisabled(async c => { const f = c.firestore();
    for (const [id, role, memberTypes, status = "active", deviceType = "personal"] of people) await setDoc(doc(f, "users", id), { displayName: id, role, status, memberTypes, deviceType });
    await setDoc(doc(f, "settings", "offices"), { media: "lead" }); await setDoc(doc(f, "desks", D), { ...desk("md"), at: new Date() }); await setDoc(doc(f, "desks", D, "press", "p0"), { ...press("md"), at: new Date() }); }); });

  test("the leaders and the projector team see the desks and work them", async () => {
    for (const x of may) { await ok(getDoc(at(x))); await ok(getDocs(query(collection(as(x), "desks"), orderBy("at", "desc"), limit(20)))); await ok(getDocs(collection(as(x), "desks", D, "press")));
      await ok(setDoc(at(x), desk(x))); await ok(setDoc(at(x, "newdesk00" + x + "00"), desk(x))); await ok(setDoc(to(x, "n" + x), press(x))); await ok(setDoc(to(x, "h" + x), press(x, { do: "hello", t: 0 }))); await ok(deleteDoc(to(x, "n" + x))); }
  });
  test("other members, suspended and waiting people get nothing", async () => {
    for (const x of not) { await no(getDoc(at(x))); await no(getDocs(collection(as(x), "desks"))); await no(getDocs(collection(as(x), "desks", D, "press"))); await no(setDoc(at(x), desk(x))); await no(setDoc(to(x, "n"), press(x))); await no(setDoc(to(x, "h"), press(x, { do: "hello" }))); await no(deleteDoc(to(x, "p0"))); await no(deleteDoc(at(x))); }
    const out = env.unauthenticatedContext().firestore(); await no(getDoc(doc(out, "desks", D))); await no(setDoc(doc(out, "desks", D, "press", "z"), press("md")));
  });
  test("nobody signs with another name, and a late press is refused", async () => {
    await no(setDoc(at("pro"), desk("md"))); await no(setDoc(to("pro", "a"), press("md"))); await no(setDoc(to("pro", "b"), press("pro", { t: Date.now() - 60000 }))); await no(setDoc(to("pro", "c"), press("pro", { t: Date.now() + 60000 })));
    await no(setDoc(to("pro", "d"), press("pro", { at: new Date() }))); await no(updateDoc(to("pro", "p0"), { do: "stop" })); await no(updateDoc(to("boss", "p0"), { do: "stop" }));
  });
  test("the direct line: the team calls and answers once, nobody else", async () => {
    const call = (by, more = {}) => ({ by, byName: by, offer: "v=0", at: serverTimestamp(), ...more }), link = (u, id) => doc(as(u), "desks", D, "link", id);
    for (const x of may) { await ok(setDoc(link(x, "l" + x), call(x))); await ok(updateDoc(link("md", "l" + x), { answer: "v=0" })); await no(updateDoc(link("md", "l" + x), { answer: "v=1" })); await ok(getDoc(link(x, "l" + x))); await ok(deleteDoc(link(x, "l" + x))); }
    await ok(setDoc(link("md", "q"), call("md"))); for (const x of not) { await no(setDoc(link(x, "z" + x), call(x))); await no(getDocs(collection(as(x), "desks", D, "link"))); await no(updateDoc(link(x, "q"), { answer: "v=0" })); await no(deleteDoc(link(x, "q"))); }
    for (const m of [{ by: "boss" }, { extra: 1 }, { offer: "x".repeat(20001) }, { offer: 1 }, { at: new Date() }, { answer: "v=0" }]) await no(setDoc(link("md", "w"), call("md", m))); await no(updateDoc(link("md", "q"), { offer: "v=2" })); await no(updateDoc(link("md", "q"), { answer: "v=0", by: "boss" }));
  });
  test("only the known presses, and nothing extra or too large", async () => {
    for (const k of ["next", "back", "song", "slide", "item", "words", "black", "stop", "find", "open"]) await ok(setDoc(to("med", "k" + k), press("med", { do: k, n: 1, item: "x" })));
    for (const m of [{ do: "delete" }, { extra: 1 }, { n: 5000 }, { n: "1" }, { from: "x".repeat(91) }, { item: "x".repeat(81) }, { byName: "x".repeat(81) }]) await no(setDoc(to("med", "x"), press("med", m)));
    for (const m of [{ extra: 1 }, { name: "x".repeat(41) }, { s: "text" }, { at: new Date() }]) await no(setDoc(at("med"), desk("med", m))); await no(setDoc(at("med", "Bad"), desk("med"))); await ok(deleteDoc(at("med")));
  });
});
