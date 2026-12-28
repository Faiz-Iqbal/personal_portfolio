/* Edge refraction for Chromium. Other browsers keep the frosted glass from glass.css. */
(function () {
  'use strict';
  const brands = navigator.userAgentData && navigator.userAgentData.brands;
  if (!brands || !brands.some(b => b.brand === 'Chromium')) return;
  if (matchMedia('(prefers-reduced-transparency: reduce)').matches) return;

  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  document.body.appendChild(svg);

  // Red = x shift, green = y shift, 128 = none. Only a band near the edge bends.
  function lensMap(w, h, radius, bezel) {
    const s = Math.min(1, 500 / Math.max(w, h));
    const cw = Math.max(2, Math.round(w * s)), ch = Math.max(2, Math.round(h * s));
    const canvas = document.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(cw, ch);
    const r = Math.min(radius, w / 2, h / 2);
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      const px = (i + .5) / s - w / 2, py = (j + .5) / s - h / 2;
      const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), len = Math.hypot(ox, oy);
      const depth = r - len - Math.min(Math.max(qx, qy), 0);
      let nx = 0, ny = 0;
      if (len > 0) { nx = ox / len; ny = oy / len; } else if (qx > qy) nx = 1; else ny = 1;
      const t = Math.min(1, Math.max(0, 1 - depth / bezel));
      const k = t * t;
      const p = (j * cw + i) * 4;
      img.data[p] = 128 - Math.sign(px) * nx * k * 127;
      img.data[p + 1] = 128 - Math.sign(py) * ny * k * 127;
      img.data[p + 2] = 128; img.data[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL();
  }

  let uid = 0;
  function makeLens(opts) {
    const id = 'lens-' + (++uid);
    const f = document.createElementNS(NS, 'filter');
    f.id = id;
    f.setAttribute('filterUnits', 'userSpaceOnUse');
    f.setAttribute('color-interpolation-filters', 'sRGB');
    f.innerHTML = '<feImage preserveAspectRatio="none" result="map"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="map" xChannelSelector="R" yChannelSelector="G"/>';
    svg.appendChild(f);
    return {
      update(w, h, radius) {
        for (const n of [f, f.firstChild]) {
          n.setAttribute('x', 0); n.setAttribute('y', 0);
          n.setAttribute('width', w); n.setAttribute('height', h);
        }
        f.firstChild.setAttribute('href', lensMap(w, h, radius, opts.bezel));
        f.lastChild.setAttribute('scale', opts.scale);
      },
      css: `blur(${opts.blur}px) url(#${id}) saturate(160%)`
    };
  }

  // Rebuild only once the size has settled.
  function onSettledResize(el, fn) {
    let t;
    new ResizeObserver(() => { clearTimeout(t); t = setTimeout(fn, 120); }).observe(el);
  }

  const bar = document.querySelector('.header > .container-fluid');
  if (bar) {
    const lens = makeLens({ bezel: 18, scale: 44, blur: 5 });
    const apply = () => {
      const cs = getComputedStyle(bar, '::before');
      const w = Math.round(parseFloat(cs.width)), h = Math.round(parseFloat(cs.height));
      if (!w || !h) return;
      lens.update(w, h, h / 2);
      bar.style.setProperty('--header-lens', lens.css);
    };
    onSettledResize(bar, apply); apply();
  }

  document.querySelectorAll('.hero .social-links a').forEach(el => {
    const lens = makeLens({ bezel: 16, scale: 34, blur: 1 });
    const apply = () => {
      const w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !h) return;
      lens.update(w, h, h / 2);
      el.style.backdropFilter = lens.css;
    };
    onSettledResize(el, apply); apply();
  });
})();
