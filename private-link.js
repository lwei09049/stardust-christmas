const api = "/api/tree-cards";
const localHost = /^(?:localhost|127(?:\.\d+){3}|0\.0\.0\.0|\[::1\]|)$/;
// 纯静态托管（Vercel / Pages 等）没有 /api/tree-cards 后端时，改成 false，
// 贺卡就会退回"复制分享链接"，不会去请求不存在的接口。
export const cloud = location.protocol === "https:" && !localHost.test(location.hostname);
const b64 = (b) =>
  btoa(String.fromCharCode(...new Uint8Array(b)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
const unb64 = (s) =>
  Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) =>
    c.charCodeAt(0),
  );
async function request(url, options = {}) {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 30000);
  try {
    const r = await fetch(url, {
      ...options,
      signal: controller.signal,
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
    });
    if (!r.ok)
      throw Error(
        r.status === 410
          ? "贺卡已过期"
          : r.status === 404
            ? "找不到这份贺卡"
            : "分享服务暂不可用",
      );
    return await r.arrayBuffer();
  } finally {
    clearTimeout(timer);
  }
}
export async function shareCard(url) {
  const raw = new TextEncoder().encode(new URL(url).hash);
  const key = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, raw);
  const body = new Blob([iv, ct], { type: "application/octet-stream" });
  const id = new TextDecoder().decode(
    await request(api, { method: "POST", body }),
  );
  if (!/^\d{13}_[a-f0-9]{32}$/.test(id)) throw Error("未生成分享链接");
  return (
    location.origin +
    "/tree/#c=" +
    id +
    "." +
    b64(await crypto.subtle.exportKey("raw", key))
  );
}
export async function unseal(hash) {
  const m = /^#c=(\d{13}_[a-f0-9]{32})\.([\w-]{43})$/.exec(hash);
  if (!m) throw Error("链接不完整");
  const key = await crypto.subtle.importKey(
    "raw",
    unb64(m[2]),
    "AES-GCM",
    false,
    ["decrypt"],
  );
  const buf = await request(api + "?id=" + m[1]);
  const text = new TextDecoder().decode(
    await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: buf.slice(0, 12) },
      key,
      buf.slice(12),
    ),
  );
  if (!text.startsWith("#gift=")) throw Error("贺卡格式错误");
  return text;
}
