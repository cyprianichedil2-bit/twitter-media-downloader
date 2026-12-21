const ICON = `<svg viewBox="0 0 24 24"><path d="M11 3h2v9.2l3.3-3.3 1.4 1.4L12 16 6.3 10.3l1.4-1.4L11 12.2V3zM5 18h14v2H5v-2z"/></svg>`;

function toast(text) {
  const t = document.createElement("div");
  t.className = "xmd-toast";
  t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}

function getMedia(article) {
  const items = [];
  const seen = new Set();
  const add = (url, ext) => { if (!seen.has(url)) { seen.add(url); items.push({ url, ext }); } };

  article.querySelectorAll('img[src*="pbs.twimg.com/media/"]').forEach((img) => {
    const u = new URL(img.src);
    const ext = u.searchParams.get("format") || u.pathname.split(".").pop() || "jpg";
    u.searchParams.set("name", "orig"); // qualité maximale
    add(u.toString(), ext);
  });

  // Les GIF de X sont en réalité des MP4 muets en boucle
  article.querySelectorAll("video").forEach((v) => {
    const src = v.currentSrc || v.src;
    if (src && src.includes("video.twimg.com/tweet_video/")) add(src, "mp4");
  });
  return items;
}

function tweetInfo(article) {
  const a = article.querySelector('a[href*="/status/"] time')?.closest("a");
  const m = a?.getAttribute("href")?.match(/^\/([^/]+)\/status\/(\d+)/);
  return { user: m?.[1] || "x", id: m?.[2] || Date.now() };
}

async function captureFrames(url) {
  const v = document.createElement("video");
  v.crossOrigin = "anonymous";
  v.muted = true;
  v.playsInline = true;
  v.src = url;
  await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error("chargement vidéo")); });
  const w = v.videoWidth, h = v.videoHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const frames = [];
  v.playbackRate = 0.5; // plus lent = aucune image manquée
  await new Promise((res) => {
    const cb = (_now, meta) => {
      if (!frames.length || frames[frames.length - 1].t !== meta.mediaTime) {
        ctx.drawImage(v, 0, 0);
        frames.push({ data: ctx.getImageData(0, 0, w, h).data, t: meta.mediaTime });
      }
      if (!v.ended) v.requestVideoFrameCallback(cb);
    };
    v.requestVideoFrameCallback(cb);
    v.onended = res;
    v.play();
  });
  return { w, h, frames, duration: v.duration };
}

async function toGif(url) {
  const { w, h, frames, duration } = await captureFrames(url);
  let carry = 0;
  frames.forEach((f, i) => {
    const next = i + 1 < frames.length ? frames[i + 1].t : duration;
    const exact = (next - f.t) * 100 + carry;
    f.delay = Math.max(2, Math.round(exact));
    carry = exact - f.delay;
  });
  const bytes = window.XmdGif.encode(w, h, frames);
  return new Blob([bytes], { type: "image/gif" });
}

const blobToDataUrl = (blob) => new Promise((res) => {
  const r = new FileReader();
  r.onload = () => res(r.result);
  r.readAsDataURL(blob);
});

const send = (url, filename) => chrome.runtime.sendMessage({ type: "download", url, filename });

async function onClick(article, e) {
  e.preventDefault();
  e.stopPropagation();
  const media = getMedia(article);
  if (!media.length) return toast("Aucun média téléchargeable dans ce post");
  const { user, id } = tweetInfo(article);
  for (let i = 0; i < media.length; i++) {
    const m = media[i];
    const base = `${user}_${id}${media.length > 1 ? `_${i + 1}` : ""}`;
    if (m.ext === "mp4" && !e.shiftKey) {
      try {
        toast("Conversion en GIF…");
        const blob = await toGif(m.url);
        send(await blobToDataUrl(blob), `${base}.gif`);
        continue;
      } catch (err) {
        toast("Conversion GIF impossible, téléchargement du MP4");
        console.warn("[X Media Downloader]", err);
      }
    }
    send(m.url, `${base}.${m.ext}`);
  }
}

function process(article) {
  if (article.querySelector(".xmd-btn") || !getMedia(article).length) return;
  const groups = article.querySelectorAll('[role="group"]');
  const bar = groups[groups.length - 1];
  if (!bar) return;
  const btn = document.createElement("div");
  btn.className = "xmd-btn";
  btn.title = "Télécharger le média (Maj+clic : MP4 original pour les GIF)";
  btn.setAttribute("role", "button");
  btn.innerHTML = ICON;
  btn.addEventListener("click", (e) => onClick(article, e));
  bar.appendChild(btn);
}

const scan = () => document.querySelectorAll("article").forEach(process);
let timer;
new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(scan, 200); })
  .observe(document.body, { childList: true, subtree: true });
scan();
