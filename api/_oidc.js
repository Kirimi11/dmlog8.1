// GitHub Actions が出す身分証（OIDC の券）を確かめる。鍵を作って渡さなくても「決めた非公開リポジトリの自動処理」だけを通せる。
// 公開鍵は GitHub から読み、署名・宛て先・期限・リポジトリ・枝・非公開であることを全部見る。
import { createPublicKey, verify } from "node:crypto";
const ISS = "https://token.actions.githubusercontent.com";
export const AUD = "dmlog-reports";
const REPO = () => process.env.REPORT_REPO || "Kirimi11/dmlog-reports";
const OWNER_ID = "94500759"; // Kirimi11（名前が変わったり、ほかの人が同じ名前を取ったりしても通さない）
let cache = { at: 0, keys: [] };
async function keyOf(kid) {
  const hit = () => cache.keys.find((k) => k.kid === kid);
  if (!hit() || Date.now() - cache.at > 3600e3) {
    if (Date.now() - cache.at > 30e3) { // にせの券で何度も読みに行かせない
      const r = await fetch(`${ISS}/.well-known/jwks`);
      if (!r.ok) throw new Error(`jwks ${r.status}`);
      cache = { at: Date.now(), keys: (await r.json()).keys || [] };
    }
  }
  return hit();
}
const part = (s) => JSON.parse(Buffer.from(s, "base64url").toString("utf8"));
export async function githubOk(token, now = Date.now()) {
  if (typeof token !== "string" || token.length > 8000) return false;
  const p = token.split(".");
  if (p.length !== 3) return false;
  let h, c;
  try {
    [h, c] = [part(p[0]), part(p[1])];
  } catch {
    return false;
  }
  if (!h || !c || h.alg !== "RS256" || typeof h.kid !== "string") return false;
  const s = now / 1000;
  if (c.iss !== ISS || c.aud !== AUD || !(c.exp > s) || !(c.nbf == null || c.nbf <= s + 60)) return false;
  if (String(c.repository || "").toLowerCase() !== REPO().toLowerCase() || String(c.repository_owner_id) !== OWNER_ID) return false;
  if (c.repository_visibility !== "private" || c.ref !== "refs/heads/main") return false;
  const k = await keyOf(h.kid);
  if (!k) return false;
  return verify("RSA-SHA256", Buffer.from(`${p[0]}.${p[1]}`), createPublicKey({ key: k, format: "jwk" }), Buffer.from(p[2], "base64url"));
}
