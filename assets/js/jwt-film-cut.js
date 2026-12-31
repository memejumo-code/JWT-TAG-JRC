/* Takes the sound out of a film or a song file, in pieces, without loading the whole film. Nothing leaves the device. */
import { Input, BlobSource, ALL_FORMATS, EncodedPacketSink, Output, BufferTarget, Mp4OutputFormat, WebMOutputFormat, WavOutputFormat, EncodedAudioPacketSource } from "../vendor/film-reader.js";
export async function open(file) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS }), track = await input.getPrimaryAudioTrack(); if (!track) throw Error("no-sound");
  const codec = track.codec, dur = await track.computeDuration(), config = await track.getDecoderConfig(), sink = new EncodedPacketSink(track), wav = /^pcm|^ulaw|^alaw/.test(codec || ""), web = /opus|vorbis/.test(codec || ""); if (!codec || !config) throw Error("sound-kind");
  const make = () => wav ? new WavOutputFormat() : web ? new WebMOutputFormat() : new Mp4OutputFormat();
  /* one piece as a small file of its own, with the sound exactly as it is in the film */
  async function cut(from, to) {
    const out = new Output({ format: make(), target: new BufferTarget() }), src = new EncodedAudioPacketSource(codec); out.addAudioTrack(src); await out.start();
    let p = await sink.getPacket(Math.max(0, from)) || await sink.getFirstPacket(), first = null; for (; p && p.timestamp < to; p = await sink.getNextPacket(p)) { first ??= p.timestamp; await src.add(p.clone({ timestamp: p.timestamp - first }), { decoderConfig: config }); }
    if (first === null) return null; await out.finalize(); return new Blob([out.target.buffer], { type: wav ? "audio/wav" : web ? "audio/webm" : "audio/mp4" });
  }
  return { dur, codec, cut, close: () => input.dispose?.() };
}
/* decoded at the wanted rate, which is quick and light */
export const decode = async (blob, sr, ch = 1) => new OfflineAudioContext(ch, 1, sr).decodeAudioData(await blob.arrayBuffer());
/* all of it, minute by minute. on(part) from 0 to 1. stop() true ends it */
export async function find(film, on, stop) {
  const w = new Worker(new URL("./jwt-film-ear.js", import.meta.url)), SR = 11025, STEP = 60; let bad = 0, wake = null; try { wake = await navigator.wakeLock?.request("screen"); } catch {}
  const back = () => new Promise((ok, no) => { w.onmessage = e => ok(e.data); w.onerror = e => no(Error(e.message || "worker")); });
  try {
    w.postMessage({ type: "start" });
    for (let t = 0; t < film.dur; t += STEP) {
      if (stop?.()) return null; const want = Math.round(Math.min(STEP, film.dur - t) * SR), pcm = new Float32Array(want), piece = await film.cut(t, Math.min(film.dur, t + STEP)); if (piece) try { const b = await decode(piece, SR); pcm.set(b.getChannelData(0).subarray(0, want)); } catch (e) { if (++bad > 2 && bad > t / STEP) throw Error("sound-kind"); }
      const r = back(); w.postMessage({ type: "part", pcm, sr: SR }, [pcm.buffer]); await r; on?.(Math.min(1, (t + STEP) / film.dur));
    }
    const r = back(); w.postMessage({ type: "end" }); return await r;
  } finally { w.terminate(); wake?.release?.(); }
}
