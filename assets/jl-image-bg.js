// Paints each product image frame with the image's own background colour (sampled from its
// edges), so contained photos sit on a seamless background instead of a fixed grey.
(() => {
  if (window.jlImageBg) return;
  window.jlImageBg = true;

  const SELECTOR = [
    '.jl-card__img',
    '.jl-search__card-img',
    '.jl-qa__img',
    '.jl-cartp__img',
    '.jl-cd__up-img',
    '.cart-drawer .cart-item__image',
    '.jl-pdp__img',
    '.jl-pdp__thumb-img',
  ].join(',');
  const FRAMES = '.jl-card__media, .jl-search__card-media, .jl-qa__media, .jl-pdp__slide, .jl-pdp__thumb';
  const cache = new Map();

  async function sample(src) {
    if (cache.has(src)) return cache.get(src);
    const job = (async () => {
      const response = await fetch(src, { mode: 'cors', credentials: 'omit' });
      const bitmap = await createImageBitmap(await response.blob());
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(bitmap, 0, 0);
      const w = bitmap.width - 1;
      const h = bitmap.height - 1;
      const points = [
        [2, 2], [w - 2, 2], [2, h - 2], [w - 2, h - 2],
        [w >> 1, 2], [w >> 1, h - 2], [2, h >> 1], [w - 2, h >> 1],
      ];
      const sum = [0, 0, 0];
      points.forEach(([x, y]) => {
        const d = ctx.getImageData(x, y, 1, 1).data;
        sum[0] += d[0];
        sum[1] += d[1];
        sum[2] += d[2];
      });
      return `rgb(${sum.map((v) => Math.round(v / points.length)).join(', ')})`;
    })();
    cache.set(src, job);
    return job;
  }

  async function paint(img) {
    const src = img.currentSrc || img.src;
    if (!src || img.dataset.jlBg === src) return;
    img.dataset.jlBg = src;
    try {
      const color = await sample(src);
      const frame = img.closest(FRAMES) || img;
      frame.style.backgroundColor = color;
      if (frame !== img) img.style.backgroundColor = 'transparent';
    } catch (error) {
      // Leave the default frame colour when the image can't be read.
    }
  }

  function scan(root = document) {
    root.querySelectorAll?.(SELECTOR).forEach((img) => {
      if (img.complete && img.naturalWidth) paint(img);
      else img.addEventListener('load', () => paint(img), { once: true });
    });
  }

  const start = () => {
    scan();
    new MutationObserver((mutations) => {
      mutations.forEach((m) => {
        m.addedNodes.forEach((node) => node.nodeType === 1 && scan(node.parentElement || node));
        if (m.type === 'attributes' && m.target.matches?.(SELECTOR)) paint(m.target);
      });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
