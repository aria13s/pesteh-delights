/* ============================================================
   PESTEH DELIGHTS — script.js
   Animations, Interactions, Particles
   ============================================================ */

'use strict';

// ── Particle System ──────────────────────────────────────────
(function initParticles() {
  const container = document.getElementById('particles');
  if (!container) return;

  const colors = ['#c9a227', '#f0c860', '#d4607a', '#6a9436', '#e8852a'];
  const count = 30;

  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle';

    const size = Math.random() * 3 + 1.5;
    const left = Math.random() * 100;
    const delay = Math.random() * 15;
    const duration = Math.random() * 20 + 12;
    const color = colors[Math.floor(Math.random() * colors.length)];

    p.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      left: ${left}%;
      background: ${color};
      animation-delay: ${delay}s;
      animation-duration: ${duration}s;
      box-shadow: 0 0 ${size * 2}px ${color};
    `;
    container.appendChild(p);
  }
})();

// ── Scroll-activated Navbar ───────────────────────────────────
(function initNavbar() {
  const navbar = document.getElementById('navbar');
  if (!navbar) return;

  const onScroll = () => {
    navbar.classList.toggle('scrolled', window.scrollY > 60);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();

// ── Mobile Menu ───────────────────────────────────────────────
(function initMobileMenu() {
  const hamburger = document.getElementById('hamburger');
  const menu = document.getElementById('mobileMenu');
  if (!hamburger || !menu) return;

  const toggle = (open) => {
    hamburger.classList.toggle('open', open);
    hamburger.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('open', open);
    menu.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
  };

  hamburger.addEventListener('click', () => {
    const isOpen = hamburger.classList.contains('open');
    toggle(!isOpen);
  });

  menu.querySelectorAll('.mobile-link, .mobile-cta').forEach(link => {
    link.addEventListener('click', () => toggle(false));
  });

  // Close on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') toggle(false);
  });
})();

// ── Scroll Reveal Animations ──────────────────────────────────
(function initScrollReveal() {
  const targets = document.querySelectorAll(
    '.animate-fade-up, .animate-slide-right, ' +
    '.menu-card, .feature-item, .contact-card, ' +
    '.ingredient-chip, .gallery-item, .about-img-wrap'
  );

  if (!('IntersectionObserver' in window)) {
    targets.forEach(el => el.classList.add('in-view'));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        // Stagger cards in a row
        const siblings = [...entry.target.parentElement.children].filter(
          c => c.classList.contains(entry.target.classList[0])
        );
        const idx = siblings.indexOf(entry.target);
        setTimeout(() => {
          entry.target.classList.add('in-view');
          entry.target.style.transitionDelay = '';
        }, idx * 80);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });

  targets.forEach((el, i) => {
    // Apply initial hidden states to non-animated elements too
    if (!el.classList.contains('animate-fade-up') && !el.classList.contains('animate-slide-right')) {
      el.style.opacity = '0';
      el.style.transform = 'translateY(30px)';
      el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
      el.addEventListener('transitionend', () => {
        el.style.opacity = '';
        el.style.transform = '';
        el.style.transition = '';
      }, { once: true });

      // Override in-view class for these
      const origClass = observer.observe(el);
      const patchedObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const parent = entry.target.parentElement.children;
            const idx = [...parent].indexOf(entry.target);
            setTimeout(() => {
              entry.target.style.opacity = '1';
              entry.target.style.transform = 'translateY(0)';
            }, idx * 80);
            patchedObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
      patchedObserver.observe(el);
    } else {
      observer.observe(el);
    }
  });
})();

// ── Smooth Active Nav Link ────────────────────────────────────
(function initActiveNav() {
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-link');

  if (!sections.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = entry.target.getAttribute('id');
        navLinks.forEach(link => {
          const active = link.getAttribute('href') === `#${id}`;
          link.style.color = active ? 'var(--clr-cream)' : '';
        });
      }
    });
  }, { threshold: 0.3 });

  sections.forEach(s => observer.observe(s));
})();

// ── Parallax Orbs on Mouse Move ───────────────────────────────
(function initMouseParallax() {
  const orbs = document.querySelectorAll('.orb');
  if (!orbs.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let ticking = false;
  document.addEventListener('mousemove', (e) => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const cx = (e.clientX / window.innerWidth - 0.5) * 2;
      const cy = (e.clientY / window.innerHeight - 0.5) * 2;
      orbs.forEach((orb, i) => {
        const strength = (i + 1) * 12;
        orb.style.transform = `translate(${cx * strength}px, ${cy * strength}px)`;
      });
      ticking = false;
    });
  });
})();

