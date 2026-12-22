import { cp, mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "public");
const rootFiles = [
  "index.html",
  "login.html",
  "register.html",
  "member-dashboard.html",
  "ministry-leader.html",
  "super-admin.html",
  "projector-login.html",
  "firebase-config.js",
  "manifest.webmanifest",
  "sw.js"
];
const musicDirectorFiles = [
  "index.html",
  "studio.html",
  "song-library.html",
  "members.html",
  "audit.html",
  "ministry.html",
  "projector.html",
  "remote-control.html",
  "computer-studio.html",
  "key-detector.html",
  "musical-transcriber.html",
  "musical-transcriber-v2.html",
  "precision-pitch.html"
];

async function copyRequired(source, destination) {
  const sourcePath = path.join(root, source);
  const info = await stat(sourcePath).catch(() => null);
  if (!info?.isFile()) throw new Error(`Required hosting file is missing: ${source}`);
  await mkdir(path.dirname(destination), { recursive: true });
  await cp(sourcePath, destination);
}
async function copyTree(source, destination) {
  const sourcePath = path.join(root, source);
  const info = await stat(sourcePath).catch(() => null);
  if (!info?.isDirectory()) return;
  await mkdir(destination, { recursive: true });
  for (const entry of await readdir(sourcePath, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const from = path.join(sourcePath, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) await copyTree(path.relative(root, from), to);
    else if (entry.isFile()) await cp(from, to);
  }
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const file of rootFiles) await copyRequired(file, path.join(output, file));
for (const file of musicDirectorFiles) {
  await copyRequired(path.join("music-director", file), path.join(output, "music-director", file));
}
await copyTree("assets", path.join(output, "assets"));

const requiredOutputs = [
  "index.html", "login.html", "register.html", "firebase-config.js",
  "sw.js", "manifest.webmanifest", "member-dashboard.html",
  "ministry-leader.html", "super-admin.html",
  "music-director/studio.html", "music-director/members.html",
  "music-director/song-library.html", "music-director/projector.html",
  "assets/css/jwt-cover-flow.css", "assets/js/jwt-cover-flow.js",
  "assets/css/computer-studio.css", "assets/js/computer-studio.js",
  "music-director/computer-studio.html"
];
for (const file of requiredOutputs) {
  const info = await stat(path.join(output, file)).catch(() => null);
  if (!info?.isFile()) throw new Error(`Hosting output validation failed: ${file}`);
}
console.log(`JWT Hosting bundle ready: ${requiredOutputs.length} required outputs verified in public/.`);
