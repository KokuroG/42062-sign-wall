export const LUMINOUS_PALETTE = [
  '#3A332C',
  '#B4433A',
  '#3F6FA8',
  '#4A7C59',
  '#B0743A',
  '#7A5A9E',
  '#C4567A'
];

export function hashString(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Normalizes ink colors so strokes maintain crisp contrast on warm pale-yellow #FBF5EA.
 */
export function toLuminousColor(hex, fallbackId) {
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
    return LUMINOUS_PALETTE[hashString(fallbackId) % LUMINOUS_PALETTE.length];
  }
  const clean = hex.trim();
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);

  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  if (lum <= 0.68) return clean.toUpperCase();

  // Darken overly bright colors for crisp readability on #FBF5EA
  const factor = 0.45;
  const nr = Math.round(r * factor);
  const ng = Math.round(g * factor);
  const nb = Math.round(b * factor);
  const toHex = (v) => v.toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(nr)}${toHex(ng)}${toHex(nb)}`;
}

/**
 * Prepares a loaded PNG image on a clean transparent canvas for #FBF5EA.
 */
export function buildLuminousImageCanvas(img) {
  const maxDim = 420;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);

  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a <= 8) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      if (lum > 0.82) {
        d[i] = Math.round(r * 0.35);
        d[i + 1] = Math.round(g * 0.35);
        d[i + 2] = Math.round(b * 0.35);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Fallback to unmodified drawn image if pixel read fails
  }
  return canvas;
}

/**
 * Generates organic, non-overlapping spatial coordinates for both 3D and 2D stages
 * while ensuring all signatures remain comfortably visible in the initial viewport.
 */
export function computeSpatialLayout(entries, viewportWidth, viewportHeight) {
  const count = entries.length;
  if (count === 0) {
    return {
      nodes: [],
      bounds: { halfWidth: 7.5, halfHeight: 3.6, maxZ: 2.5 }
    };
  }

  const aspect = Math.max(0.45, viewportWidth / Math.max(viewportHeight, 1));
  const rxClear = 4.8;
  const ryClear = 1.75;
  const rzClear = 1.9;

  function enforceCenterClearance(node) {
    const q =
      (node.x / rxClear) * (node.x / rxClear) +
      (node.y / ryClear) * (node.y / ryClear) +
      (node.z / rzClear) * (node.z / rzClear);
    if (q < 1) {
      if (q < 0.0001) {
        node.y = ryClear + 0.6;
        return;
      }
      const scale = 1.06 / Math.sqrt(q);
      node.x *= scale;
      node.y *= scale;
      node.z *= scale;
    }
  }

  // Omnidirectional 3D random radial distribution radiating outward from center (0, 0, 0)
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const minR = count <= 6 ? 2.5 : 3.1;
  const maxR = count <= 6 ? 4.4 : Math.max(5.8, Math.cbrt(count) * 2.55);

  const nodes = entries.map((entry, idx) => {
    const rng = createRng(hashString(entry.id || `sig-${idx}`));

    const baseT = (idx + 0.5) / count;
    const baseYDir = 1 - 2 * baseT;
    const basePhi = Math.acos(Math.max(-1, Math.min(1, baseYDir))) + (rng() - 0.5) * 0.44;
    const baseTheta = goldenAngle * idx + (rng() - 0.5) * 0.65;

    const sinPhi = Math.sin(basePhi);
    const dx = sinPhi * Math.cos(baseTheta);
    const dy = Math.cos(basePhi);
    const dz = sinPhi * Math.sin(baseTheta);

    const shellT = Math.cbrt((idx + 0.35 + rng() * 0.5) / Math.max(count, 1));
    const radius = minR + shellT * (maxR - minR);

    const node = {
      id: entry.id,
      x: dx * radius * 1.18,
      y: dy * radius * 0.92,
      z: dz * radius * 1.0,
      rotX: (rng() - 0.5) * 0.22,
      rotY: (rng() - 0.5) * 0.26,
      floatPhase: rng() * Math.PI * 2,
      floatSpeed: 0.55 + rng() * 0.45,
      floatAmp: 0.08 + rng() * 0.06
    };
    enforceCenterClearance(node);
    return node;
  });

  // 3D minimum-distance separation pass for <= 160 nodes while preserving center clearance
  if (count > 1 && count <= 160) {
    const minDist = count <= 24 ? 2.6 : 2.15;
    for (let iter = 0; iter < 24; iter++) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dz = a.z - b.z;
          const distSq = dx * dx + dy * dy + dz * dz;
          if (distSq < minDist * minDist && distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const push = ((minDist - dist) / dist) * 0.35;
            a.x += dx * push;
            a.y += dy * push;
            a.z += dz * push;
            b.x -= dx * push;
            b.y -= dy * push;
            b.z -= dz * push;
          }
        }
        enforceCenterClearance(nodes[i]);
      }
    }
  }

  let halfWidth = 7.4;
  let halfHeight = 3.5;
  let maxZ = 2.5;
  for (const n of nodes) {
    halfWidth = Math.max(halfWidth, Math.abs(n.x) + 1.45);
    halfHeight = Math.max(halfHeight, Math.abs(n.y) + 1.1);
    maxZ = Math.max(maxZ, Math.abs(n.z) + 1.15);
  }

  // Independent 2D stratified placement with center sanctuary for "有一说一 感谢相遇"
  const padLeft = viewportWidth < 600 ? 0.14 : 0.09;
  const padRight = viewportWidth < 600 ? 0.86 : 0.91;
  const padTop = viewportWidth < 600 ? 0.14 : 0.13;
  const padBottom = viewportWidth < 600 ? 0.89 : 0.9;

  const centerClearX = 0.36;
  const centerClearY = viewportWidth < 600 ? 0.115 : 0.125;

  let cols2d = Math.max(2, Math.round(Math.sqrt(count * aspect * 1.15)));
  let rows2d = Math.max(2, Math.ceil((count + 4) / cols2d));
  let slots2d = [];

  while (true) {
    slots2d = [];
    for (let r = 0; r < rows2d; r++) {
      for (let c = 0; c < cols2d; c++) {
        const sx = padLeft + ((c + 0.5) / cols2d) * (padRight - padLeft);
        const sy = padTop + ((r + 0.5) / rows2d) * (padBottom - padTop);
        if (Math.abs(sx - 0.5) < centerClearX && Math.abs(sy - 0.5) < centerClearY) {
          continue;
        }
        slots2d.push({ x: sx, y: sy });
      }
    }
    if (slots2d.length >= count) break;
    cols2d++;
    rows2d++;
  }

  const rng2d = createRng(54321 + count * 97);
  for (let i = slots2d.length - 1; i > 0; i--) {
    const j = Math.floor(rng2d() * (i + 1));
    [slots2d[i], slots2d[j]] = [slots2d[j], slots2d[i]];
  }

  const cellW2d = (padRight - padLeft) / cols2d;
  const cellH2d = (padBottom - padTop) / rows2d;
  for (let i = 0; i < nodes.length; i++) {
    const slot = slots2d[i];
    const r = createRng(hashString(`2d:${entries[i].id || i}`));
    let x2d = slot.x + (r() - 0.5) * cellW2d * 0.42;
    let y2d = slot.y + (r() - 0.5) * cellH2d * 0.42;
    if (Math.abs(x2d - 0.5) < centerClearX && Math.abs(y2d - 0.5) < centerClearY) {
      y2d = y2d >= 0.5 ? 0.5 + centerClearY + 0.02 : 0.5 - centerClearY - 0.02;
    }
    nodes[i].x2d = Math.max(padLeft, Math.min(padRight, x2d));
    nodes[i].y2d = Math.max(padTop, Math.min(padBottom, y2d));
  }

  if (count > 1 && count <= 120) {
    const scaleBias = count > 40 ? 0.72 : 1;
    const nodeW =
      (viewportWidth < 600
        ? Math.max(84, Math.min(128, viewportWidth * 0.24))
        : Math.max(106, Math.min(176, viewportWidth * 0.125))) * scaleBias;
    const nodeH = Math.round(nodeW * 0.54);
    const sepX = (nodeW + 10) / Math.max(viewportWidth, 1);
    const sepY = (nodeH + 12) / Math.max(viewportHeight, 1);

    for (let iter = 0; iter < 30; iter++) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = a.x2d - b.x2d;
          const dy = a.y2d - b.y2d;
          const nx = dx / sepX;
          const ny = dy / sepY;
          const distSq = nx * nx + ny * ny;
          if (distSq < 1 && distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const push = (1 - dist) * 0.38;
            const ux = nx / dist;
            const uy = ny / dist;
            a.x2d += ux * push * sepX;
            a.y2d += uy * push * sepY;
            b.x2d -= ux * push * sepX;
            b.y2d -= uy * push * sepY;
          }
        }
        if (
          Math.abs(nodes[i].x2d - 0.5) < centerClearX &&
          Math.abs(nodes[i].y2d - 0.5) < centerClearY
        ) {
          nodes[i].y2d =
            nodes[i].y2d >= 0.5 ? 0.5 + centerClearY + 0.02 : 0.5 - centerClearY - 0.02;
        }
        nodes[i].x2d = Math.max(padLeft, Math.min(padRight, nodes[i].x2d));
        nodes[i].y2d = Math.max(padTop, Math.min(padBottom, nodes[i].y2d));
      }
    }
  }

  return {
    nodes,
    bounds: {
      halfWidth,
      halfHeight,
      maxZ
    }
  };
}

export function computeCameraDistance(bounds, fovDeg, aspect) {
  const fovRad = (fovDeg * Math.PI) / 180;
  const tanHalfV = Math.tan(fovRad / 2);
  const tanHalfH = tanHalfV * Math.max(aspect, 0.35);

  const distForHeight = bounds.halfHeight / tanHalfV;
  const distForWidth = bounds.halfWidth / tanHalfH;
  return Math.max(6.5, Math.max(distForHeight, distForWidth) * 1.15 + bounds.maxZ * 0.65);
}
