/* Notification bell: practice completions, assessments and rehearsal updates
   addressed to the signed-in user. Uses the existing notifications/{uid}/items records. */
import { collection, query, orderBy, limit, onSnapshot, doc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

export function mountBell(db, uid) {
  const button = document.getElementById("jwtBell"), panel = document.getElementById("jwtBellPanel");
  if (!button || !panel) return;
  const badge = button.querySelector(".bell-count"), list = panel.querySelector("[data-list]");
  const close = () => { panel.hidden = true; button.setAttribute("aria-expanded", "false"); };
  button.hidden = false;
  button.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    button.setAttribute("aria-expanded", String(!panel.hidden));
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) { close(); button.focus(); } });
  document.addEventListener("click", e => { if (!panel.contains(e.target) && !button.contains(e.target)) close(); });

  onSnapshot(query(collection(db, "notifications", uid, "items"), orderBy("createdAt", "desc"), limit(30)), snapshot => {
    const unread = snapshot.docs.filter(d => d.data().read !== true).length;
    badge.hidden = !unread;
    badge.textContent = unread;
    button.setAttribute("aria-label", unread ? unread + " unread notifications" : "Notifications");
    list.replaceChildren();
    if (!snapshot.size) { list.textContent = "Nothing new. Practice and rehearsal updates will appear here."; return; }
    snapshot.docs.forEach(item => {
      const n = item.data(), row = document.createElement("button"), title = document.createElement("strong"), text = document.createElement("span"), when = document.createElement("small");
      row.type = "button";
      row.className = "bell-item" + (n.read === true ? "" : " unread");
      title.textContent = n.title || "JWT update";
      text.textContent = n.message || "";
      when.textContent = " " + (n.createdAt?.toDate?.().toLocaleString() || "Just now");
      row.append(title, text, when);
      if (n.read !== true) row.addEventListener("click", async () => {
        row.disabled = true;
        try { await updateDoc(doc(db, "notifications", uid, "items", item.id), { read: true, readAt: serverTimestamp() }); }
        catch (error) { row.disabled = false; console.warn("Notification not marked as read:", error); }
      });
      list.append(row);
    });
  }, error => { list.textContent = "Notifications could not load: " + error.message; });
}
