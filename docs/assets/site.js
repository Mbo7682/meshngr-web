(function () {
  // Single launch-state constant for App Store CTA badges across all pages.
  var APP_STORE_LAUNCHED = false;
  var APP_STORE_URL = 'https://apps.apple.com/app/id6846440189';

  document.querySelectorAll('[data-appstore-cta]').forEach(function (el) {
    var lang = document.documentElement.lang === 'da' ? 'da' : 'en';
    el.setAttribute('href', APP_STORE_URL);
    var labelEl = el.querySelector('[data-appstore-label]');
    if (labelEl) {
      if (APP_STORE_LAUNCHED) {
        labelEl.textContent = lang === 'da' ? 'Hent i App Store' : 'Download on the App Store';
      } else {
        labelEl.textContent =
          lang === 'da' ? 'Kommer snart i App Store' : 'Coming soon to the App Store';
      }
    }
  });

  // Accessible mobile menu disclosure (<640px)
  document.querySelectorAll('[data-menu-toggle]').forEach(function (btn) {
    var targetId = btn.getAttribute('aria-controls');
    var panel = targetId ? document.getElementById(targetId) : null;
    if (!panel) return;
    btn.addEventListener('click', function () {
      var expanded = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!expanded));
      panel.classList.toggle('is-open', !expanded);
    });
  });

  // Keyboard Left/Right support on horizontal phone gallery
  document.querySelectorAll('[data-gallery-wrap] .gallery').forEach(function (track) {
    track.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowRight') { ev.preventDefault(); track.scrollBy({ left: 262, behavior: 'smooth' }); }
      if (ev.key === 'ArrowLeft') { ev.preventDefault(); track.scrollBy({ left: -262, behavior: 'smooth' }); }
    });
  });

  var reduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Map Story animation: one-shot play once on scroll into view (stays on final wide frame);
  // static final 1:1 square frame under prefers-reduced-motion.
  document.querySelectorAll('[data-map-story]').forEach(function (card) {
    if (reduced || !('IntersectionObserver' in window)) {
      card.classList.add('is-static');
      return;
    }
    var storyIo = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            card.classList.add('is-playing');
            storyIo.unobserve(card);
          }
        });
      },
      { threshold: 0.25 },
    );
    storyIo.observe(card);
  });

  // Progressive-enhancement scroll reveal: content is visible by default.
  // Only hide below-the-fold sections when JS runs, with generous rootMargin + 1.5s failsafe.
  var revealEls = Array.from(document.querySelectorAll('.reveal'));
  if (reduced || !('IntersectionObserver' in window) || !revealEls.length) {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
    return;
  }
  document.documentElement.classList.add('js-reveal');
  var vh = window.innerHeight || 800;
  revealEls.forEach(function (el) {
    if (el.getBoundingClientRect().top < vh * 1.15) {
      el.classList.add('is-visible');
    }
  });
  var io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.01, rootMargin: '0px 0px 120px 0px' },
  );
  revealEls.forEach(function (el) {
    if (!el.classList.contains('is-visible')) io.observe(el);
  });
  setTimeout(function () {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  }, 1500);
})();
