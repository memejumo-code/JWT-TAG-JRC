#!/usr/bin/env python3
"""Writes the protection rule (Content Security Policy) into every page.
Only JWT's own scripts and the few services it needs may run. Run this after any change to a page:
  python3 scripts/make-csp.py .          write the rule
  python3 scripts/make-csp.py . --check  only look; fails when a page is out of date"""
import base64, glob, hashlib, os, re, sys
root = sys.argv[1] if len(sys.argv) > 1 else "."
check = "--check" in sys.argv
ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/"
# only the page that needs a service may ask it
MORE = {"film-ideas.html": "https://musicbrainz.org "}
def policy(hashes, more=""):
    return "; ".join([
        "default-src 'self'",
        "script-src 'self' 'wasm-unsafe-eval' " + "".join(h + " " for h in hashes) + "https://www.gstatic.com/firebasejs/ https://www.gstatic.com/recaptcha/ https://www.google.com/recaptcha/ https://www.recaptcha.net/recaptcha/ https://apis.google.com " + ORT,
        "worker-src 'self' blob:",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https:",
        "media-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'self' data: blob: https://*.googleapis.com https://*.google.com https://www.gstatic.com https://www.recaptcha.net https://*.cloudfunctions.net https://jwthub.pages.dev https://jwt-tag-jrc.firebaseapp.com https://lrclib.net https://huggingface.co https://*.huggingface.co https://*.hf.co https://raw.githubusercontent.com " + more + ORT,
        "frame-src 'self' blob: https://www.youtube-nocookie.com https://www.youtube.com https://jwt-tag-jrc.firebaseapp.com https://*.google.com https://www.recaptcha.net",
        "object-src 'none'", "base-uri 'self'", "form-action 'self'"])
TAG = re.compile(r'<meta http-equiv="Content-Security-Policy" content="[^"]*">')
bad = []
for f in sorted(glob.glob(os.path.join(root, "*.html")) + glob.glob(os.path.join(root, "music-director", "*.html"))):
    if re.fullmatch(r"google[0-9a-f]+\.html", os.path.basename(f)): continue  # proof of ownership for Google, must stay as it is
    old = open(f, encoding="utf-8", newline="").read()
    s = TAG.sub("", old)
    inline = [m.group(2) for m in re.finditer(r"<script(?![^>]*\bsrc\s*=)([^>]*)>(.*?)</script>", s, re.S | re.I)]
    hashes = list(dict.fromkeys("'sha256-" + base64.b64encode(hashlib.sha256(x.replace("\r\n", "\n").encode()).digest()).decode() + "'" for x in inline))
    m = re.search(r"<meta charset=[^>]*>", s, re.I)
    if not m: sys.exit("no charset line in " + f)
    s = s[:m.end()] + '<meta http-equiv="Content-Security-Policy" content="' + policy(hashes, MORE.get(os.path.basename(f), "")) + '">' + s[m.end():]
    if s != old:
        bad.append(f)
        if not check: open(f, "w", encoding="utf-8", newline="").write(s)
print(("out of date: " if check else "written: ") + str(len(bad)))
if check and bad: print("\n".join(bad)); sys.exit(1)
