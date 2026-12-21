// Encodeur GIF89a : palette locale par image (jusqu'à 256 couleurs, exacte si l'image
// en contient ≤ 256) + compression LZW (sans perte). Exposé via window.XmdGif.
(function () {
  function quantize(rgba, n) {
    const counts = new Map();
    for (let i = 0; i < rgba.length; i += 4) {
      const k = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2];
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    const colorIndex = new Map();
    const palette = [];
    if (counts.size <= 256) {
      for (const k of counts.keys()) {
        colorIndex.set(k, palette.length);
        palette.push([k >> 16, (k >> 8) & 255, k & 255]);
      }
    } else {
      // Median cut pondéré par la fréquence de chaque couleur
      let boxes = [{ items: [...counts].map(([k, c]) => ({ k, c, r: k >> 16, g: (k >> 8) & 255, b: k & 255 })) }];
      const stats = (box) => {
        let min = [255, 255, 255], max = [0, 0, 0], total = 0;
        for (const it of box.items) {
          const v = [it.r, it.g, it.b];
          for (let j = 0; j < 3; j++) { if (v[j] < min[j]) min[j] = v[j]; if (v[j] > max[j]) max[j] = v[j]; total += 0; }
          total += it.c;
        }
        const ranges = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
        const ch = ranges.indexOf(Math.max(...ranges));
        return { total, range: ranges[ch], ch };
      };
      boxes.forEach((b) => Object.assign(b, stats(b)));
      while (boxes.length < 256) {
        let best = -1, score = 0;
        boxes.forEach((b, i) => { if (b.items.length > 1 && b.range > 0 && b.total * (b.range + 1) > score) { score = b.total * (b.range + 1); best = i; } });
        if (best < 0) break;
        const box = boxes[best];
        const key = ["r", "g", "b"][box.ch];
        box.items.sort((a, b) => a[key] - b[key]);
        let acc = 0, cut = 1;
        for (let i = 0; i < box.items.length - 1; i++) { acc += box.items[i].c; cut = i + 1; if (acc >= box.total / 2) break; }
        const a = { items: box.items.slice(0, cut) }, b = { items: box.items.slice(cut) };
        Object.assign(a, stats(a)); Object.assign(b, stats(b));
        boxes.splice(best, 1, a, b);
      }
      for (const box of boxes) {
        let r = 0, g = 0, bl = 0;
        for (const it of box.items) { r += it.r * it.c; g += it.g * it.c; bl += it.b * it.c; }
        const idx = palette.length;
        palette.push([Math.round(r / box.total), Math.round(g / box.total), Math.round(bl / box.total)]);
        for (const it of box.items) colorIndex.set(it.k, idx);
      }
    }
    const indices = new Uint8Array(rgba.length / 4);
    for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
      indices[p] = colorIndex.get((rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2]);
    }
    return { palette, indices };
  }

  function lzw(indices, minCode, out) {
    const clear = 1 << minCode, eoi = clear + 1;
    let size = minCode + 1, next = eoi + 1, dict = new Map();
    const bytes = [];
    let cur = 0, bits = 0;
    const emit = (c) => {
      cur |= c << bits; bits += size;
      while (bits >= 8) { bytes.push(cur & 255); cur >>>= 8; bits -= 8; }
    };
    emit(clear);
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i], key = prefix * 256 + k, hit = dict.get(key);
      if (hit !== undefined) { prefix = hit; continue; }
      emit(prefix);
      if (next === 4096) {
        emit(clear); dict = new Map(); next = eoi + 1; size = minCode + 1;
      } else {
        if (next >= (1 << size)) size++;
        dict.set(key, next++);
      }
      prefix = k;
    }
    emit(prefix);
    if (next >= (1 << size) && size < 12) size++;
    emit(eoi);
    if (bits > 0) bytes.push(cur & 255);
    out.push(minCode);
    for (let i = 0; i < bytes.length; i += 255) {
      const chunk = bytes.slice(i, i + 255);
      out.push(chunk.length, ...chunk);
    }
    out.push(0);
  }

  // frames: [{ data: Uint8ClampedArray RGBA, delay: centisecondes }]
  function encode(width, height, frames) {
    const out = [];
    const w16 = (v) => out.push(v & 255, v >> 8);
    out.push(...[..."GIF89a"].map((c) => c.charCodeAt(0)));
    w16(width); w16(height);
    out.push(0, 0, 0); // pas de palette globale
    out.push(0x21, 0xff, 11, ...[..."NETSCAPE2.0"].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0); // boucle infinie
    for (const f of frames) {
      const { palette, indices } = quantize(f.data, 256);
      const bits = Math.max(2, Math.ceil(Math.log2(palette.length)));
      out.push(0x21, 0xf9, 4, 0x04, f.delay & 255, f.delay >> 8, 0, 0); // disposal=1, délai
      out.push(0x2c); w16(0); w16(0); w16(width); w16(height);
      out.push(0x80 | (bits - 1)); // palette locale
      for (let i = 0; i < 1 << bits; i++) out.push(...(palette[i] || [0, 0, 0]));
      lzw(indices, bits, out);
    }
    out.push(0x3b);
    return new Uint8Array(out);
  }

  window.XmdGif = { encode };
})();
