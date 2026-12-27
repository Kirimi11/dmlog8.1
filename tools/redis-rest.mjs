// 手元の本物の Redis に、Upstash と同じ形（POST /pipeline）でつなぐ中継ぎ。api/room.js の命令が本物でも同じ答えになるかを見る時だけ使う（12-27）
//   redis-server --port 6399 --save "" & node tools/redis-rest.mjs 6399 6400 & REST=http://127.0.0.1:6400 node tools/room-poll-test.mjs
import http from "node:http"; import net from "node:net";
const [rp, hp] = process.argv.slice(2).map(Number), sock = net.connect(rp, "127.0.0.1"), wait = []; let buf = Buffer.alloc(0);
const parse = (i) => { const e = buf.indexOf("\r\n", i); if (e < 0) return null; const t = String.fromCharCode(buf[i]), l = buf.toString("utf8", i + 1, e), n = e + 2; if (t === "+") return [l, n]; if (t === ":") return [+l, n]; if (t === "-") return [{ error: l }, n]; if (t === "$") { if (+l < 0) return [null, n]; return buf.length < n + +l + 2 ? null : [buf.toString("utf8", n, n + +l), n + +l + 2]; } const a = []; let p = n; for (let k = 0; k < +l; k++) { const x = parse(p); if (!x) return null; a.push(x[0]); p = x[1]; } return [a, p]; };
sock.on("data", (d) => { buf = Buffer.concat([buf, d]); for (let x; wait.length && buf.length && (x = parse(0)); ) { buf = buf.subarray(x[1]); wait.shift()(x[0]); } });
const run = (c) => new Promise((ok) => { wait.push(ok); sock.write(`*${c.length}\r\n` + c.map((x) => `$${Buffer.byteLength(String(x))}\r\n${x}\r\n`).join("")); });
http.createServer((q, s) => { let b = ""; q.on("data", (d) => (b += d)); q.on("end", async () => { const r = await Promise.all(JSON.parse(b).map(run)); s.end(JSON.stringify(r.map((x) => (x && x.error ? x : { result: x })))); }); }).listen(hp, "127.0.0.1");
