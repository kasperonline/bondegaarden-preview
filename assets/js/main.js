/* ==========================================================================
   Bondegården — Shared Client Behavior
   Classic deferred script so every feature works on both http:// and file://
   - Popover Polyfill (feature-detected only)
   - Responsive single-tree navigation (ResizeObserver + Anchor fallback)
   - Scrolled header separation on hero pages
   - Segmented tabs (Udskæringer)
   - Newsletter form validation & live feedback
   - Automatic Danish seasonal opening hours (Europe/Copenhagen)
   ========================================================================== */

(() => {
  'use strict';

  if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
    const polyfill = document.createElement('script');
    polyfill.src = 'https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js';
    polyfill.defer = true;
    document.head.appendChild(polyfill);
  }

  const header = document.querySelector('.site-header');
  const headerInner = header?.querySelector('.header-inner');
  const siteMenu = document.getElementById('site-menu');
  const menuButton = header?.querySelector('.menu-button');
  const dropdowns = Array.from(document.querySelectorAll('.nav-dropdown'));

  const supportsAnchorPositionArea =
    typeof CSS !== 'undefined' && CSS.supports('position-area', 'block-end');

  let lastHeaderWidth = 0;

  function positionSubmenuFallback(trigger, submenu) {
    if (supportsAnchorPositionArea) return;
    const rect = trigger.getBoundingClientRect();
    const menuRect = submenu.getBoundingClientRect();
    const gap = 8;
    let top = rect.bottom + gap;
    if (top + menuRect.height > window.innerHeight - 12) {
      top = Math.max(12, rect.top - menuRect.height - gap);
    }
    const left = Math.min(
      Math.max(12, rect.left),
      Math.max(12, window.innerWidth - menuRect.width - 12)
    );
    submenu.style.top = `${top}px`;
    submenu.style.left = `${left}px`;
  }

  function syncNavigationLayout(force = false) {
    if (!header || !headerInner || !siteMenu) return;

    const currentWidth = header.clientWidth;
    const currentlyWide = header.classList.contains('is-wide');
    if (!force && !currentlyWide && currentWidth <= lastHeaderWidth) {
      return;
    }
    lastHeaderWidth = currentWidth;

    const wasMenuOpen =
      !currentlyWide &&
      siteMenu.hasAttribute('popover') &&
      siteMenu.matches(':popover-open');

    header.classList.add('is-measuring');
    header.classList.add('is-wide');
    siteMenu.removeAttribute('popover');

    const wide = headerInner.scrollWidth <= headerInner.clientWidth;

    if (wide) {
      header.classList.add('is-wide');
      siteMenu.removeAttribute('popover');
      menuButton?.setAttribute('aria-expanded', 'false');
      for (const item of dropdowns) {
        const trigger = item.querySelector('.dropdown-trigger');
        const submenu = item.querySelector('.dropdown-list');
        if (!trigger || !submenu) continue;
        submenu.setAttribute('popover', 'auto');
        submenu.hidden = false;
        trigger.setAttribute('aria-expanded', 'false');
      }
    } else {
      header.classList.remove('is-wide');
      siteMenu.setAttribute('popover', 'auto');
      for (const item of dropdowns) {
        const trigger = item.querySelector('.dropdown-trigger');
        const submenu = item.querySelector('.dropdown-list');
        if (!trigger || !submenu) continue;
        submenu.removeAttribute('popover');
        submenu.hidden = true;
        trigger.setAttribute('aria-expanded', 'false');
        submenu.style.top = '';
        submenu.style.left = '';
      }
      if (wasMenuOpen && typeof siteMenu.showPopover === 'function') {
        try {
          siteMenu.showPopover();
        } catch {
          // Ignore if polyfill is still initializing
        }
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove('is-measuring');
    });
  }

  if (header && headerInner && siteMenu) {
    const ro = new ResizeObserver(() => syncNavigationLayout(false));
    ro.observe(header);
    ro.observe(siteMenu);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => syncNavigationLayout(true));
    }
    syncNavigationLayout(true);

    siteMenu.addEventListener('toggle', (event) => {
      if (!header.classList.contains('is-wide')) {
        const isOpen = event.newState === 'open';
        menuButton?.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        if (!isOpen) {
          for (const item of dropdowns) {
            const t = item.querySelector('.dropdown-trigger');
            const s = item.querySelector('.dropdown-list');
            if (s) s.hidden = true;
            t?.setAttribute('aria-expanded', 'false');
          }
        }
      }
    });

    const canHover = window.matchMedia('(hover: hover)');

    for (const item of dropdowns) {
      const trigger = item.querySelector('.dropdown-trigger');
      const submenu = item.querySelector('.dropdown-list');
      if (!trigger || !submenu) continue;

      let hoverPreview = false;

      trigger.addEventListener('click', (event) => {
        if (header.classList.contains('is-wide')) {
          if (hoverPreview && submenu.matches(':popover-open')) {
            hoverPreview = false;
            event.preventDefault();
          }
          return;
        }
        event.preventDefault();
        const willOpen = submenu.hidden;
        if (willOpen) {
          for (const other of dropdowns) {
            if (other === item) continue;
            const otherTrigger = other.querySelector('.dropdown-trigger');
            const otherSubmenu = other.querySelector('.dropdown-list');
            if (otherSubmenu && !otherSubmenu.hidden) {
              otherSubmenu.hidden = true;
              otherTrigger?.setAttribute('aria-expanded', 'false');
            }
          }
        }
        submenu.hidden = !willOpen;
        trigger.setAttribute('aria-expanded', String(willOpen));
      });

      submenu.addEventListener('toggle', (event) => {
        const isOpen = event.newState === 'open';
        trigger.setAttribute('aria-expanded', String(isOpen));
        if (!isOpen) {
          hoverPreview = false;
        } else if (header.classList.contains('is-wide')) {
          positionSubmenuFallback(trigger, submenu);
        }
      });

      item.addEventListener('pointerenter', (event) => {
        if (
          !header.classList.contains('is-wide') ||
          !canHover.matches ||
          event.pointerType === 'touch'
        ) {
          return;
        }
        if (!submenu.matches(':popover-open') && typeof submenu.showPopover === 'function') {
          hoverPreview = true;
          try {
            submenu.showPopover({ source: trigger });
          } catch {
            submenu.showPopover();
          }
          positionSubmenuFallback(trigger, submenu);
        }
      });

      item.addEventListener('pointerleave', () => {
        if (!header.classList.contains('is-wide') || !hoverPreview) return;
        hoverPreview = false;
        if (submenu.matches(':popover-open') && typeof submenu.hidePopover === 'function') {
          submenu.hidePopover();
        }
      });

      item.addEventListener('focusout', (event) => {
        if (!header.classList.contains('is-wide')) return;
        if (event.relatedTarget && !item.contains(event.relatedTarget)) {
          hoverPreview = false;
          if (submenu.matches(':popover-open') && typeof submenu.hidePopover === 'function') {
            submenu.hidePopover();
          }
        }
      });
    }
  }

  /* Scrolled header separation on hero pages */
  if (header && header.classList.contains('is-hero-overlay')) {
    const updateScrolled = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 36);
    };
    updateScrolled();
    window.addEventListener('scroll', updateScrolled, { passive: true });
  }

  /* Accessible segmented tabs (Udskæringer) */
  const tabLists = document.querySelectorAll('[role="tablist"]');
  for (const tabList of tabLists) {
    const tabs = Array.from(tabList.querySelectorAll('[role="tab"]'));
    const activateTab = (tab, moveFocus = false) => {
      for (const t of tabs) {
        const selected = t === tab;
        t.setAttribute('aria-selected', String(selected));
        t.tabIndex = selected ? 0 : -1;
        const panelId = t.getAttribute('aria-controls');
        if (panelId === 'panel-alle') continue;
        const panel = panelId ? document.getElementById(panelId) : null;
        if (panel) {
          panel.hidden = tab.getAttribute('aria-controls') !== 'panel-alle' && !selected;
        }
      }
      if (tab.getAttribute('aria-controls') === 'panel-alle') {
        for (const t of tabs) {
          const panelId = t.getAttribute('aria-controls');
          if (panelId && panelId !== 'panel-alle') {
            const panel = document.getElementById(panelId);
            if (panel) panel.hidden = false;
          }
        }
      }
      if (moveFocus) tab.focus();
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activateTab(tab));
      tab.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          activateTab(tabs[(index + 1) % tabs.length], true);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          activateTab(tabs[(index - 1 + tabs.length) % tabs.length], true);
        } else if (event.key === 'Home') {
          event.preventDefault();
          activateTab(tabs[0], true);
        } else if (event.key === 'End') {
          event.preventDefault();
          activateTab(tabs[tabs.length - 1], true);
        }
      });
    });
  }

  /* Newsletter form validation (validate on blur & submit, clear on input) */
  const newsletterForm = document.getElementById('newsletter-form');
  if (newsletterForm) {
    const statusEl = document.getElementById('newsletter-status');
    const fields = Array.from(newsletterForm.querySelectorAll('input[required]'));

    const validateField = (input) => {
      const errorEl = document.getElementById(`${input.id}-error`);
      let msg = '';
      if (input.validity.valueMissing) {
        msg = 'Udfyld venligst dette felt.';
      } else if (input.validity.typeMismatch) {
        msg = 'Indtast en gyldig e-mailadresse.';
      }
      input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (errorEl) errorEl.textContent = msg;
      return !msg;
    };

    for (const input of fields) {
      input.addEventListener('blur', () => {
        if (input.value.trim() !== '') validateField(input);
      });
      input.addEventListener('input', () => {
        if (input.getAttribute('aria-invalid') === 'true') validateField(input);
      });
    }

    newsletterForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const honeypot = newsletterForm.querySelector('input[name="_mc4wp_honeypot"]');
      if (honeypot && honeypot.value) return;

      let firstInvalid = null;
      for (const input of fields) {
        if (!validateField(input) && !firstInvalid) {
          firstInvalid = input;
        }
      }

      if (firstInvalid) {
        firstInvalid.focus();
        if (statusEl) statusEl.textContent = 'Tjek venligst de markerede felter.';
        return;
      }

      const name = newsletterForm.querySelector('#newsletter-navn')?.value.trim() || '';
      const email = newsletterForm.querySelector('#newsletter-email')?.value.trim() || '';
      if (statusEl) {
        statusEl.textContent = `Tak, ${name}. Din tilmelding (${email}) er registreret i denne forhåndsvisning. Ved publicering kobles formularen på Bondegårdens Mailchimp-liste.`;
      }
      newsletterForm.reset();
    });
  }

  /* Automatic Danish seasonal opening hours (Europe/Copenhagen) */
  const seasonTargets = document.querySelectorAll('[data-season-hours]');
  const seasonRows = document.querySelectorAll('[data-season-row]');

  if (seasonTargets.length > 0 || seasonRows.length > 0) {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Copenhagen',
        month: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        hour12: false,
      }).formatToParts(new Date());

      const getPart = (type) => Number(parts.find((p) => p.type === type)?.value ?? 0);
      const month = getPart('month');
      const hour = getPart('hour');
      const minute = getPart('minute');

      const isSummer = month >= 3 && month <= 10;
      const openHour = 9;
      const closeHour = isSummer ? 17 : 16;
      const nowMinutes = hour * 60 + minute;
      const isOpenNow = nowMinutes >= openHour * 60 && nowMinutes < closeHour * 60;

      const seasonLabel = isSummer ? 'sommersæson marts–oktober' : 'vintersæson november–februar';
      const hoursLabel = `9:00–${closeHour}:00`;
      const statusText = isOpenNow
        ? `Åben nu til kl. ${closeHour}:00 (${seasonLabel})`
        : nowMinutes < openHour * 60
          ? `Åbner i dag kl. 9:00 (${seasonLabel})`
          : `Lukket for i dag · åbner igen i morgen kl. 9:00 (${seasonLabel})`;

      for (const el of seasonTargets) {
        el.textContent = `Selvbetjening i dag kl. ${hoursLabel} · ${statusText}.`;
      }

      const activeSeason = isSummer ? 'summer' : 'winter';
      for (const row of seasonRows) {
        const matches = row.getAttribute('data-season-row') === activeSeason;
        row.classList.toggle('info-dl__row--active', matches);
        const badge = row.querySelector('[data-season-note]');
        if (badge) {
          badge.textContent = matches ? ' (aktuel sæson)' : '';
        }
      }
    } catch {
      // Keep clean static Danish fallback text
    }
  }
})();
