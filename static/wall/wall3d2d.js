import { Scene3D } from './scene3d.js';
import { Stage2D } from './stage2d.js';

const MAX_RENDER_NODES = 160;
const AVATAR_FALLBACK_COLORS = [
  '#B08D57',
  '#B96E56',
  '#7E8C6A',
  '#8A7BA3',
  '#5E7F93',
  '#B08A6A',
  '#9C6B58',
  '#6E7F6B'
];

function defaultColorFor(name) {
  let h = 2166136261;
  const s = String(name || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return AVATAR_FALLBACK_COLORS[(h >>> 0) % AVATAR_FALLBACK_COLORS.length];
}

function defaultFirstChar(name) {
  return String(name || '').trim().charAt(0) || '·';
}

/**
 * Mounts the pure-black 3D/2D floating signature wall inside host container.
 */
export function createWall3D2DView(host, options = {}) {
  const onSelect = options.onSelect || (() => {});
  const colorFor = options.colorFor || defaultColorFor;
  const firstChar = options.firstChar || defaultFirstChar;
  const initialMode = options.initialMode === '2d' ? '2d' : '3d';

  const shell = document.createElement('div');
  shell.className = 'wall-3d2d-shell';
  shell.innerHTML = `
    <div class="wall-3d2d-layer wall-stage-3d ${initialMode === '3d' ? 'is-active' : ''}" aria-label="3D签绘空间"></div>
    <div class="wall-3d2d-layer wall-stage-2d ${initialMode === '2d' ? 'is-active' : ''}" aria-label="2D签绘画布"></div>
    <div class="wall-3d2d-empty" hidden></div>
  `;

  host.innerHTML = '';
  host.appendChild(shell);

  const stage3dEl = shell.querySelector('.wall-stage-3d');
  const stage2dEl = shell.querySelector('.wall-stage-2d');
  const emptyEl = shell.querySelector('.wall-3d2d-empty');

  const hoverCardEl = document.createElement('aside');
  hoverCardEl.className = 'wall-hover-card sc-card';
  hoverCardEl.setAttribute('aria-hidden', 'true');
  hoverCardEl.innerHTML = `
    <div class="sc-head">
      <div class="sc-avatar"></div>
      <div class="sc-meta">
        <div class="sc-name-row">
          <span class="sc-name"></span>
          <span class="sc-pick" hidden>精选</span>
        </div>
        <div class="sc-price">152元</div>
      </div>
    </div>
    <div class="sc-body">
      <p class="sc-msg"></p>
      <span class="sc-city"></span>
    </div>
  `;
  document.body.appendChild(hoverCardEl);

  const cardAvatarEl = hoverCardEl.querySelector('.sc-avatar');
  const cardNameEl = hoverCardEl.querySelector('.sc-name');
  const cardPickEl = hoverCardEl.querySelector('.sc-pick');
  const cardPriceEl = hoverCardEl.querySelector('.sc-price');
  const cardMsgEl = hoverCardEl.querySelector('.sc-msg');
  const cardCityEl = hoverCardEl.querySelector('.sc-city');

  let currentMode = initialMode;
  let activeCardSig = null;
  let lastDataKey = '';

  function positionHoverCard(anchor) {
    if (!anchor) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardWidth = hoverCardEl.offsetWidth || 296;
    const cardHeight = hoverCardEl.offsetHeight || 168;

    const clampedLeft = Math.max(16, Math.min(vw - cardWidth - 16, anchor.x - cardWidth / 2));
    let top = anchor.y + 6;
    if (top + cardHeight > vh - 16) {
      top = Math.max(64, vh - cardHeight - 16);
    }

    hoverCardEl.style.left = `${Math.round(clampedLeft)}px`;
    hoverCardEl.style.top = `${Math.round(top)}px`;
  }

  function openHoverCard(sig, anchor) {
    activeCardSig = sig;
    const name = sig.name || '匿名';
    const isPicked = !!sig.pick;
    cardAvatarEl.style.backgroundColor = colorFor(name);
    cardAvatarEl.textContent = firstChar(name);
    cardNameEl.textContent = name;
    cardPickEl.hidden = !isPicked;
    cardPriceEl.textContent = isPicked ? '1520元' : '152元';
    cardMsgEl.textContent = sig.msg || '手绘签名';
    cardCityEl.textContent = sig.city || '未知城市';

    const isReal = sig.id && !String(sig.id).startsWith('sim-');
    hoverCardEl.classList.toggle('is-picked', isPicked);
    hoverCardEl.classList.toggle('is-clickable', !!isReal);
    positionHoverCard(anchor);
    hoverCardEl.setAttribute('aria-hidden', 'false');
    hoverCardEl.classList.add('is-open');
  }

  function trackHoverCard(anchor) {
    if (!hoverCardEl.classList.contains('is-open')) return;
    positionHoverCard(anchor);
  }

  function closeHoverCard() {
    activeCardSig = null;
    hoverCardEl.classList.remove('is-open', 'is-clickable');
    hoverCardEl.setAttribute('aria-hidden', 'true');
  }

  function handleSelect(sig) {
    if (!sig || !sig.id || String(sig.id).startsWith('sim-')) return;
    closeHoverCard();
    onSelect(sig);
  }

  let scene3d;
  try {
    scene3d = new Scene3D(stage3dEl, {
      onCardOpen: openHoverCard,
      onCardTrack: trackHoverCard,
      onCardClose: closeHoverCard,
      onSelect: handleSelect
    });
  } catch (error) {
    console.warn('3D signature wall unavailable. Using 2D.', error);
  }

  const stage2d = new Stage2D(stage2dEl, {
    onCardOpen: openHoverCard,
    onCardTrack: trackHoverCard,
    onCardClose: closeHoverCard,
    onSelect: handleSelect
  });

  setViewMode(initialMode);

  const onCardEnter = () => {
    scene3d?.setCardHovered(true);
    stage2d.setCardHovered(true);
  };
  const onCardLeave = () => {
    scene3d?.setCardHovered(false);
    stage2d.setCardHovered(false);
  };
  const onCardClick = () => {
    if (activeCardSig) handleSelect(activeCardSig);
  };

  hoverCardEl.addEventListener('pointerenter', onCardEnter);
  hoverCardEl.addEventListener('pointerleave', onCardLeave);
  hoverCardEl.addEventListener('click', onCardClick);

  function setViewMode(mode) {
    const next = mode === '3d' && scene3d ? '3d' : '2d';
    currentMode = next;
    closeHoverCard();

    const is3d = next === '3d';
    stage3dEl.classList.toggle('is-active', is3d);
    stage3dEl.setAttribute('aria-hidden', String(!is3d));
    stage2dEl.classList.toggle('is-active', !is3d);
    stage2dEl.setAttribute('aria-hidden', String(is3d));

    scene3d?.setActive(is3d);
    stage2d.setActive(!is3d);

    if (options.onModeChange) options.onModeChange(next);
  }

  function selectDisplayEntries(entries) {
    if (entries.length <= MAX_RENDER_NODES) return entries;
    const real = [];
    const sim = [];
    for (const e of entries) {
      if (String(e.id || '').startsWith('sim-')) sim.push(e);
      else real.push(e);
    }
    const remaining = Math.max(0, MAX_RENDER_NODES - real.length);
    return real.concat(sim.slice(0, remaining));
  }

  return {
    supports3D: !!scene3d,
    set(entries) {
      const display = selectDisplayEntries(entries || []);
      const key = display
        .map((e) => `${e.id}:${e.revision || 0}:${e.draw?.url || ''}:${e.strokes ? 1 : 0}`)
        .join('|');
      if (key === lastDataKey) return;
      lastDataKey = key;
      scene3d?.setSignatures(display);
      stage2d.setSignatures(display);
    },
    show() {
      if (currentMode === '3d') scene3d.resize();
      else stage2d.render();
    },
    setEmpty(text) {
      emptyEl.textContent = text || '';
      emptyEl.hidden = !text;
    },
    setViewMode,
    getViewMode: () => currentMode,
    frameMs: () => scene3d?.frameMs() ?? 0,
    destroy() {
      closeHoverCard();
      hoverCardEl.removeEventListener('pointerenter', onCardEnter);
      hoverCardEl.removeEventListener('pointerleave', onCardLeave);
      hoverCardEl.removeEventListener('click', onCardClick);
      hoverCardEl.remove();
      scene3d?.destroy();
      stage2d.destroy();
      shell.remove();
    }
  };
}