// ── Gallery Lightbox ──────────────────────────────────────────
(function initLightbox() {
  const items = document.querySelectorAll('.gallery-item');
  if (!items.length) return;

  // Create lightbox element
  const lightbox = document.createElement('div');
  lightbox.setAttribute('role', 'dialog');
  lightbox.setAttribute('aria-modal', 'true');
  lightbox.setAttribute('aria-label', 'Image lightbox');
  lightbox.style.cssText = `
    position: fixed; inset: 0; z-index: 9998;
    background: rgba(10,4,2,0.95);
    backdrop-filter: blur(20px);
    display: none; align-items: center; justify-content: center;
    cursor: zoom-out;
  `;

  const lbImg = document.createElement('img');
  lbImg.style.cssText = `
    max-width: 90vw; max-height: 90vh;
    border-radius: 12px;
    box-shadow: 0 20px 80px rgba(0,0,0,0.8);
    transition: transform 0.3s ease;
    cursor: default;
  `;

  const closeBtn = document.createElement('button');
  closeBtn.innerHTML = '✕';
  closeBtn.setAttribute('aria-label', 'Close lightbox');
  closeBtn.style.cssText = `
    position: absolute; top: 20px; right: 24px;
    background: rgba(255,220,160,0.1); border: 1px solid rgba(255,220,160,0.3);
    color: #f0dfc0; font-size: 1.2rem; width: 44px; height: 44px;
    border-radius: 50%; cursor: pointer; backdrop-filter: blur(10px);
    transition: background 0.2s;
  `;
  closeBtn.addEventListener('mouseenter', () => { closeBtn.style.background = 'rgba(255,220,160,0.2)'; });
  closeBtn.addEventListener('mouseleave', () => { closeBtn.style.background = 'rgba(255,220,160,0.1)'; });

  lightbox.appendChild(lbImg);
  lightbox.appendChild(closeBtn);
  document.body.appendChild(lightbox);

  const open = (src, alt) => {
    lbImg.src = src;
    lbImg.alt = alt;
    lightbox.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    setTimeout(() => { lbImg.style.transform = 'scale(1)'; }, 10);
  };

  const close = () => {
    lightbox.style.display = 'none';
    document.body.style.overflow = '';
    lbImg.src = '';
  };

  items.forEach(item => {
    item.addEventListener('click', () => {
      const img = item.querySelector('img');
      if (img) open(img.src, img.alt);
    });
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const img = item.querySelector('img');
        if (img) open(img.src, img.alt);
      }
    });
  });

  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) close();
  });
  closeBtn.addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lightbox.style.display !== 'none') close();
  });
})();

// ── Contact Form ──────────────────────────────────────────────
(function initContactForm() {
  const form = document.getElementById('orderForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('.btn-submit');
    const name = form.querySelector('#name').value.trim();
    const phone = form.querySelector('#phone') ? form.querySelector('#phone').value.trim() : '';
    const sweet = form.querySelector('#sweet') ? form.querySelector('#sweet').value.trim() : '';
    const message = form.querySelector('#message') ? form.querySelector('#message').value.trim() : '';

    // Animate button
    btn.disabled = true;
    const btnSpan = btn.querySelector('span') || btn;
    const originalText = btnSpan.textContent;
    btnSpan.textContent = 'Sending...';

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, sweet, message })
      });
      const data = await res.json();
      
      if (res.ok) {
        showToast(data.message || `🌿 Thank you, ${name}! Leila will be in touch soon.`);
        form.reset();
      } else {
        showToast(`⚠ Error: ${data.error || 'Failed to send'}`);
      }
    } catch (err) {
      showToast('⚠ Error: Could not connect to server.');
      console.error(err);
    } finally {
      btn.disabled = false;
      btnSpan.textContent = originalText;
    }
  });
})();

// ── Toast Notification ────────────────────────────────────────
function showToast(message) {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 4000);
}

// ── Ingredient Chips Hover Effect ─────────────────────────────
(function initIngredientChips() {
  const chips = document.querySelectorAll('.ingredient-chip');
  chips.forEach(chip => {
    chip.addEventListener('mouseenter', () => {
      chip.style.boxShadow = '0 0 20px rgba(201,162,39,0.3)';
    });
    chip.addEventListener('mouseleave', () => {
      chip.style.boxShadow = '';
    });
  });
})();

// ── Floating Pistachio Animation on hero ─────────────────────
(function initHeroFloaters() {
  const hero = document.querySelector('.hero-content');
  if (!hero || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const emojis = ['🌿', '✨', '🌸', '🍯'];
  const TOTAL = 6;

  for (let i = 0; i < TOTAL; i++) {
    const floater = document.createElement('div');
    floater.textContent = emojis[i % emojis.length];
    floater.style.cssText = `
      position: absolute;
      font-size: ${Math.random() * 14 + 16}px;
      left: ${Math.random() * 90 + 5}%;
      top: ${Math.random() * 70 + 10}%;
      opacity: 0.15;
      pointer-events: none;
      animation: floaterAnim ${Math.random() * 6 + 8}s ease-in-out infinite;
      animation-delay: ${Math.random() * 5}s;
      z-index: 1;
    `;
    hero.appendChild(floater);
  }

  // Inject keyframes if not already present
  if (!document.getElementById('floaterKeyframes')) {
    const style = document.createElement('style');
    style.id = 'floaterKeyframes';
    style.textContent = `
      @keyframes floaterAnim {
        0%, 100% { transform: translateY(0) rotate(0deg); opacity: 0.15; }
        50% { transform: translateY(-20px) rotate(15deg); opacity: 0.3; }
      }
    `;
    document.head.appendChild(style);
  }
})();
