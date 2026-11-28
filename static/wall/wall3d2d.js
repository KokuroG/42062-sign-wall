import { Scene3D } from './scene3d.js';
import { Stage2D } from './stage2d.js';

const MAX_RENDER_NODES = 160;

/**
 * Mounts the pure-black 3D/2D floating signature wall inside host container.
 */
export function createWall3D2DView(host, options = {}) {
  const onSelect = options.onSelect || (() => {});
  const initialMode = options.initialMode === '2d' ? '2d' : '3d';
  const radioName = `wall-dim-${Math.random().toString(36).slice(2, 8)}`;

  const shell = document.createElement('div');
  shell.className = 'wall-3d2d-shell';
  shell.innerHTML = `
    <div class="wall-3d2d-toolbar">
      <div class="wall-3d2d-switch" role="radiogroup" aria-label="视图维度">
        <label class="wall-3d2d-option">
          <input type="radio" name="${radioName}" value="3d" ${initialMode === '3d' ? 'checked' : ''}>
          <span>3D</span>
        </label>
        <label class="wall-3d2d-option">
          <input type="radio" name="${radioName}" value="2d" ${initialMode === '2d' ? 'checked' : ''}>
          <span>2D</span>
        </label>
      </div>
    </div>
    <div class="wall-3d2d-layer wall-stage-3d ${initialMode === '3d' ? 'is-active' : ''}" aria-label="3D签绘空间"></div>
    <div class="wall-3d2d-layer wall-stage-2d ${initialMode === '2d' ? 'is-active' : ''}" aria-label="2D签绘画布"></div>
    <div class="wall-3d2d-empty" hidden></div>
  `;

  host.innerHTML = '';
  host.appendChild(shell);

  const stage3dEl = shell.querySelector('.wall-stage-3d');
  const stage2dEl = shell.querySelector('.wall-stage-2d');
  const emptyEl = shell.querySelector('.wall-3d2d-empty');
  const modeRadios = shell.querySelectorAll(`input[name="${radioName}"]`);

  const hoverCardEl = document.createElement('aside');
  hoverCardEl.className = 'wall-hover-card';
  hoverCardEl.setAttribute('aria-hidden', 'true');
  hoverCardEl.innerHTML = `
    <div class="wall-hover-card-accent"></div>
    <div class="wall-hover-card-body">
      <div class="wall-hover-card-nickname"></div>
      <p class="wall-hover-card-blessing"></p>
    </div>
  `;
  document.body.appendChild(hoverCardEl);

  const cardAccentEl = hoverCardEl.querySelector('.wall-hover-card-accent');
  const cardNicknameEl = hoverCardEl.querySelector('.wall-hover-card-nickname');
  const cardBlessingEl = hoverCardEl.querySelector('.wall-hover-card-blessing');

  let currentMode = initialMode;
  let activeCardSig = null;
  let lastDataKey = '';

  function positionHoverCard(anchor) {
    if (!anchor) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardWidth = hoverCardEl.offsetWidth || 276;
    const cardHeight = hoverCardEl.offsetHeight || 110;

    const clampedLeft = Math.max(16, Math.min(vw - cardWidth - 16, anchor.x - cardWidth / 2));
    let top = anchor.y + 4;
    if (top + cardHeight > vh - 16) {
      top = Math.max(16, vh - cardHeight - 16);
    }

    hoverCardEl.style.left = `${Math.round(clampedLeft)}px`;
    hoverCardEl.style.top = `${Math.round(top)}px`;
  }

  function openHoverCard(sig, anchor) {
    activeCardSig = sig;
    cardAccentEl.style.backgroundColor = sig.accentColor || '#FFFFFF';
    cardNicknameEl.textContent = sig.name || '';
    cardBlessingEl.textContent = sig.msg || '';
    const isReal = sig.id && !String(sig.id).startsWith('sim-');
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

  const scene3d = new Scene3D(stage3dEl, {
    onCardOpen: openHoverCard,
    onCardTrack: trackHoverCard,
    onCardClose: closeHoverCard,
    onSelect: handleSelect
  });

  const stage2d = new Stage2D(stage2dEl, {
    onCardOpen: openHoverCard,
    onCardTrack: trackHoverCard,
    onCardClose: closeHoverCard,
    onSelect: handleSelect
  });

  scene3d.setActive(currentMode === '3d');
  stage2d.setActive(currentMode === '2d');

  const onCardEnter = () => {
    scene3d.setCardHovered(true);
    stage2d.setCardHovered(true);
  };
  const onCardLeave = () => {
    scene3d.setCardHovered(false);
    stage2d.setCardHovered(false);
  };
  const onCardClick = () => {
    if (activeCardSig) handleSelect(activeCardSig);
  };

  hoverCardEl.addEventListener('pointerenter', onCardEnter);
  hoverCardEl.addEventListener('pointerleave', onCardLeave);
  hoverCardEl.addEventListener('click', onCardClick);

  function setViewMode(mode) {
    const next = mode === '2d' ? '2d' : '3d';
    currentMode = next;
    closeHoverCard();

    const is3d = next === '3d';
    stage3dEl.classList.toggle('is-active', is3d);
    stage3dEl.setAttribute('aria-hidden', String(!is3d));
    stage2dEl.classList.toggle('is-active', !is3d);
    stage2dEl.setAttribute('aria-hidden', String(is3d));

    scene3d.setActive(is3d);
    stage2d.setActive(!is3d);

    modeRadios.forEach((r) => {
      r.checked = r.value === next;
    });

    if (options.onModeChange) options.onModeChange(next);
  }

  modeRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.checked) setViewMode(radio.value);
    });
  });

  function selectDisplayEntries(entries) {
    if (entries.length <= MAX_RENDER_NODES) return entries;
    // Always prioritize real approved entries first, then simulated entries up to cap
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
    set(entries) {
      const display = selectDisplayEntries(entries || []);
      const key = display
        .map((e) => `${e.id}:${e.revision || 0}:${e.draw?.url || ''}:${e.strokes ? 1 : 0}`)
        .join('|');
      if (key === lastDataKey) return;
      lastDataKey = key;
      scene3d.setSignatures(display);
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
    frameMs: () => scene3d.frameMs(),
    destroy() {
      closeHoverCard();
      hoverCardEl.removeEventListener('pointerenter', onCardEnter);
      hoverCardEl.removeEventListener('pointerleave', onCardLeave);
      hoverCardEl.removeEventListener('click', onCardClick);
      hoverCardEl.remove();
      scene3d.destroy();
      stage2d.destroy();
      shell.remove();
    }
  };
}

window.createWall3D2DView = createWall3D2DView;
window.dispatchEvent(new CustomEvent('wall3d2d:ready'));
