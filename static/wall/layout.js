export const LUMINOUS_PALETTE = [
  '#FFFFFF',
  '#F5D89A',
  '#D6E4FF',
  '#8EE8F8',
  '#FFA3B1',
  '#CBB8FF',
  '#9DF0C8'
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
 * Brightens dark marker colors from warm paper so strokes glow clearly on pure #000000.
 */
export function toLuminousColor(hex, fallbackId) {
  if (typeof hex !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
    return LUMINOUS_PALETTE[hashString(fallbackId) % LUMINOUS_PALETTE.length];
  }
  const clean = hex.trim();
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  // Already bright
  if (lum >= 0.62) return clean.toUpperCase();

  // Dark neutral ink (e.g. #3A332C) -> crisp white
  if (max - min < 26) return '#FFFFFF';

  // Chromatic ink -> lift brightness while preserving hue
  const scale = 248 / Math.max(max, 1);
  const nr = Math.min(255, Math.round(r * scale * 0.78 + 56));
  const ng = Math.min(255, Math.round(g * scale * 0.78 + 56));
  const nb = Math.min(255, Math.round(b * scale * 0.78 + 56));
  const toHex = (v) => v.toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(nr)}${toHex(ng)}${toHex(nb)}`;
}

/**
 * Recolors a loaded PNG image so dark strokes become luminous on pure black #000000.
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
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      if (lum < 0.62) {
        if (max - min < 28) {
          d[i] = 250;
          d[i + 1] = 248;
          d[i + 2] = 245;
        } else {
          const factor = 248 / Math.max(max, 1);
          d[i] = Math.min(255, Math.round(r * factor * 0.78 + 56));
          d[i + 1] = Math.min(255, Math.round(g * factor * 0.78 + 56));
          d[i + 2] = Math.min(255, Math.round(b * factor * 0.78 + 56));
        }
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
    return { nodes: [], bounds: { halfWidth: 5, halfHeight: 3.5, maxZ: 2.5 } };
  }

  const aspect = Math.max(0.45, viewportWidth / Math.max(viewportHeight, 1));
  const cols = Math.max(1, Math.round(Math.sqrt(count * aspect)));
  const rows = Math.max(1, Math.ceil(count / cols));

  const spanX = count === 1 ? 3.2 : Math.max(8.5, cols * 2.55);
  const spanY = count === 1 ? 2.4 : Math.max(5.8, rows * 2.1);
  const cellW = spanX / cols;
  const cellH = spanY / rows;

  const slots = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({ r, c });
    }
  }

  const shuffleRng = createRng(98765 + count * 131);
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(shuffleRng() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }

  const jitterFactor = count > 120 ? 0.36 : 0.58;
  const zSpread = count > 80 ? 8.5 : 5.8;

  const nodes = entries.map((entry, idx) => {
    const rng = createRng(hashString(entry.id || `sig-${idx}`));
    const slot = slots[idx % slots.length];

    const jitterX = count === 1 ? 0 : (rng() - 0.5) * cellW * jitterFactor;
    const jitterY = count === 1 ? 0 : (rng() - 0.5) * cellH * jitterFactor;

    const baseX = -spanX / 2 + (slot.c + 0.5) * cellW + jitterX;
    const baseY = spanY / 2 - (slot.r + 0.5) * cellH + jitterY;
    const z = count === 1 ? 0 : (rng() - 0.5) * zSpread;

    return {
      id: entry.id,
      x: baseX,
      y: baseY,
      z,
      rotX: (rng() - 0.5) * 0.22,
      rotY: (rng() - 0.5) * 0.26,
      floatPhase: rng() * Math.PI * 2,
      floatSpeed: 0.55 + rng() * 0.45,
      floatAmp: 0.08 + rng() * 0.06
    };
  });

  // Refined XY repulsion for moderate counts
  if (count > 1 && count <= 120) {
    const minDistX = 2.05;
    const minDistY = 1.35;
    for (let iter = 0; iter < 32; iter++) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const nx = dx / minDistX;
          const ny = dy / minDistY;
          const distSq = nx * nx + ny * ny;
          if (distSq < 1 && distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const push = (1 - dist) * 0.35;
            const ux = nx / dist;
            const uy = ny / dist;
            a.x += ux * push * minDistX;
            a.y += uy * push * minDistY;
            b.x -= ux * push * minDistX;
            b.y -= uy * push * minDistY;
          }
        }
      }
    }
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  for (const n of nodes) {
    if (n.x < minX) minX = n.x;
    if (n.x > maxX) maxX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.y > maxY) maxY = n.y;
    if (n.z > maxZ) maxZ = n.z;
  }

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  for (const n of nodes) {
    n.x -= centerX;
    n.y -= centerY;
  }

  const halfWidth = Math.max(Math.abs(minX - centerX), Math.abs(maxX - centerX), 1.4) + 1.35;
  const halfHeight = Math.max(Math.abs(minY - centerY), Math.abs(maxY - centerY), 1.0) + 0.95;

  const padLeft = viewportWidth < 600 ? 0.14 : 0.09;
  const padRight = viewportWidth < 600 ? 0.86 : 0.91;
  const padTop = viewportWidth < 600 ? 0.14 : 0.14;
  const padBottom = viewportWidth < 600 ? 0.88 : 0.89;

  for (const n of nodes) {
    if (count === 1) {
      n.x2d = 0.5;
      n.y2d = 0.5;
    } else {
      const normX = (n.x + halfWidth) / (2 * halfWidth);
      const normY = 1 - (n.y + halfHeight) / (2 * halfHeight);
      n.x2d = padLeft + normX * (padRight - padLeft);
      n.y2d = padTop + normY * (padBottom - padTop);
    }
  }

  // Screen-space 2D repulsion for moderate counts so nodes stay crisp and well separated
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
      maxZ: Math.max(maxZ, 2.2)
    }
  };
}

export function computeCameraDistance(bounds, fovDeg, aspect) {
  const fovRad = (fovDeg * Math.PI) / 180;
  const tanHalfV = Math.tan(fovRad / 2);
  const tanHalfH = tanHalfV * Math.max(aspect, 0.35);

  const distForHeight = bounds.halfHeight / tanHalfV;
  const distForWidth = bounds.halfWidth / tanHalfH;
  return Math.max(5.5, Math.max(distForHeight, distForWidth) * 1.18 + bounds.maxZ);
}
