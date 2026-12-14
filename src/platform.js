// Unified Browser & WeChat Mini Game platform abstraction (inspired by unseen-blade/pxui).
// Zero direct DOM UI assumptions; works cleanly on both mobile web and wx.createCanvas().

export const isWeChat = typeof wx !== 'undefined' && !!wx && typeof wx.createCanvas === 'function';

export function getViewportMetrics(canvas) {
  if (isWeChat) {
    const info = wx.getSystemInfoSync();
    const width = info.windowWidth || 390;
    const height = info.windowHeight || 844;
    const dpr = Math.min(info.pixelRatio || 2, 2);
    let safeTop = (info.statusBarHeight || 24) + 6;
    let capsule = null;
    try {
      if (typeof wx.getMenuButtonBoundingClientRect === 'function') {
        const m = wx.getMenuButtonBoundingClientRect();
        if (m && m.height) {
          capsule = { left: m.left, top: m.top, right: m.right, bottom: m.bottom, width: m.width, height: m.height };
          safeTop = Math.max(safeTop, m.top);
        }
      }
    } catch {}
    const safeBottom = info.safeArea ? Math.max(0, height - info.safeArea.bottom) : 0;
    return { width, height, dpr, safeTop, safeBottom, capsule };
  }
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width || window.innerWidth));
  const height = Math.max(1, Math.round(rect.height || window.innerHeight));
  // Use CSS pixels for both projection and touch. Limit the render target
  // on large displays without changing the dimensions used for hit tests.
  const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(5200000 / (width * height)));
  // The CSS canvas rectangle already excludes device cutouts.
  const safeTop = 0, safeBottom = 0;
  return { width, height, dpr, safeTop, safeBottom, capsule: null };
}

export function createOffscreenCanvas(width, height) {
  const cv = isWeChat ? wx.createCanvas() : document.createElement('canvas');
  cv.width = Math.max(1, Math.round(width));
  cv.height = Math.max(1, Math.round(height));
  return cv;
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = isWeChat ? wx.createImage() : new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed: ' + src));
    img.src = src;
  });
}

export const storage = {
  get(key, fallback = null) {
    try {
      const raw = isWeChat ? wx.getStorageSync(key) : localStorage.getItem(key);
      if (raw == null || raw === '') return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      const str = JSON.stringify(value);
      if (isWeChat) wx.setStorageSync(key, str);
      else localStorage.setItem(key, str);
    } catch {}
  },
};

let hapticsEnabled = true;
export function setHapticsEnabled(on) {
  hapticsEnabled = !!on;
}
export function isHapticsEnabled() {
  return hapticsEnabled;
}

export function vibrate(type = 'light') {
  if (!hapticsEnabled) return;
  try {
    if (isWeChat && typeof wx.vibrateShort === 'function') {
      wx.vibrateShort({ type });
    } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(type === 'heavy' ? 24 : type === 'medium' ? 14 : 7);
    }
  } catch {}
}

export function prefersReducedMotion() {
  if (isWeChat) return false;
  try {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function bindCanvasInput(canvas, handlers) {
  if (isWeChat) {
    const getPt = e => {
      const t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
      return t ? { x: t.clientX, y: t.clientY, id: t.identifier ?? 0, pointerType: 'touch' } : null;
    };
    wx.onTouchStart(e => { const p = getPt(e); if (p) handlers.down?.(p); });
    wx.onTouchMove(e => { const p = getPt(e); if (p) handlers.move?.(p); });
    wx.onTouchEnd(e => { const p = getPt(e); if (p) handlers.up?.(p, false); });
    wx.onTouchCancel(e => { const p = getPt(e); if (p) handlers.up?.(p, true); });
    return;
  }
  const toLocal = e => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, id: e.pointerId, pointerType: e.pointerType || 'mouse' };
  };
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    handlers.down?.(toLocal(e));
  });
  canvas.addEventListener('pointermove', e => handlers.move?.(toLocal(e)));
  canvas.addEventListener('pointerup', e => handlers.up?.(toLocal(e), false));
  canvas.addEventListener('pointercancel', e => handlers.up?.(toLocal(e), true));
  canvas.addEventListener('pointerleave', () => handlers.leave?.());
  window.addEventListener('keydown', e => handlers.key?.(e));
}

export function onAppVisibility(cb) {
  if (isWeChat) {
    wx.onShow?.(() => cb(true));
    wx.onHide?.(() => cb(false));
    return;
  }
  document.addEventListener('visibilitychange', () => cb(!document.hidden));
}
