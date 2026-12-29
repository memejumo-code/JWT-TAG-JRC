import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds as ok, assertFails as no } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { keyOf } from "../assets/js/jwt-song-key.js";

// The writes are the same as in assets/js/jwt-book-songs.js.
describe("nyimbo za vitabuni", () => {
  let env; const as = uid => (uid ? env.authenticatedContext(uid, { email: uid + "@example.com" }) : env.unauthenticatedContext()).firestore();
  const people = [["boss", "super_admin"], ["md", "music_director"], ["tea", "member"], ["ann", "member"], ["ben", "member"], ["old", "member", "suspended"], ["new", "member", "pending"]], T = "Yesu Kwetu ni Rafiki", at = (u, t = T) => doc(as(u), "bookSongs", keyOf(t));
  const v = (by, more = {}) => ({ title: T, artist: "", language: "Kiswahili", key: "G", book: "", no: "", also: [], by, at: serverTimestamp(), ...more });
  before(async () => { env = await initializeTestEnvironment({ projectId: "jwt-books", firestore: { rules: readFileSync(process.env.RULES || "firestore.rules.live", "utf8") } }); });
  after(async () => env.cleanup());
  beforeEach(async () => { await env.clearFirestore(); await env.withSecurityRulesDisabled(async c => { const f = c.firestore(); for (const [id, role, status = "active"] of people) await setDoc(doc(f, "users", id), { displayName: id, role, status, memberTypes: [] }); await setDoc(doc(f, "jwtTeachers", "tea"), { status: "active" }); }); });

  test("a member records a hymn once, and every member reads it", async () => {
    await ok(setDoc(at("ann"), v("ann"))); await no(setDoc(at("ben"), v("ben"))); for (const x of ["ben", "tea", "md", "boss"]) await ok(getDocs(collection(as(x), "bookSongs"))); for (const x of ["old", "new", ""]) await no(getDocs(collection(as(x), "bookSongs")));
    await ok(setDoc(at("ben", "Mwamba wenye imara!"), v("ben", { title: "Mwamba wenye imara!" })));
  });
  test("nobody records words, another name or for another person", async () => {
    await no(setDoc(at("ann"), v("ann", { lyrics: "words" }))); await no(setDoc(at("ann", "Another"), v("ann"))); await no(setDoc(at("ann"), v("ben"))); await no(setDoc(at("ann"), v("ann", { book: "Tenzi" }))); await no(setDoc(at("ann"), v("ann", { title: "" }))); await no(setDoc(at("old"), v("old"))); await no(setDoc(at("new"), v("new")));
  });
  test("leaders and teachers write the book and number, or take it out", async () => {
    await ok(setDoc(at("ann"), v("ann"))); const u = x => updateDoc(at(x), { book: "Tenzi za Rohoni", no: "12", at: serverTimestamp() }); for (const x of ["tea", "md", "boss"]) await ok(u(x)); await no(u("ann")); await no(u("ben")); await ok(updateDoc(at("md"), { title: T.toUpperCase(), at: serverTimestamp() })); await no(updateDoc(at("md"), { title: "Other", at: serverTimestamp() })); await no(updateDoc(at("md"), { lyrics: "x", at: serverTimestamp() })); await no(deleteDoc(at("ann"))); await ok(deleteDoc(at("tea")));
  });
  test("a corrected name moves, and the old one is remembered", async () => {
    const W = "Yesu kwetu ni lafiki", move = x => { const f = as(x), b = writeBatch(f); b.set(doc(f, "bookSongs", keyOf(T)), v(x, { book: "Tenzi za Rohoni", no: "9", also: [keyOf(W)] })); b.delete(doc(f, "bookSongs", keyOf(W))); return b.commit(); };
    await ok(setDoc(at("ann", W), v("ann", { title: W }))); await no(move("ann")); await ok(move("tea")); await no(setDoc(at("ben", "Kaa nami"), v("ben", { title: "Kaa nami", also: ["s_x"] })));
  });
});
