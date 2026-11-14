/* pages.js — script unificato per tutte le pagine */
document.addEventListener('DOMContentLoaded', () => {

  const nav = document.getElementById('navbar');
  const toggle = document.getElementById('navToggle');
  const menu = document.getElementById('navMenu');

  if (nav) {
    window.addEventListener('scroll', () => {
      nav.classList.toggle('scrolled', window.scrollY > 20);
    }, { passive: true });
  }

  if (toggle && menu) {
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'navMenu');

    const setExpanded = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
    };

    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = menu.classList.toggle('open');
      setExpanded(isOpen);
    });

    menu.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        menu.classList.remove('open');
        setExpanded(false);
      });
    });

    document.addEventListener('click', (e) => {
      if (menu.classList.contains('open') && !menu.contains(e.target) && e.target !== toggle) {
        menu.classList.remove('open');
        setExpanded(false);
      }
    });
  }

  const progressBar = document.getElementById('read-progress') || (() => {
    const bar = document.createElement('div');
    bar.id = 'read-progress';
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', 'Progresso lettura');
    document.body.appendChild(bar);
    return bar;
  })();

  const updateProgress = () => {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
    progressBar.style.transform = `scaleX(${Math.min(progress, 100) / 100})`;
  };
  window.addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();

  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', e => {
      const id = anchor.getAttribute('href').slice(1);
      if (!id) return;
      const target = document.getElementById(id);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (menu) {
          menu.classList.remove('open');
          if (toggle) toggle.setAttribute('aria-expanded', 'false');
        }
      }
    });
  });

  document.querySelectorAll('a[href*="index.html#"]').forEach(anchor => {
    anchor.addEventListener('click', e => {
      const href = anchor.getAttribute('href');
      const id = href.split('#')[1];
      if (!id) return;
      const currentIndex = window.location.pathname.endsWith('index.html') || window.location.pathname.endsWith('/');
      const target = document.getElementById(id);
      if (currentIndex && target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (menu) {
          menu.classList.remove('open');
          if (toggle) toggle.setAttribute('aria-expanded', 'false');
        }
      }
    });
  });

  const fadeObs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        fadeObs.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.fade-up, .fi').forEach(el => fadeObs.observe(el));

  const hero = document.getElementById('hero');
  if (hero) {
    const heroContent = hero.querySelector('.hero-content');
    if (heroContent) {
      window.addEventListener('scroll', () => {
        const scrolled = window.pageYOffset;
        if (scrolled < window.innerHeight) {
          heroContent.style.transform = `translateY(${scrolled * 0.15}px)`;
          heroContent.style.opacity = 1 - (scrolled / (window.innerHeight * 1.2));
        }
      }, { passive: true });
    }
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const formatItalianDate = (value) => {
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date)) return null;
    const formatted = new Intl.DateTimeFormat('it-IT', {
      day: 'numeric', month: 'long', year: 'numeric'
    }).format(date);
    return formatted.replace(/\b([a-zàèéìòù])/g, s => s.toUpperCase());
  };

  document.querySelectorAll('.event-list').forEach(list => {
    const items = Array.from(list.querySelectorAll('.event-item[data-event-date]'));
    items.sort((a, b) => {
      const dateA = new Date(`${a.dataset.eventDate}T23:59:59`);
      const dateB = new Date(`${b.dataset.eventDate}T23:59:59`);
      return dateB - dateA;
    });
    items.forEach(item => list.appendChild(item));

    const formattedDates = items
      .map(item => formatItalianDate(item.dataset.eventDate))
      .filter(Boolean);

    const globalDateSummary = document.querySelector('.article-meta .blog-date-s');
    if (globalDateSummary && formattedDates.length) {
      globalDateSummary.textContent = formattedDates.join(' / ');
    }

    items.forEach(item => {
      const dateValue = item.dataset.eventDate;
      if (!dateValue) return;

      const eventDate = new Date(`${dateValue}T23:59:59`);
      const dateLabel = formatItalianDate(dateValue);
      const h3 = item.querySelector('h3');
      if (h3 && dateLabel) {
        const parts = h3.textContent.split('—');
        const right = parts.slice(1).join('—').trim();
        h3.innerHTML = `${dateLabel} — ${right} <span class="event-status"></span>`;
      }

      const statusEl = item.querySelector('.event-status');
      if (!statusEl) return;

      if (eventDate < today) {
        statusEl.textContent = 'Passato';
        statusEl.classList.add('past');
        statusEl.classList.remove('upcoming');
        item.classList.add('past');
        item.classList.remove('upcoming');
      } else {
        statusEl.textContent = 'In arrivo prossimamente';
        statusEl.classList.remove('past');
        statusEl.classList.add('upcoming');
        item.classList.remove('past');
        item.classList.add('upcoming');
      }
    });
  });

  const counterObs = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el  = entry.target;
        const end = parseInt(el.dataset.count, 10);
        let current = 0;
        const step = end / (1200 / 16);
        const tick = () => {
          current += step;
          if (current < end) { el.textContent = Math.floor(current); requestAnimationFrame(tick); }
          else { el.textContent = end; }
        };
        tick();
        counterObs.unobserve(el);
      }
    });
  }, { threshold: 0.5 });
  document.querySelectorAll('[data-count]').forEach(el => counterObs.observe(el));

  document.querySelectorAll('.pf-copy, .foot-copy').forEach(el => {
    el.textContent = el.textContent.replace(/© \d{4}/, `© ${new Date().getFullYear()}`);
  });

});
