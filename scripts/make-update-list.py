#!/usr/bin/env python3
"""Lists the site's files with their fingerprints, so the website and the Android app can tell
when something changed and the app can fetch only what changed.
The publish workflow runs it on the site and android/build.sh runs it on the pages packed in the APK.
Usage: make-update-list.py <site folder> <output file>"""
import hashlib, json, pathlib, re, sys
root, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
SKIP = {"sw.js", "JWT_Key_Detector.html", "music-director/JWT-Song-Library-Backup-Layout-Fix.html"}
files = [p for g in ("*.html", "*.js", "*.css", "*.webmanifest") for p in root.glob(g)]
files += [p for d in ("assets", "music-director") for p in (root / d).rglob("*") if p.is_file()]
rows = []
for p in files:
    name = p.relative_to(root).as_posix()
    if name in SKIP: continue
    if not re.fullmatch(r"[A-Za-z0-9._ /-]+", name) or ".." in name: sys.exit("File name not allowed: " + name)
    data = p.read_bytes()
    rows.append((name, hashlib.sha256(data).hexdigest(), len(data)))
rows.sort()
build = hashlib.sha256("".join(f"{n}\t{h}\n" for n, h, _ in rows).encode()).hexdigest()[:12]
new = json.loads((root / "assets/whats-new.json").read_text("utf-8"))
lines = ["build\t" + build, "needs\t" + str(int(new["needsApp"]))]
# the Android app that lies in downloads: number, version, size, fingerprint. Apps from 2.5.0 fetch it inside JWT
apk = root / "downloads/JWT-Worship.apk"
if apk.is_file() and new.get("app"):
    lines.append("\t".join(["app", str(int(new["app"]["code"])), re.fullmatch(r"[0-9.]+", new["app"]["version"])[0], str(apk.stat().st_size), hashlib.sha256(apk.read_bytes()).hexdigest()]))
for n in new["news"]:
    cells = [n["id"], n["title"], *n["items"]]
    if any(re.search(r"[\t\r\n]", c) for c in cells): sys.exit("whats-new.json: keep each text on one line")
    lines.append("\t".join(["news", *cells]))
lines += [f"file\t{h}\t{s}\t{n}" for n, h, s in rows]
out.write_text("\n".join(lines) + "\n", "utf-8")
print(build, len(rows), "files")
