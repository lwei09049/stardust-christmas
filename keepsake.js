import { encode } from "./frames.js";

// 署名位留空：不带任何作者名称或链接。想加自己的落款时再填 name / address。
export const brand = {
  name: "",
  address: "",
  enabled: false,
};
export function count(event) {
  try {
    const k = "tree.stats." + event;
    localStorage.setItem(k, String((Number(localStorage.getItem(k)) || 0) + 1));
  } catch {}
}
export function installCTA(recipient) {
  if (!recipient || !brand.enabled || !brand.address) return () => {};
  const link = document.createElement("a");
  link.textContent = "我也想制作一棵  ›";
  link.rel = "noreferrer";
  const url = new URL(
    location.protocol === "file:"
      ? "https://" + brand.address + "/"
      : location.href,
  );
  url.hash = "";
  url.search = "?create=1";
  link.href = url.href;
  link.style.cssText =
    "position:fixed;left:50%;bottom:max(5%,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:14;color:#ffead4;font:15px system-ui;text-align:center;text-decoration:none;white-space:nowrap;padding:10px 21px;background:#140d1aca;border:1px solid #ffd2ae70;border-radius:25px;transition:opacity .45s;opacity:0;pointer-events:none";
  if (brand.name) {
    const label = document.createElement("small");
    label.textContent = "✦   Made with " + brand.name;
    label.style.cssText =
      "display:block;font:italic 13px Georgia;color:#ffdbb7;margin:0 0 4px";
    link.prepend(label);
  }
  link.onclick = () => count("remake-click");
  document.body.append(link);
  link.inert = true;
  let shown = false;
  return (t) => {
    if (t >= 21.92 && !shown) {
      shown = true;
      link.inert = false;
      link.style.opacity = 1;
      link.style.pointerEvents = "auto";
    }
  };
}
export let job = null;
export async function record({
  source,
  seconds,
  map,
  pause,
  seek,
  draft,
  notify,
  quality,
  resize,
  score,
}) {
  if (job) throw Error("正在生成");
  if (!window.VideoEncoder || !window.VideoFrame)
    throw Error("浏览器不支持逐帧导出，请用新版 Safari 或 Chrome");
  const portrait = innerHeight > innerWidth,
    width = portrait ? quality : (quality * 16) / 9,
    height = portrait ? (quality * 16) / 9 : quality;
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const ctx = out.getContext("2d", { alpha: false });
  pause(true);
  try {
    seek(0);
    const blob = await encode({
      out,
      source,
      score,
      seconds,
      map,
      notify,
      install: (v) => {
        job = v;
        if (v) resize(width, height);
      },
      paint(canvas, t) {
        if (canvas.width !== width || canvas.height !== height)
          throw Error("渲染尺寸不足");
        ctx.drawImage(canvas, 0, 0);
        const writing = document.getElementById("tree-writing");
        if (writing && t >= 19.9) ctx.drawImage(writing, 0, 0);
        drawBrand(ctx, t, draft);
      },
    });
    count("export");
    return new File(
      [blob],
      "星尘圣诞夜-" + (quality === 2160 ? "4K" : quality + "p") + ".mp4",
      { type: "video/mp4" },
    );
  } catch (e) {
    console.warn(e.message);
    throw Error(
      document.hidden
        ? "生成已中断，请保持页面打开"
        : quality > 720
          ? "生成失败，请降低清晰度再试"
          : "生成失败，请用新版 Safari 或 Chrome",
    );
  } finally {
    job = null;
    resize();
    out.width = out.height = 1;
    seek(0);
    pause(false);
  }
}
function drawBrand(ctx, t, draft) {
  const { width: w, height: h } = ctx.canvas;
  const size = Math.min(w * 0.045, h * 0.043);
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff0d9";
  ctx.shadowColor = "#000";
  ctx.shadowBlur = 6;
  if (t < 3) {
    ctx.globalAlpha = Math.min(1, (3 - t) / 0.55);
    ctx.font = "500 " + size + "px system-ui";
    ctx.fillText(
      "✧  致 " + (draft.to || "你") + "  ✧",
      w / 2,
      h * 0.13,
      w * 0.88,
    );
    ctx.font = size * 0.78 + "px system-ui";
    ctx.fillText(
      (draft.from || "有人") + " 为你点亮了这棵圣诞树",
      w / 2,
      h * 0.13 + size * 1.45,
      w * 0.88,
    );
  }
  if (brand.enabled && brand.address) {
    const fade = Math.min(1, Math.max(0, (t - 21.9) / 0.8));
    ctx.globalAlpha = 0.94 * fade;
    ctx.textAlign = "center";
    if (brand.name) {
      ctx.font = "italic " + size * 0.81 + "px Georgia";
      ctx.fillText("✦  Made with " + brand.name, w * 0.5, h * 0.88);
    }
    ctx.font = size * 0.69 + "px system-ui";
    ctx.fillText(brand.address, w * 0.5, h * 0.88 + size * 1.08);
  }
  ctx.restore();
}
