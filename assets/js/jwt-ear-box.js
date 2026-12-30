/* The hidden page around the speech program (jwt-ear-worker.js). The projector desk sends a line, and the program answers on it. */
const ear = new Worker("../assets/js/jwt-ear-worker.js", { type: "module" });
addEventListener("message", e => { if (e.origin === location.origin && e.source === parent && e.ports[0]) ear.postMessage({ port: e.ports[0] }, [e.ports[0]]); });
ear.onerror = e => parent.postMessage({ earBroken: e.message || "worker" }, location.origin); parent.postMessage({ earBox: true, open: self.crossOriginIsolated }, location.origin);
