/* Canvas map renderer: antique parchment map, political overlay, animated markers */
(function (root) {
  'use strict';
  const DG = root.DG = root.DG || {};
  const D = DG.DATA, geo = DG.geo, E = DG.ENGINE;

  const BS = 2; // static layer supersampling
  const W = D.VIEW.w, H = D.VIEW.h;
  const SERIF = "Georgia, 'Palatino Linotype', 'Book Antiqua', 'Times New Roman', serif";
  const SANS = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
  const LABELS = { dascylium: 'Hellespont', celaenae: 'Phrygia', alexandreia: 'Alexandreia', memnon: 'Memphis' };
  // label offsets (world px) chosen to keep crowded regions legible
  const LOFF = {
    pella: { dx: -10, dy: 24 }, thessaly: { dx: -8, dy: 22 }, epirus: { dx: -20, dy: 20 }, attica: { dx: 22, dy: 20 }, peloponnese: { dx: 0, dy: 24 },
    lysimachia: { dx: -46, dy: 9 }, byzantion: { dx: 46, dy: -8 }, odrysia: { dx: 0, dy: -24 },
    dascylium: { dx: -22, dy: 14 }, sardis: { dx: -22, dy: 20 }, caria: { dx: -20, dy: 22 }, lycia: { dx: -26, dy: 6 }, celaenae: { dx: 2, dy: 22 }, perge: { dx: -14, dy: -22 },
    nora: { dx: 0, dy: 24 }, pontus: { dx: 28, dy: -18 }, tarsus: { dx: 24, dy: 22 },
    antioch: { dx: 36, dy: -14 }, phoenicia: { dx: 40, dy: 6 }, damascus: { dx: 44, dy: -6 }, judea: { dx: -34, dy: 12 }, petra: { dx: 20, dy: 24 },
    alexandreia: { dx: -40, dy: 18 }, memphis: { dx: -22, dy: 24 }, thebes: { dx: 0, dy: 24 }, cyrene: { dx: -8, dy: 22 },
    osroene: { dx: 16, dy: -26 }, babylon: { dx: -8, dy: 26 }, susiana: { dx: 0, dy: 26 }, media: { dx: -8, dy: 26 }, armenia: { dx: 0, dy: -24 },
    persis: { dx: 8, dy: 26 }, hyrcania: { dx: 8, dy: -24 }, parthia: { dx: 8, dy: 24 }, carmania: { dx: 8, dy: 24 },
    gedrosia: { dx: 0, dy: 22 }, aria: { dx: 10, dy: 24 }, arachosia: { dx: 12, dy: 24 }, bactria: { dx: 6, dy: 26 }, sogdiana: { dx: 6, dy: -24 },
    cyprus: { dx: 0, dy: 28 }, crete: { dx: 0, dy: 26 }, rhodes: { dx: 4, dy: 24 },
  };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function hexToRgb(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(c1, c2, t) {
    const a = hexToRgb(c1), b = hexToRgb(c2);
    return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' + Math.round(lerp(a[1], b[1], t)) + ',' + Math.round(lerp(a[2], b[2], t)) + ')';
  }
  function makeRng(seed) { let s = seed | 0; return () => { s = (s * 1664525 + 1013904223) | 0; return ((s >>> 0) % 100000) / 100000; }; }
  function pathFromPolys(polys) {
    const p = new Path2D();
    polys.forEach(poly => { poly.forEach((v, i) => i ? p.lineTo(v.x, v.y) : p.moveTo(v.x, v.y)); p.closePath(); });
    return p;
  }
  function pathFromCell(cell) { const p = new Path2D(); cell.forEach((v, i) => i ? p.lineTo(v.x, v.y) : p.moveTo(v.x, v.y)); p.closePath(); return p; }
  function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function fmtTroops(n) {
    if (n >= 10000) return (n / 1000).toFixed(1) + 'k';
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(n);
  }
  function factionColor(id) { return id === 'free' ? D.NEUTRAL.color : D.FACTIONS[id].color; }
  function roundRect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function drawStar(c, x, y, outer, inner, points) {
    c.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = -Math.PI / 2 + i * Math.PI / points;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  }
  function smoothLine(c, pts) {
    if (pts.length < 2) return;
    c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
      c.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    const last = pts[pts.length - 1]; c.lineTo(last.x, last.y);
  }
  function pointAlong(pts, t) {
    let total = 0; const segs = [];
    for (let i = 0; i < pts.length - 1; i++) { const d = distance(pts[i], pts[i + 1]); segs.push(d); total += d; }
    let target = t * total;
    for (let i = 0; i < segs.length; i++) {
      if (target <= segs[i] || i === segs.length - 1) {
        const k = segs[i] ? target / segs[i] : 0;
        return { x: lerp(pts[i].x, pts[i + 1].x, k), y: lerp(pts[i].y, pts[i + 1].y, k) };
      }
      target -= segs[i];
    }
    return pts[pts.length - 1];
  }

  class MapView {
    constructor(canvas) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.game = null;
      this.cam = { zoom: 1, cx: W / 2, cy: H / 2 };
      this.cssW = 800; this.cssH = 600; this.dpr = 1; this.fit = 1;
      this.hover = null; this.hoverArmyId = null; this.selectedProv = null; this.selectedArmyId = null; this.validMoves = [];
      this.effects = []; this.pointers = new Map(); this.down = null; this.pinch = null; this.dragMoved = false;
      this.markerRects = {}; this.callbacks = {}; this.politicalDirty = true; this.base = null; this.political = null;
      this._needInitialFocus = false; this._lastTs = 0;
      this.cellPaths = geo.cells.map(pathFromCell);
      this.mainlandPath = geo.mainlandPath();
      this.islandPaths = { crete: geo.islandPath('crete'), rhodes: geo.islandPath('rhodes'), cyprus: geo.islandPath('cyprus') };
      this.bindEvents();
      this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement || canvas);
      this.resize();
      this.renderBase();
      this.political = document.createElement('canvas');
      this.political.width = W * BS; this.political.height = H * BS;
      const loop = (ts) => { this.draw(ts); this.raf = requestAnimationFrame(loop); };
      this.raf = requestAnimationFrame(loop);
    }
    on(cb) { this.callbacks = Object.assign(this.callbacks, cb); }

    resize() {
      const host = this.canvas.parentElement || this.canvas;
      const rect = host.getBoundingClientRect();
      const w = Math.max(200, Math.round(rect.width)), h = Math.max(200, Math.round(rect.height));
      const dpr = Math.min(2, root.devicePixelRatio || 1);
      if (w === this.cssW && h === this.cssH && dpr === this.dpr) return;
      const wasFit = Math.abs(this.cam.zoom - 1) < 0.001;
      this.cssW = w; this.cssH = h; this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
      this.fit = Math.min(w / W, h / H) * 0.992;
      if (wasFit) { this.cam.zoom = 1; this.cam.cx = W / 2; this.cam.cy = H / 2; }
      if (this._needInitialFocus && this.game) {
        this._needInitialFocus = false;
        if (w < 640) this.focusHome(2.0);
      }
      this.clampCam();
    }
    worldScale() { return this.fit * this.cam.zoom; }
    screenPos(wx, wy) { const s = this.worldScale(); return { x: (wx - this.cam.cx) * s + this.cssW / 2, y: (wy - this.cam.cy) * s + this.cssH / 2 }; }
    worldPos(sx, sy) { const s = this.worldScale(); return { x: this.cam.cx + (sx - this.cssW / 2) / s, y: this.cam.cy + (sy - this.cssH / 2) / s }; }
    clampCam() {
      const s = this.worldScale();
      const halfW = this.cssW / (2 * s), halfH = this.cssH / (2 * s);
      if (halfW >= W / 2) this.cam.cx = W / 2; else this.cam.cx = clamp(this.cam.cx, halfW - 40, W - halfW + 40);
      if (halfH >= H / 2) this.cam.cy = H / 2; else this.cam.cy = clamp(this.cam.cy, halfH - 40, H - halfH + 40);
    }
    setGame(game) {
      this.game = game; this.politicalDirty = true; this.selectedProv = null; this.selectedArmyId = null; this.validMoves = []; this.effects = [];
      const small = this.cssW < 640;
      if (small) this.focusHome(2.0); else this.resetView();
    }
    markDirty() { this.politicalDirty = true; }
    focusHome(zoom) {
      if (!this.game) return;
      const seat = E.seatProvince(this.game, this.game.player);
      if (seat) this.focusOn(seat.id, zoom);
    }
    focusOn(provId, zoom) {
      const p = D.PROVINCE_MAP[provId]; if (!p) return;
      this.cam.zoom = clamp(zoom || 1.6, 1, 3.2); this.cam.cx = p.x; this.cam.cy = p.y; this.clampCam();
    }
    resetView() { this.cam.zoom = 1; this.cam.cx = W / 2; this.cam.cy = H / 2; }
    zoomBy(factor, sx, sy) {
      const px = sx === undefined ? this.cssW / 2 : sx, py = sy === undefined ? this.cssH / 2 : sy;
      const before = this.worldPos(px, py);
      const nz = clamp(this.cam.zoom * factor, 1, 3.2);
      if (nz === 1) { this.resetView(); return; }
      const s0 = this.fit * this.cam.zoom;
      this.cam.zoom = nz;
      // keep the world point under the cursor fixed
      this.cam.cx = before.x - (px - this.cssW / 2) / (this.fit * nz);
      this.cam.cy = before.y - (py - this.cssH / 2) / (this.fit * nz);
      this.clampCam();
    }
    setSelection(provId, armyId, validMoves) {
      this.selectedProv = provId || null; this.selectedArmyId = armyId || null; this.validMoves = validMoves || [];
    }
    addBattleEffect(provId) {
      const p = D.PROVINCE_MAP[provId]; if (!p) return;
      this.effects.push({ x: p.x, y: p.y, t0: performance.now(), kind: 'battle' });
    }
    // ---------- Static map ----------
    renderBase() {
      const cv = document.createElement('canvas'); cv.width = W * BS; cv.height = H * BS;
      const c = cv.getContext('2d'); c.scale(BS, BS);
      // sea
      let sea = c.createLinearGradient(0, 0, W, H);
      sea.addColorStop(0, '#143a45'); sea.addColorStop(0.45, '#1b4c56'); sea.addColorStop(1, '#10323c');
      c.fillStyle = sea; c.fillRect(0, 0, W, H);
      const rad = c.createRadialGradient(W * 0.45, H * 0.44, 60, W * 0.45, H * 0.44, 820);
      rad.addColorStop(0, 'rgba(94,158,156,.20)'); rad.addColorStop(0.55, 'rgba(40,100,110,.06)'); rad.addColorStop(1, 'rgba(5,25,35,.30)');
      c.fillStyle = rad; c.fillRect(0, 0, W, H);
      // faint wave marks
      const rng = makeRng(7719);
      c.lineWidth = 1.1; c.strokeStyle = 'rgba(190,225,220,.075)';
      for (let i = 0; i < 260; i++) {
        const x = rng() * W, y = rng() * H, w = 8 + rng() * 16;
        c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w / 2, y - 4, x, y); c.quadraticCurveTo(x + w / 2, y + 4, x + w, y); c.stroke();
      }
      // graticule
      c.strokeStyle = 'rgba(215,195,150,.05)'; c.lineWidth = 1;
      for (let gx = 70; gx < W; gx += 140) { c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, H); c.stroke(); }
      for (let gy = 80; gy < H; gy += 120) { c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke(); }
      // shallow water halo
      const allLand = geo.allLandPath(), decor = geo.decorPath();
      c.save(); c.lineJoin = 'round';
      c.strokeStyle = 'rgba(130,195,185,.12)'; c.lineWidth = 36; c.stroke(allLand);
      c.strokeStyle = 'rgba(130,195,185,.08)'; c.lineWidth = 22; c.stroke(decor);
      c.restore();
      // decorative land
      const dg = c.createLinearGradient(0, 200, W, H); dg.addColorStop(0, '#c3b28d'); dg.addColorStop(1, '#b5a37e');
      c.fillStyle = dg; c.fill(decor);
      c.strokeStyle = 'rgba(46,42,33,.55)'; c.lineWidth = 1.6; c.lineJoin = 'round'; c.stroke(decor);
      // decorative stipple/hatching on decor land
      c.save(); c.clip(decor);
      c.strokeStyle = 'rgba(95,78,50,.10)'; c.lineWidth = 1;
      for (let i = 0; i < 150; i++) { const x = rng() * W, y = 250 + rng() * (H - 250); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 9, y - 6); c.stroke(); }
      c.restore();
      // province land base
      c.fillStyle = '#ddcba2'; c.fill(allLand);
      const lg = c.createLinearGradient(0, 0, W, H); lg.addColorStop(0, 'rgba(255,244,214,.25)'); lg.addColorStop(0.5, 'rgba(255,244,214,0)'); lg.addColorStop(1, 'rgba(92,64,32,.12)');
      c.fillStyle = lg; c.fill(allLand);
      c.save(); c.clip(allLand);
      // paper speckle
      for (let i = 0; i < 520; i++) {
        const x = rng() * W, y = rng() * H, r = 1 + rng() * 5;
        c.fillStyle = rng() < 0.5 ? 'rgba(255,248,224,.06)' : 'rgba(85,64,35,.045)';
        c.beginPath(); c.ellipse(x, y, r * 2.2, r, rng() * 3, 0, Math.PI * 2); c.fill();
      }
      c.restore();
      // rivers
      c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
      D.FLAVOR.rivers.forEach((river, ri) => {
        const pts = river.map(([lon, lat]) => D.P(lon, lat));
        c.beginPath(); smoothLine(c, pts);
        c.strokeStyle = 'rgba(42,92,102,.78)'; c.lineWidth = ri === 0 || ri === 1 ? 3.0 : 2.2; c.stroke();
        c.beginPath(); smoothLine(c, pts); c.strokeStyle = 'rgba(185,224,218,.28)'; c.lineWidth = 0.9; c.stroke();
      });
      c.restore();
      // mountains
      D.FLAVOR.mountains.forEach((range, ri) => {
        const pts = range.map(([lon, lat]) => D.P(lon, lat));
        // soft ridge shadow
        c.beginPath(); smoothLine(c, pts); c.strokeStyle = 'rgba(88,68,43,.18)'; c.lineWidth = 16; c.lineCap = 'round'; c.stroke();
        const n = Math.max(4, Math.round(pts.length * 3.2));
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n; const p = pointAlong(pts, t);
          const side = k % 2 === 0 ? -1 : 1;
          const jitter = Math.sin(k * 12.9898 + ri * 7.13) * 7;
          const px = p.x + side * (4 + Math.abs(jitter) * 0.35), py = p.y + jitter - 6;
          const size = 9 + Math.abs(Math.sin(k * 3.7 + ri)) * 5;
          c.beginPath(); c.moveTo(px - size, py + size * 0.75); c.lineTo(px, py - size * 0.7); c.lineTo(px + size, py + size * 0.75);
          c.fillStyle = 'rgba(176,150,110,.60)'; c.fill();
          c.strokeStyle = 'rgba(89,68,41,.55)'; c.lineWidth = 1.3; c.stroke();
          // snow/light facet
          c.beginPath(); c.moveTo(px, py - size * 0.7); c.lineTo(px + size * 0.35, py + size * 0.05); c.lineTo(px + size * 0.05, py + size * 0.35); c.closePath();
          c.fillStyle = 'rgba(246,232,205,.38)'; c.fill();
        }
      });
      // coastline: crisp ink line + fine inner highlight
      c.strokeStyle = 'rgba(29,38,34,.92)'; c.lineWidth = 2.6; c.lineJoin = 'round'; c.stroke(allLand);
      c.strokeStyle = 'rgba(255,244,214,.28)'; c.lineWidth = 1.0; c.stroke(allLand);
      // sea labels
      c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
      D.FLAVOR.seaLabels.forEach(l => {
        const p = D.P(l.lon, l.lat);
        c.save(); c.translate(p.x, p.y); c.rotate((l.rotate || 0) * Math.PI / 180);
        c.font = 'italic ' + l.size + 'px ' + SERIF; c.fillStyle = 'rgba(206,226,220,.34)';
        try { c.letterSpacing = '3px'; } catch (e) { }
        c.fillText(l.text, 0, 0); c.restore();
      });
      // land labels on decorative land
      D.FLAVOR.landLabels.forEach(l => {
        const p = D.P(l.lon, l.lat);
        c.save(); c.translate(p.x, p.y);
        c.font = '600 ' + l.size + 'px ' + SERIF; c.fillStyle = 'rgba(75,60,40,.34)';
        try { c.letterSpacing = '5px'; } catch (e) { }
        c.fillText(l.text, 0, 0); c.restore();
      });
      c.restore();
      this.drawCompass(c, 1318, 1128, 58);
      this.base = cv;
    }
    drawCompass(c, x, y, r) {
      c.save(); c.translate(x, y);
      const colA = 'rgba(224,196,138,.55)', colB = 'rgba(20,48,54,.75)', line = 'rgba(230,205,155,.55)';
      c.strokeStyle = line; c.lineWidth = 1.5;
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(0, 0, r * 0.78, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(0, 0, r * 0.24, 0, Math.PI * 2); c.stroke();
      for (let i = 0; i < 16; i++) {
        const ang = i * Math.PI / 8 - Math.PI / 2;
        const major = i % 4 === 0, mid = i % 2 === 0;
        const len = major ? r * 1.18 : (mid ? r * 0.86 : r * 0.56), wid = major ? r * 0.17 : (mid ? r * 0.11 : r * 0.07);
        for (const s of [-1, 1]) {
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
          c.lineTo(Math.cos(ang + s * Math.PI / 2) * wid, Math.sin(ang + s * Math.PI / 2) * wid);
          c.closePath();
          c.fillStyle = s === -1 ? colA : colB; c.fill();
          c.strokeStyle = line; c.lineWidth = 0.8; c.stroke();
        }
      }
      c.fillStyle = 'rgba(235,215,170,.75)'; c.font = '600 17px ' + SERIF; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('N', 0, -r * 1.42);
      c.restore();
    }
    // ---------- Political overlay (only re-rendered when ownership changes) ----------
    renderPolitical() {
      const c = this.political.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.political.width, this.political.height);
      c.scale(BS, BS);
      if (!this.game) return;
      const st = this.game;
      const paper = '#ddcba2';
      const tintFor = (owner) => {
        if (owner === 'free') return mix(paper, '#8a7e6e', 0.50);
        return mix(paper, D.FACTIONS[owner].color, 0.72);
      };
      // mainland fills
      c.save(); c.clip(this.mainlandPath);
      D.PROVINCES.forEach(p => {
        if (geo.ISLANDS[p.id] !== undefined) return;
        const owner = st.provinces[p.id].owner;
        c.fillStyle = tintFor(owner); c.globalAlpha = 0.90;
        c.fill(this.cellPaths[p.index]);
      });
      c.restore();
      // islands
      ['crete', 'rhodes', 'cyprus'].forEach(id => {
        const owner = st.provinces[id].owner;
        c.fillStyle = tintFor(owner); c.globalAlpha = 0.92; c.fill(this.islandPaths[id]); c.globalAlpha = 1;
        c.strokeStyle = 'rgba(35,28,20,.72)'; c.lineWidth = 2.0; c.lineJoin = 'round'; c.stroke(this.islandPaths[id]);
      });
      // borders
      c.save(); c.clip(this.mainlandPath); c.lineCap = 'round';
      geo.landEdges.forEach(e => {
        const oa = st.provinces[e.a].owner, ob = st.provinces[e.b].owner;
        if (oa === ob) { c.strokeStyle = 'rgba(58,40,24,.24)'; c.lineWidth = 1.25; }
        else { c.strokeStyle = 'rgba(42,29,17,.68)'; c.lineWidth = 2.3; }
        c.beginPath(); c.moveTo(e.p1.x, e.p1.y); c.lineTo(e.p2.x, e.p2.y); c.stroke();
      });
      c.restore();
    }
    // ---------- Per-frame drawing ----------
    draw(ts) {
      const c = this.ctx, dpr = this.dpr, cssW = this.cssW, cssH = this.cssH;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, cssW, cssH);
      c.fillStyle = '#143a45'; c.fillRect(0, 0, cssW, cssH);
      const s = this.worldScale(), ox = cssW / 2 - this.cam.cx * s, oy = cssH / 2 - this.cam.cy * s;
      c.save(); c.translate(ox, oy); c.scale(s, s);
      // images drawn nearest-neighbour? default smoothing good
      c.drawImage(this.base, 0, 0, W, H);
      if (!this.game) { c.restore(); return; }
      if (this.politicalDirty) { this.renderPolitical(); this.politicalDirty = false; }
      c.drawImage(this.political, 0, 0, W, H);
      const pulse = 0.5 + 0.5 * Math.sin(ts / 340);
      const st = this.game;
      // selection / move overlays
      c.save(); c.clip(this.mainlandPath);
      // hovered province
      if (this.hover && this.hover !== this.selectedProv) this.fillProv(this.hover, 'rgba(255,250,235,.12)', 'rgba(255,248,225,.55)', 1.8, []);
      // move targets
      this.validMoves.forEach(m => {
        if (m.kind === 'attack') {
          const tone = m.est ? m.est.tone : 'even';
          const col = tone === 'great' || tone === 'good' ? 'rgba(66,138,86,' : (tone === 'even' ? 'rgba(206,156,58,' : 'rgba(188,66,50,');
          this.fillProv(m.id, col + (0.24 + pulse * 0.10) + ')', col + '0.95)', 2.6, [7, 5]);
        } else {
          this.fillProv(m.id, 'rgba(247,225,173,' + (0.16 + pulse * 0.06) + ')', 'rgba(250,231,184,.88)', 2.2, [6, 5]);
        }
      });
      // selected province
      if (this.selectedProv) {
        this.fillProv(this.selectedProv, 'rgba(255,247,220,' + (0.12 + pulse * 0.08) + ')', '#ffe7ab', 3.2, []);
        this.fillProv(this.selectedProv, 'rgba(40,24,8,.55)', 'rgba(40,24,8,.55)', 5.0, []); // dark outline underneath handled by re-stroke order? (kept subtle)
        this.fillProv(this.selectedProv, 'rgba(0,0,0,0)', '#ffe7ab', 3.2, []);
      }
      c.restore();
      // islands hover / selected / move
      ['crete', 'rhodes', 'cyprus'].forEach(id => {
        const m = this.validMoves.find(v => v.id === id);
        if (m) {
          const attack = m.kind === 'attack';
          c.save(); c.fillStyle = attack ? 'rgba(190,70,50,' + (0.28 + pulse * 0.1) + ')' : 'rgba(247,225,173,' + (0.2 + pulse * 0.06) + ')';
          c.fill(this.islandPaths[id]); c.strokeStyle = attack ? 'rgba(250,205,170,.95)' : 'rgba(250,231,184,.9)'; c.lineWidth = 2.4; c.setLineDash([6, 5]); c.stroke(this.islandPaths[id]); c.restore();
        }
        if (this.hover === id) { c.save(); c.fillStyle = 'rgba(255,250,235,.16)'; c.fill(this.islandPaths[id]); c.restore(); }
        if (this.selectedProv === id) {
          c.save(); c.fillStyle = 'rgba(255,247,220,.14)'; c.fill(this.islandPaths[id]);
          c.strokeStyle = 'rgba(40,24,8,.6)'; c.lineWidth = 5; c.stroke(this.islandPaths[id]);
          c.strokeStyle = '#ffe7ab'; c.lineWidth = 3; c.stroke(this.islandPaths[id]); c.restore();
        }
      });
      // march arrow to hovered target
      if (this.selectedArmyId && this.hover) {
        const mv = this.validMoves.find(v => v.id === this.hover);
        const army = st.armies.find(a => a.id === this.selectedArmyId);
        if (mv && army) this.drawMarchArrow(c, D.PROVINCE_MAP[army.prov], D.PROVINCE_MAP[this.hover], mv, pulse);
      }
      // labels + city dots
      this.drawLabels(c, st);
      // army markers
      this.drawArmies(c, st, ts, pulse);
      // effects
      this.drawEffects(c, ts);
      c.restore();
      // tooltip in screen space
      this.drawTooltip(c, st);
    }
    fillProv(provId, fill, stroke, lw, dash) {
      const pd = D.PROVINCE_MAP[provId]; if (!pd) return;
      const c = this.ctx;
      if (geo.ISLANDS[provId] !== undefined) {
        c.save(); c.fillStyle = fill; c.fill(this.islandPaths[provId]); c.strokeStyle = stroke; c.lineWidth = lw; c.setLineDash(dash || []); c.stroke(this.islandPaths[provId]); c.restore();
        return;
      }
      c.save(); c.clip(this.mainlandPath);
      const path = this.cellPaths[pd.index];
      c.fillStyle = fill; c.fill(path);
      c.strokeStyle = stroke; c.lineWidth = lw; c.setLineDash(dash || []); c.stroke(path);
      c.restore();
    }
    drawMarchArrow(c, from, to, mv, pulse) {
      if (!from || !to) return;
      const isAttack = mv.kind === 'attack';
      const x1 = from.x + 6, y1 = from.y - 6, x2 = to.x, y2 = to.y;
      const mx = (x1 + x2) / 2 + (y2 - y1) * 0.14, my = (y1 + y2) / 2 - (x2 - x1) * 0.14;
      c.save(); c.lineCap = 'round';
      for (const pass of [0, 1]) {
        c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(mx, my, x2, y2);
        c.strokeStyle = pass === 0 ? 'rgba(20,12,5,.55)' : (isAttack ? '#ffd2ac' : '#fff1cb');
        c.lineWidth = pass === 0 ? 6 : 2.8; c.setLineDash(isAttack ? [2, 0] : [8, 6]); c.stroke();
      }
      // arrowhead
      const ang = Math.atan2(y2 - my, x2 - mx);
      c.setLineDash([]); c.translate(x2, y2); c.rotate(ang);
      c.beginPath(); c.moveTo(10, 0); c.lineTo(-8, -8); c.lineTo(-3, 0); c.lineTo(-8, 8); c.closePath();
      c.fillStyle = isAttack ? '#ffd2ac' : '#fff1cb'; c.strokeStyle = 'rgba(20,12,5,.65)'; c.lineWidth = 2; c.fill(); c.stroke();
      c.restore();
    }
    drawLabels(c, st) {
      c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      D.PROVINCES.forEach(p => {
        const off = LOFF[p.id] || { dx: 0, dy: 24 };
        const lx = p.x + off.dx, ly = p.y + off.dy;
        const text = (LABELS[p.id] || p.name).toUpperCase();
        let size = p.imperial ? 21 : (text.length > 13 ? 17.5 : (text.length > 9 ? 19 : 20.5));
        if (p.capital && !p.imperial) size += 0.8;
        c.font = '600 ' + size.toFixed(1) + 'px ' + SERIF;
        try { c.letterSpacing = '1.2px'; } catch (e) { }
        c.strokeStyle = 'rgba(246,235,208,.78)'; c.lineWidth = 4.6; c.strokeText(text, lx, ly);
        c.fillStyle = this.selectedProv === p.id ? '#1a0f05' : '#312317'; c.fillText(text, lx, ly);
      });
      // city dots (draw after labels so no halo covers them)
      D.PROVINCES.forEach(p => {
        const isCap = p.capital || p.imperial;
        c.beginPath(); c.arc(p.x, p.y, isCap ? 6.2 : 4.6, 0, Math.PI * 2);
        c.fillStyle = '#2b1e12'; c.fill();
        c.lineWidth = 1.6; c.strokeStyle = isCap ? '#f6dfa4' : '#f0e2c2'; c.stroke();
        c.beginPath(); c.arc(p.x, p.y, isCap ? 2.4 : 1.7, 0, Math.PI * 2); c.fillStyle = isCap ? '#f6dfa4' : '#ead8b6'; c.fill();
        if (p.imperial) {
          // tiny laurel tick above imperial capitals
          c.save(); c.translate(p.x, p.y); c.rotate(Math.PI / 4);
          c.fillStyle = '#ffe6a6'; c.strokeStyle = 'rgba(40,26,10,.8)'; c.lineWidth = 1.2;
          c.fillRect(-7.5, -7.5, 5.2, 5.2); c.strokeRect(-7.5, -7.5, 5.2, 5.2);
          c.restore();
        }
      });
      c.restore();
    }
    armyMarkerRect(army, idx) {
      const p = D.PROVINCE_MAP[army.prov];
      return { x: p.x + 12, y: p.y - 52 - idx * 34, w: 88, h: 30 };
    }
    drawArmies(c, st, ts, pulse) {
      this.markerRects = {};
      const stacks = {};
      // draw non-selected first, selected last
      const sorted = st.armies.slice().sort((a, b) => (a.id === this.selectedArmyId ? 1 : 0) - (b.id === this.selectedArmyId ? 1 : 0));
      sorted.forEach(army => {
        const p = D.PROVINCE_MAP[army.prov]; if (!p) return;
        const idx = stacks[army.prov] || 0; stacks[army.prov] = idx + 1;
        const r = this.armyMarkerRect(army, idx);
        this.markerRects[army.id] = r;
        const fac = army.faction === 'free' ? D.NEUTRAL : D.FACTIONS[army.faction];
        const sel = this.selectedArmyId === army.id, hov = this.hoverArmyId === army.id;
        c.save();
        // shadow
        c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
        roundRect(c, r.x, r.y, r.w, r.h, 6);
        const gr = c.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
        gr.addColorStop(0, fac.dark); gr.addColorStop(1, fac.color);
        c.fillStyle = gr; c.fill();
        c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
        // banner notch tail (left)
        c.beginPath(); c.moveTo(r.x, r.y + 5); c.lineTo(r.x - 11, r.y + 15); c.lineTo(r.x, r.y + 25); c.closePath();
        c.fillStyle = fac.color; c.fill(); c.strokeStyle = 'rgba(25,15,5,.55)'; c.lineWidth = 1.2; c.stroke();
        // border
        roundRect(c, r.x, r.y, r.w, r.h, 6);
        if (sel) { c.shadowColor = 'rgba(255,225,150,.9)'; c.shadowBlur = 14 + pulse * 8; c.strokeStyle = '#fff3cd'; c.lineWidth = 2.8; }
        else if (hov) { c.strokeStyle = '#fff1cf'; c.lineWidth = 2.2; }
        else { c.strokeStyle = 'rgba(245,225,182,.86)'; c.lineWidth = 1.5; }
        c.stroke(); c.shadowColor = 'transparent'; c.shadowBlur = 0;
        // gloss
        roundRect(c, r.x + 1.5, r.y + 1.5, r.w - 3, r.h * 0.45, 5); c.fillStyle = 'rgba(255,255,255,.10)'; c.fill();
        // monogram disc
        c.beginPath(); c.arc(r.x + 16, r.y + 15, 10.2, 0, Math.PI * 2); c.fillStyle = fac.light; c.fill();
        c.strokeStyle = 'rgba(30,18,8,.55)'; c.lineWidth = 1.2; c.stroke();
        c.fillStyle = fac.dark; c.font = '700 11px ' + SERIF; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText((fac.monogram || 'ΕΛ').slice(0, 2), r.x + 16, r.y + 15.6);
        // troop text
        c.fillStyle = '#fff6e2'; c.font = '700 19px ' + SANS; c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText(fmtTroops(army.troops), r.x + 31, r.y + 15.5);
        // morale bar along bottom
        const barW = 48; const mfrac = clamp(army.morale / 100, 0, 1);
        c.fillStyle = 'rgba(15,10,5,.45)'; roundRect(c, r.x + 31, r.y + 24.2, barW, 3.2, 1.6); c.fill();
        c.fillStyle = mfrac > 0.65 ? '#9bdc9a' : (mfrac > 0.4 ? '#f0cc7a' : '#ee8a75');
        roundRect(c, r.x + 31, r.y + 24.2, Math.max(2, barW * mfrac), 3.2, 1.6); c.fill();
        // movement pips
        for (let k = 0; k < 2; k++) {
          c.beginPath(); c.arc(r.x + r.w - 9 - k * 7, r.y + 8, 2.3, 0, Math.PI * 2);
          c.fillStyle = k < army.moves ? '#ffe6a6' : 'rgba(20,12,5,.45)'; c.fill();
        }
        c.restore();
      });
    }
    drawEffects(c, ts) {
      const now = performance.now();
      this.effects = this.effects.filter(e => now - e.t0 < 1500);
      this.effects.forEach(e => {
        const t = (now - e.t0) / 1500, alpha = 1 - t;
        const rad = 16 + t * 70;
        c.save(); c.globalAlpha = alpha;
        c.strokeStyle = '#ffdca6'; c.lineWidth = 3.2; c.beginPath(); c.arc(e.x, e.y, rad, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = 'rgba(255,110,80,.9)'; c.lineWidth = 2.2; c.beginPath(); c.arc(e.x, e.y, rad * 0.62, 0, Math.PI * 2); c.stroke();
        // crossed swords
        c.translate(e.x, e.y); c.strokeStyle = '#fff1cf'; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-11, 9); c.lineTo(11, -11); c.moveTo(11, 9); c.lineTo(-11, -11); c.stroke();
        c.restore();
      });
    }
    drawTooltip(c, st) {
      let html = null;
      if (this.hoverArmyId) {
        const a = st.armies.find(x => x.id === this.hoverArmyId);
        if (a) {
          const g = E.generalOf(st, a), f = a.faction === 'free' ? D.NEUTRAL : D.FACTIONS[a.faction];
          html = { title: f.name + ' · ' + E.fmtNum(a.troops) + ' men', lines: [(g.name + (g.epithet ? ' ' + g.epithet : '')) + ' · Martial ' + g.martial, 'Morale ' + Math.round(a.morale) + ' · ' + a.moves + ' move' + (a.moves === 1 ? '' : 's') + ' left · ' + E.fmtNum(a.horse) + ' horse'] };
        }
      } else if (this.hover) {
        const pd = D.PROVINCE_MAP[this.hover], ps = st.provinces[this.hover];
        const f = ps.owner === 'free' ? D.NEUTRAL : D.FACTIONS[ps.owner];
        html = { title: pd.name, lines: [f.realm + ' · ' + D.TERRAIN[pd.terrain].name + ' · Walls ' + ps.walls] };
      }
      if (!html || this.down) return;
      c.save(); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.font = '600 12.5px ' + SANS; const wt = c.measureText(html.title).width;
      c.font = '400 11.5px ' + SANS; const wl = Math.max(...html.lines.map(l => c.measureText(l).width));
      const w = Math.max(wt, wl) + 22, h = 28 + html.lines.length * 16 + 6;
      let x = clamp((this.mouse ? this.mouse.x : 0) + 16, 8, this.cssW - w - 8), y = clamp((this.mouse ? this.mouse.y : 0) + 18, 8, this.cssH - h - 8);
      roundRect(c, x, y, w, h, 7); c.fillStyle = 'rgba(11,19,23,.94)'; c.fill(); c.strokeStyle = 'rgba(212,175,104,.55)'; c.lineWidth = 1; c.stroke();
      c.textAlign = 'left'; c.textBaseline = 'top'; c.fillStyle = '#f2e5c9'; c.font = '600 12.5px ' + SANS; c.fillText(html.title, x + 11, y + 8);
      c.fillStyle = '#a9b6b3'; c.font = '400 11.5px ' + SANS; html.lines.forEach((l, i) => c.fillText(l, x + 11, y + 26 + i * 16));
      c.restore();
    }
    // ---------- Interaction ----------
    bindEvents() {
      const cv = this.canvas;
      cv.addEventListener('contextmenu', e => e.preventDefault());
      cv.addEventListener('pointerdown', e => {
        cv.setPointerCapture(e.pointerId);
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.pointers.size === 1) {
          this.down = { x: e.clientX, y: e.clientY, cx: this.cam.cx, cy: this.cam.cy, moved: false, zoom: this.cam.zoom };
        } else if (this.pointers.size === 2) {
          const pts = Array.from(this.pointers.values());
          this.pinch = { dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), zoom: this.cam.zoom, cx: this.cam.cx, cy: this.cam.cy };
          this.down = null;
        }
      });
      cv.addEventListener('pointermove', e => {
        if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const rect = cv.getBoundingClientRect();
        this.mouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        if (this.pointers.size === 2 && this.pinch) {
          const pts = Array.from(this.pointers.values());
          const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          const mid = { x: (pts[0].x + pts[1].x) / 2 - rect.left, y: (pts[0].y + pts[1].y) / 2 - rect.top };
          const nz = clamp(this.pinch.zoom * d / Math.max(10, this.pinch.dist), 1, 3.2);
          if (nz === 1) { this.resetView(); return; }
          this.cam.zoom = nz;
          const w = this.worldPos(mid.x, mid.y);
          this.cam.cx = this.pinch.cx; this.cam.cy = this.pinch.cy; this.cam.zoom = nz;
          this.clampCam();
          return;
        }
        if (this.down) {
          const dx = e.clientX - this.down.x, dy = e.clientY - this.down.y;
          if (!this.down.moved && Math.hypot(dx, dy) > 5) this.down.moved = true;
          if (this.down.moved && this.down.zoom > 1.001) {
            const s = this.worldScale(); this.cam.cx = clamp(this.cam.cx, 0, W); this.cam.cy = clamp(this.cam.cy, 0, H);
            this.cam.cx = this.down.cx - dx / s; this.cam.cy = this.down.cy - dy / s; this.clampCam();
            cv.style.cursor = 'grabbing';
          }
          return;
        }
        this.updateHover();
      });
      const finish = (e) => {
        if (!this.pointers.has(e.pointerId)) return;
        this.pointers.delete(e.pointerId);
        if (this.pointers.size < 2) this.pinch = null;
        if (this.down && this.pointers.size === 0) {
          const wasClick = !this.down.moved; this.down = null; cv.style.cursor = 'grab';
          if (wasClick) this.handleClick(e);
          this.updateHover();
        }
      };
      cv.addEventListener('pointerup', finish); cv.addEventListener('pointercancel', finish);
      cv.addEventListener('pointerleave', () => { if (!this.down) { this.hover = null; this.hoverArmyId = null; } });
      cv.addEventListener('wheel', e => {
        e.preventDefault();
        const rect = cv.getBoundingClientRect();
        this.zoomBy(e.deltaY < 0 ? 1.12 : 0.893, e.clientX - rect.left, e.clientY - rect.top);
      }, { passive: false });
      cv.addEventListener('dblclick', e => {
        const rect = cv.getBoundingClientRect(); this.zoomBy(1.6, e.clientX - rect.left, e.clientY - rect.top);
      });
    }
    updateHover() {
      const rect = this.canvas.getBoundingClientRect();
      const mx = this.mouse ? this.mouse.x : -1, my = this.mouse ? this.mouse.y : -1;
      // markers first
      let hitArmy = null;
      for (const [id, r] of Object.entries(this.markerRects)) {
        const p1 = this.screenPos(r.x - 12, r.y), p2 = this.screenPos(r.x + r.w, r.y + r.h);
        if (mx >= p1.x && mx <= p2.x && my >= p1.y && my <= p2.y) { hitArmy = id; }
      }
      this.hoverArmyId = hitArmy;
      let provId = null;
      if (hitArmy) { const a = this.game && this.game.armies.find(x => x.id === hitArmy); if (a) provId = a.prov; }
      if (!provId) {
        const w = this.worldPos(mx, my); const p = geo.provinceAt(w.x, w.y); provId = p ? p.id : null;
      }
      this.hover = provId;
      this.canvas.style.cursor = hitArmy ? 'pointer' : (this.cam.zoom > 1.001 ? 'grab' : 'default');
    }
    handleClick(e) {
      if (!this.game) { if (this.callbacks.onEmpty) this.callbacks.onEmpty(); return; }
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      let hitArmy = null;
      for (const [id, r] of Object.entries(this.markerRects)) {
        const p1 = this.screenPos(r.x - 12, r.y), p2 = this.screenPos(r.x + r.w, r.y + r.h);
        if (mx >= p1.x && mx <= p2.x && my >= p1.y && my <= p2.y) hitArmy = id;
      }
      if (hitArmy) { if (this.callbacks.onClick) this.callbacks.onClick({ armyId: hitArmy, provinceId: (this.game.armies.find(a => a.id === hitArmy) || {}).prov }); return; }
      const w = this.worldPos(mx, my); const p = geo.provinceAt(w.x, w.y);
      if (p) { if (this.callbacks.onClick) this.callbacks.onClick({ provinceId: p.id }); }
      else if (this.callbacks.onEmpty) this.callbacks.onEmpty();
    }
  }

  DG.MapView = MapView;
})(typeof window !== 'undefined' ? window : globalThis);
