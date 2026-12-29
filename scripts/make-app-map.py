#!/usr/bin/env python3
"""Writes assets/js/jwt-app-map.js: what every page of JWT says and offers, so the assistant can answer questions about it.
Run it again when the pages change. Usage: make-app-map.py <site folder>"""
import html, json, pathlib, re, sys
root = pathlib.Path(sys.argv[1])
SKIP = {"JWT_Key_Detector.html", "app-signin.html", "music-director/JWT-Song-Library-Backup-Layout-Fix.html", "guide.html", "assistant.html", "offline.html", "music-director/ministry.html", "music-director/teacher-management.html"}
out = {}
for p in sorted([*root.glob("*.html"), *root.glob("music-director/*.html")]):
    name = p.relative_to(root).as_posix()
    if name in SKIP or name.startswith("google"): continue
    s = p.read_text("utf-8")
    title = html.unescape(re.search(r"<title>(.*?)</title>", s, re.S).group(1)) if "<title>" in s else name
    s = re.sub(r"<(script|style|svg|template)\b.*?</\1>", " ", s, flags=re.S | re.I)
    if "http-equiv=\"refresh\"" in s: continue
    seen, words = set(), []
    for tag, attrs, body in re.findall(r"<(h1|h2|h3|button|label|summary|legend|p|option|a|li)\b([^>]*)>(.*?)(?=<(?:h1|h2|h3|button|label|summary|legend|p|option|a|li|select|input|textarea|div|section)\b|</\1>)", s, flags=re.S | re.I):
        t = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", body))).strip()
        if not t: m = re.search(r'aria-label="([^"]+)"', attrs); t = html.unescape(m.group(1)) if m else ""
        if len(t) < 3 or t.lower() in seen or "${" in t: continue
        seen.add(t.lower()); words.append(t[:220])
    text = " | ".join(words)
    if len(text) > 40: out[name] = title + ": " + text[:2600]
js = "/* Made by scripts/make-app-map.py. What each page of JWT says and offers. */\nglobalThis.JWTAppMap=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
(root / "assets/js/jwt-app-map.js").write_text(js, "utf-8")
print(len(out), "pages", len(js), "characters")
