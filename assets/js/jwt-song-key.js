/* One plain name for a song, so that it is the same song when it is written another way. firestore.rules makes the same name. */
export const keyOf = t => "s_" + String(t || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
