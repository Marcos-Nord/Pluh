/* Geometry helpers: Voronoi provinces, hit testing, borders, adjacency */
(function (root) {
  'use strict';
  const DG = root.DG = root.DG || {};
  const D = DG.DATA;

  function clipHalfPlane(poly, nx, ny, c) {
    // keep points with nx*x + ny*y <= c
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const da = nx * a.x + ny * a.y - c;
      const db = nx * b.x + ny * b.y - c;
      const ina = da <= 1e-9, inb = db <= 1e-9;
      if (ina) out.push(a);
      if (ina !== inb) {
        const t = da / (da - db);
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    return out;
  }

  function pointInPoly(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }

  function distToPoly(x, y, poly) {
    let best = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const dx = b.x - a.x, dy = b.y - a.y;
      const l2 = dx * dx + dy * dy || 1;
      let t = ((x - a.x) * dx + (y - a.y) * dy) / l2;
      t = Math.max(0, Math.min(1, t));
      const px = a.x + dx * t, py = a.y + dy * t;
      const d = Math.hypot(x - px, y - py);
      if (d < best) best = d;
    }
    return best;
  }

  function build() {
    const sites = D.PROVINCES.map(p => {
      const w = D.P(p.lon, p.lat);
      p.x = w.x; p.y = w.y;
      return w;
    });
    const M = 400;
    const rect = [{ x: -M, y: -M }, { x: D.VIEW.w + M, y: -M }, { x: D.VIEW.w + M, y: D.VIEW.h + M }, { x: -M, y: D.VIEW.h + M }];
    const cells = sites.map((s, i) => {
      let poly = rect.slice();
      for (let j = 0; j < sites.length; j++) {
        if (i === j) continue;
        const o = sites[j];
        const nx = o.x - s.x, ny = o.y - s.y;
        const c = (o.x * o.x + o.y * o.y - s.x * s.x - s.y * s.y) / 2;
        poly = clipHalfPlane(poly, nx, ny, c);
        if (poly.length < 3) break;
      }
      return poly;
    });

    // True Voronoi neighbours: cells sharing a boundary segment of meaningful length.
    const adj = {};
    D.PROVINCES.forEach(p => { adj[p.id] = new Set(); });
    const sharedEdges = [];
    for (let i = 0; i < sites.length; i++) {
      for (let j = i + 1; j < sites.length; j++) {
        const si = sites[i], sj = sites[j];
        // vertices of cell i lying on the bisector of i and j
        const vs = [];
        for (const v of cells[i]) {
          const da = Math.hypot(v.x - si.x, v.y - si.y);
          const db = Math.hypot(v.x - sj.x, v.y - sj.y);
          if (Math.abs(da - db) < 0.02) vs.push(v);
        }
        if (vs.length >= 2) {
          let a = vs[0], b = vs[1], span = 0;
          for (let m = 0; m < vs.length; m++) for (let n = m + 1; n < vs.length; n++) {
            const d = Math.hypot(vs[m].x - vs[n].x, vs[m].y - vs[n].y);
            if (d > span) { span = d; a = vs[m]; b = vs[n]; }
          }
          if (span > 8) {
            adj[D.PROVINCES[i].id].add(D.PROVINCES[j].id);
            adj[D.PROVINCES[j].id].add(D.PROVINCES[i].id);
            sharedEdges.push({ a: D.PROVINCES[i].id, b: D.PROVINCES[j].id, p1: a, p2: b, len: span });
          }
        }
      }
    }
    return { sites, cells, adj, sharedEdges };
  }

  const built = build();

  // Islands are drawn as their own little provinces, never as Voronoi cells leaking onto the mainland.
  const ISLANDS = { crete: 4, rhodes: 5, cyprus: 6 };
  const islandPolys = {};
  Object.keys(ISLANDS).forEach(id => { islandPolys[id] = D.PROVINCE_LAND[ISLANDS[id]]; });
  const mainlandPolys = D.PROVINCE_LAND.filter((_, i) => !Object.values(ISLANDS).includes(i));

  function inMainland(x, y) { return mainlandPolys.some(poly => pointInPoly(x, y, poly)); }
  function onIsland(id, x, y) { return pointInPoly(x, y, islandPolys[id]); }
  function islandAt(x, y) {
    for (const id of Object.keys(islandPolys)) if (onIsland(id, x, y)) return D.PROVINCE_MAP[id];
    return null;
  }

  // Land adjacency: Voronoi neighbours whose shared border runs over mainland for a meaningful stretch.
  const adj = {};
  D.PROVINCES.forEach(p => { adj[p.id] = new Set(); });
  const landEdges = [];
  for (const e of built.sharedEdges) {
    if (ISLANDS[e.a] !== undefined || ISLANDS[e.b] !== undefined) continue;
    let inside = 0; const N = 40;
    for (let k = 1; k < N; k++) {
      const t = k / N;
      if (inMainland(e.p1.x + (e.p2.x - e.p1.x) * t, e.p1.y + (e.p2.y - e.p1.y) * t)) inside++;
    }
    if (inside / N >= 0.08) {
      adj[e.a].add(e.b); adj[e.b].add(e.a);
      landEdges.push(e);
    }
  }
  // Sea lanes (short coastal crossings). Every sea link is listed explicitly.
  const SEA_LANES = [
    ['crete', 'attica'], ['crete', 'peloponnese'], ['crete', 'rhodes'], ['crete', 'alexandreia'],
    ['rhodes', 'caria'], ['rhodes', 'lycia'],
    ['cyprus', 'tarsus'], ['cyprus', 'antioch'], ['cyprus', 'phoenicia'],
    ['lycia', 'antioch'],
  ];
  const seaEdges = [];
  SEA_LANES.forEach(([a, b]) => {
    if (!adj[a] || !adj[b]) return;
    if (!adj[a].has(b)) seaEdges.push([a, b]);
    adj[a].add(b); adj[b].add(a);
  });

  const adjacency = {};
  D.PROVINCES.forEach(p => { adjacency[p.id] = Array.from(adj[p.id]).filter(id => id !== p.id); });

  function landContains(x, y, includeDecor) {
    for (const poly of D.PROVINCE_LAND) if (pointInPoly(x, y, poly)) return true;
    if (includeDecor) for (const poly of D.DECOR_LAND) if (pointInPoly(x, y, poly)) return true;
    return false;
  }

  function provinceAt(x, y) {
    const isl = islandAt(x, y);
    if (isl) return isl;
    if (!inMainland(x, y)) return null;
    let best = null, bd = Infinity;
    for (const p of D.PROVINCES) {
      if (ISLANDS[p.id] !== undefined) continue; // islands only claim their own polygons
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  function makeLandPath(polys) {
    const path = new Path2D();
    for (const poly of polys) {
      poly.forEach((v, i) => i ? path.lineTo(v.x, v.y) : path.moveTo(v.x, v.y));
      path.closePath();
    }
    return path;
  }
  function mainlandPath() { return makeLandPath(mainlandPolys); }
  function islandPath(id) { return makeLandPath([islandPolys[id]]); }
  function allLandPath() { return makeLandPath(D.PROVINCE_LAND); }
  function decorPath() { return makeLandPath(D.DECOR_LAND); }

  // Midpoints for sea lanes, used to draw dashed sea routes / move hints
  function lanePoints(a, b) {
    const pa = D.PROVINCE_MAP[a], pb = D.PROVINCE_MAP[b];
    return { a: { x: pa.x, y: pa.y }, b: { x: pb.x, y: pb.y } };
  }

  DG.geo = {
    pointInPoly, distToPoly, landContains, provinceAt, inMainland, islandAt,
    mainlandPath, islandPath, allLandPath, decorPath, lanePoints,
    cells: built.cells, sharedEdges: built.sharedEdges, landEdges, seaEdges, adjacency, SEA_LANES, ISLANDS, islandPolys, mainlandPolys,
  };
})(typeof window !== 'undefined' ? window : globalThis);
