/**
 * SILICON GENESIS — Liquid Glass Morphing Menu (Vanilla ESM, Zero Dependencies)
 * Modeled after iOS 26 / liquidglass.onemorethink.dev spring-morphing glass menus:
 * - Grows seamlessly out of the trigger button's bounding box with spring overshoot
 * - Shrinks box-to-box back into the trigger button on close
 * - Supports interactive toggle switches, nested submenus, pills, dividers & destructive items
 * - Works over live <canvas> via backdrop-filter + multi-layered specular Fresnel rim
 */

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class LiquidGlassMenu {
  constructor() {
    this._overlay = null;
    this._panel = null;
    this._triggerEl = null;
    this._isOpen = false;
    this._closingTimer = null;
    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onResize = () => this.close({ immediate: true });
    this._pointerGlowCleanup = null;
  }

  get isOpen() {
    return this._isOpen;
  }

  /**
   * Open a Liquid Glass menu morphing directly from `triggerEl`.
   * @param {HTMLElement} triggerEl
   * @param {Object} config
   * @param {Array} config.items - Menu items:
   *   - { type: 'label', text }
   *   - { type: 'divider' }
   *   - { type: 'toggle', id, icon, label, sub?, checked, onToggle: (next) => boolean|void }
   *   - { type: 'action', id, icon, label, badge?, danger?, onSelect: () => void }
   *   - { type: 'submenu', id, icon, label, badge?, items: [...] }
   * @param {Function} [config.onOpen]
   * @param {Function} [config.onClose]
   */
  open(triggerEl, { items = [], onOpen = null, onClose = null } = {}) {
    if (!triggerEl) return;
    // Toggle off if tapping the same trigger while open
    if (this._isOpen && this._triggerEl === triggerEl) {
      this.close();
      return;
    }
    this.close({ immediate: true });

    this._triggerEl = triggerEl;
    this._onCloseCb = onClose;
    this._isOpen = true;

    const triggerRect = triggerEl.getBoundingClientRect();
    const overlay = document.createElement('div');
    overlay.className = 'lg-menu-backdrop';
    overlay.setAttribute('data-lg-menu-backdrop', 'true');

    const panel = document.createElement('div');
    panel.className = 'lg-menu-panel';
    panel.setAttribute('role', 'menu');
    panel.setAttribute('aria-label', 'クイックメニュー');

    // Inner specular sheen layer + content wrapper (for subtle Liquid Glass content zoom-settle)
    const sheen = document.createElement('div');
    sheen.className = 'lg-menu-sheen';
    sheen.setAttribute('aria-hidden', 'true');

    const content = document.createElement('div');
    content.className = 'lg-menu-content';

    let activeSubmenuId = null;

    const renderItems = (list, container) => {
      container.innerHTML = '';
      for (const item of list) {
        if (!item) continue;
        if (item.type === 'divider') {
          const hr = document.createElement('div');
          hr.className = 'lg-menu-sep';
          hr.setAttribute('role', 'separator');
          container.appendChild(hr);
          continue;
        }
        if (item.type === 'label') {
          const lbl = document.createElement('div');
          lbl.className = 'lg-menu-group-label';
          lbl.textContent = item.text || '';
          container.appendChild(lbl);
          continue;
        }
        if (item.type === 'toggle') {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `lg-menu-item lg-menu-toggle-item ${item.checked ? 'is-on' : ''}`;
          btn.setAttribute('role', 'menuitemcheckbox');
          btn.setAttribute('aria-checked', item.checked ? 'true' : 'false');
          if (item.id) btn.id = item.id;
          const iconHtml = item.iconSvg || esc(item.icon || '');
          btn.innerHTML = `
            <span class="lg-mi-icon" aria-hidden="true">${iconHtml}</span>
            <span class="lg-mi-main">
              <span class="lg-mi-label">${esc(item.label)}</span>
              ${item.sub ? `<span class="lg-mi-sub">${esc(item.sub)}</span>` : ''}
            </span>
            <span class="lg-glass-switch ${item.checked ? 'checked' : ''}" aria-hidden="true">
              <span class="lg-glass-switch-knob"></span>
            </span>
          `;
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const nextVal = !item.checked;
            const res = item.onToggle?.(nextVal);
            item.checked = typeof res === 'boolean' ? res : nextVal;
            btn.classList.toggle('is-on', item.checked);
            btn.setAttribute('aria-checked', item.checked ? 'true' : 'false');
            btn.querySelector('.lg-glass-switch')?.classList.toggle('checked', item.checked);
            if (typeof item.getSub === 'function') {
              const subEl = btn.querySelector('.lg-mi-sub');
              if (subEl) subEl.textContent = item.getSub();
            }
          });
          container.appendChild(btn);
          continue;
        }
        if (item.type === 'submenu') {
          const wrap = document.createElement('div');
          wrap.className = 'lg-submenu-wrap';

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'lg-menu-item lg-submenu-trigger';
          btn.setAttribute('role', 'menuitem');
          btn.setAttribute('aria-expanded', activeSubmenuId === item.id ? 'true' : 'false');
          if (item.id) btn.id = item.id;
          const subIconHtml = item.iconSvg || esc(item.icon || '');
          btn.innerHTML = `
            <span class="lg-mi-icon" aria-hidden="true">${subIconHtml}</span>
            <span class="lg-mi-main">
              <span class="lg-mi-label">${esc(item.label)}</span>
              ${item.sub ? `<span class="lg-mi-sub">${esc(item.sub)}</span>` : ''}
            </span>
            ${item.badge ? `<span class="lg-mi-badge">${esc(item.badge)}</span>` : ''}
            <span class="lg-mi-chevron ${activeSubmenuId === item.id ? 'open' : ''}" aria-hidden="true">›</span>
          `;

          const subPanel = document.createElement('div');
          subPanel.className = `lg-submenu-body ${activeSubmenuId === item.id ? 'open' : ''}`;
          renderItems(item.items || [], subPanel);

          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const willOpen = activeSubmenuId !== item.id;
            activeSubmenuId = willOpen ? item.id : null;
            // Collapse any sibling open submenus
            container.querySelectorAll('.lg-submenu-body.open').forEach((el) => {
              if (el !== subPanel) el.classList.remove('open');
            });
            container.querySelectorAll('.lg-submenu-trigger[aria-expanded="true"]').forEach((el) => {
              if (el !== btn) {
                el.setAttribute('aria-expanded', 'false');
                el.querySelector('.lg-mi-chevron')?.classList.remove('open');
              }
            });
            subPanel.classList.toggle('open', willOpen);
            btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            btn.querySelector('.lg-mi-chevron')?.classList.toggle('open', willOpen);
            item.onToggleExpand?.(willOpen);
          });

          wrap.appendChild(btn);
          wrap.appendChild(subPanel);
          container.appendChild(wrap);
          continue;
        }

        // Standard action item
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `lg-menu-item ${item.danger ? 'is-danger' : ''} ${item.accent ? 'is-accent' : ''}`;
        btn.setAttribute('role', 'menuitem');
        if (item.id) btn.id = item.id;
        const actIconHtml = item.iconSvg || esc(item.icon || '');
        btn.innerHTML = `
          <span class="lg-mi-icon" aria-hidden="true">${actIconHtml}</span>
          <span class="lg-mi-main">
            <span class="lg-mi-label">${esc(item.label)}</span>
            ${item.sub ? `<span class="lg-mi-sub">${esc(item.sub)}</span>` : ''}
          </span>
          ${item.badge ? `<span class="lg-mi-badge">${esc(item.badge)}</span>` : ''}
          ${item.hasArrow ? `<span class="lg-mi-chevron" aria-hidden="true">›</span>` : ''}
        `;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.close({ immediate: false });
          item.onSelect?.();
        });
        container.appendChild(btn);
      }
    };

    renderItems(items, content);
    panel.appendChild(sheen);
    panel.appendChild(content);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    this._overlay = overlay;
    this._panel = panel;

    // Position panel anchored cleanly below/aligned with the trigger button inside viewport bounds
    // IMPORTANT: use offsetWidth/offsetHeight (untransformed layout size), NOT getBoundingClientRect()
    // because the base CSS starts scaled down for the FLIP spring morph!
    const vw = Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth);
    const vh = Math.min(window.innerHeight, document.documentElement.clientHeight || window.innerHeight);
    const margin = 10;
    const panelW = Math.min(panel.offsetWidth || 264, vw - margin * 2);
    const panelH = panel.offsetHeight || 280;

    // Prefer right-aligned with trigger if trigger is on the right half of viewport
    let left =
      triggerRect.left + triggerRect.width / 2 > vw / 2
        ? triggerRect.right - panelW
        : triggerRect.left;
    left = Math.max(margin, Math.min(left, vw - panelW - margin));

    // Prefer opening below trigger; clamp cleanly inside viewport height
    let top = triggerRect.bottom + 8;
    const spaceBelow = vh - top - margin;
    const spaceAbove = triggerRect.top - 8 - margin;
    const openBelow = spaceBelow >= Math.min(panelH, 240) || spaceBelow >= spaceAbove;
    let maxH;
    if (openBelow) {
      maxH = Math.max(160, vh - top - margin - 6);
    } else {
      const clampedH = Math.min(panelH, Math.max(160, spaceAbove - 6));
      top = Math.max(margin, triggerRect.top - clampedH - 8);
      maxH = Math.max(160, triggerRect.top - top - 8);
    }

    panel.style.left = `${Math.round(left)}px`;
    panel.style.top = `${Math.round(top)}px`;
    panel.style.maxHeight = `${Math.round(maxH)}px`;

    // Compute exact FLIP morph delta from trigger button center -> untransformed panel resting rect!
    const finalW = panelW;
    const finalH = Math.min(panelH, maxH);
    const dx = triggerRect.left + triggerRect.width / 2 - (left + finalW / 2);
    const dy = triggerRect.top + triggerRect.height / 2 - (top + finalH / 2);
    const sx = Math.max(0.18, Math.min(0.85, triggerRect.width / Math.max(1, finalW)));
    const sy = Math.max(0.12, Math.min(0.6, triggerRect.height / Math.max(1, finalH)));

    // Origin near trigger edge for natural Liquid Glass growth
    const originX = Math.max(0, Math.min(100, ((triggerRect.left + triggerRect.width / 2 - left) / Math.max(1, finalW)) * 100));
    const originY = openBelow ? 0 : 100;
    panel.style.transformOrigin = `${originX.toFixed(1)}% ${originY}%`;
    panel.style.setProperty('--lg-from-x', `${(dx * 0.35).toFixed(1)}px`);
    panel.style.setProperty('--lg-from-y', `${(dy * 0.4).toFixed(1)}px`);
    panel.style.setProperty('--lg-from-sx', sx.toFixed(3));
    panel.style.setProperty('--lg-from-sy', sy.toFixed(3));

    // Subtle pointer-following specular glass sheen
    const handlePointerMove = (ev) => {
      const r = panel.getBoundingClientRect();
      const px = ((ev.clientX - r.left) / Math.max(1, r.width)) * 100;
      const py = ((ev.clientY - r.top) / Math.max(1, r.height)) * 100;
      panel.style.setProperty('--lg-mx', `${px.toFixed(1)}%`);
      panel.style.setProperty('--lg-my', `${py.toFixed(1)}%`);
    };
    panel.addEventListener('pointermove', handlePointerMove, { passive: true });
    this._pointerGlowCleanup = () => panel.removeEventListener('pointermove', handlePointerMove);

    // Highlight trigger button in pressed glass state while menu is open
    triggerEl.classList.add('lg-trigger-open');
    triggerEl.setAttribute('aria-expanded', 'true');

    // Trigger spring morph entrance on next frame
    requestAnimationFrame(() => {
      overlay.classList.add('is-open');
      panel.classList.add('is-open');
    });

    overlay.addEventListener('pointerdown', (e) => {
      if (e.target === overlay) {
        e.preventDefault();
        e.stopPropagation();
      }
    });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      }
    });

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('resize', this._onResize);
    onOpen?.();
  }

  _handleKeyDown(e) {
    if (!this._isOpen || !this._panel) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
      this._triggerEl?.focus?.();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const focusables = Array.from(this._panel.querySelectorAll('.lg-menu-item')).filter(
        (el) => el.offsetParent !== null
      );
      if (focusables.length === 0) return;
      e.preventDefault();
      const idx = focusables.indexOf(document.activeElement);
      const next =
        e.key === 'ArrowDown'
          ? focusables[(idx + 1 + focusables.length) % focusables.length]
          : focusables[(idx - 1 + focusables.length) % focusables.length];
      next?.focus?.();
    }
  }

  close({ immediate = false } = {}) {
    if (!this._isOpen && !this._overlay) return;
    this._isOpen = false;
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('resize', this._onResize);
    if (this._pointerGlowCleanup) {
      this._pointerGlowCleanup();
      this._pointerGlowCleanup = null;
    }
    if (this._closingTimer) {
      clearTimeout(this._closingTimer);
      this._closingTimer = null;
    }

    const triggerEl = this._triggerEl;
    const overlay = this._overlay;
    const panel = this._panel;
    const cb = this._onCloseCb;

    this._triggerEl = null;
    this._overlay = null;
    this._panel = null;
    this._onCloseCb = null;

    if (triggerEl) {
      triggerEl.classList.remove('lg-trigger-open');
      triggerEl.setAttribute('aria-expanded', 'false');
    }

    if (!overlay) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (immediate || prefersReduced) {
      overlay.remove();
      cb?.();
      return;
    }

    overlay.classList.remove('is-open');
    overlay.classList.add('is-closing');
    panel?.classList.remove('is-open');
    panel?.classList.add('is-closing');

    this._closingTimer = setTimeout(() => {
      overlay.remove();
      this._closingTimer = null;
      cb?.();
    }, 210);
  }
}
