(function () {
  // Single launch-state constant for App Store CTA badges across all pages.
  var APP_STORE_LAUNCHED = true;
  var APP_STORE_URL = 'https://apps.apple.com/app/meshngr/id6846440189';

  document.querySelectorAll('[data-appstore-cta]').forEach(function (el) {
    var lang = document.documentElement.lang;
    var labels = {
      da: ['Hent i App Store', 'Kommer snart i App Store'],
      de: ['Im App Store laden', 'Bald im App Store'],
      en: ['Download on the App Store', 'Coming soon to the App Store'],
    };
    var pair = labels[lang] || labels.en;
    el.setAttribute('href', APP_STORE_URL);
    var labelEl = el.querySelector('[data-appstore-label]');
    if (labelEl) {
      labelEl.textContent = APP_STORE_LAUNCHED ? pair[0] : pair[1];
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

// Public support board: open bug + feature issues from meshngr/meshngr-web only.
// Never fetch the private meshngr-app repo. Optional ?demo=1 uses local sample data.
(function () {
  var board = document.querySelector('[data-support-board]');
  if (!board) return;

  var docLang = document.documentElement.lang;
  var boardLang = docLang === 'da' || docLang === 'de' ? docLang : 'en';
  var copy =
    boardLang === 'de'
      ? {
          loading: 'Offene Einträge werden geladen…',
          empty: 'Derzeit gibt es keine offenen Fehler oder Wünsche.',
          error: 'Die Liste der offenen Einträge konnte gerade nicht geladen werden.',
          bug: 'Fehler',
          feature: 'Wunsch',
        }
      : boardLang === 'da'
      ? {
          loading: 'Henter åbne sager…',
          empty: 'Der er ingen åbne fejl eller ønsker lige nu.',
          error: 'Listen over åbne sager kunne ikke hentes lige nu.',
          bug: 'Fejl',
          feature: 'Ønske',
        }
      : {
          loading: 'Loading open issues…',
          empty: 'There are no open bugs or feature requests right now.',
          error: 'Could not load the open issues list right now.',
          bug: 'Bug',
          feature: 'Feature',
        };

  function setBoardMessage(text, state) {
    board.innerHTML = '';
    var p = document.createElement('p');
    p.className = 'support-board-status' + (state ? ' support-board-status--' + state : '');
    p.textContent = text;
    board.appendChild(p);
  }

  function labelNames(issue) {
    return (issue.labels || []).map(function (label) {
      return typeof label === 'string' ? label : label.name;
    });
  }

  function issueKind(issue) {
    var names = labelNames(issue);
    if (names.indexOf('bug') !== -1) return 'bug';
    if (names.indexOf('feature') !== -1) return 'feature';
    return null;
  }

  function renderIssues(issues) {
    var filtered = issues.filter(function (issue) {
      return !issue.pull_request && issue.state === 'open' && issueKind(issue);
    });
    if (!filtered.length) {
      setBoardMessage(copy.empty, 'empty');
      return;
    }
    filtered.sort(function (a, b) {
      return String(b.updated_at || '').localeCompare(String(a.updated_at || ''));
    });
    board.innerHTML = '';
    var list = document.createElement('ul');
    list.className = 'support-board-list';
    filtered.forEach(function (issue) {
      var kind = issueKind(issue);
      var li = document.createElement('li');
      li.className = 'support-board-item support-board-item--' + kind;
      var link = document.createElement('a');
      link.className = 'support-board-row';
      link.href = issue.html_url;
      link.target = '_blank';
      link.rel = 'noopener';
      var badge = document.createElement('span');
      badge.className = 'support-board-kind';
      badge.textContent = copy[kind];
      var title = document.createElement('span');
      title.className = 'support-board-title';
      title.textContent = issue.title;
      link.appendChild(badge);
      link.appendChild(title);
      li.appendChild(link);
      list.appendChild(li);
    });
    board.appendChild(list);
  }

  setBoardMessage(copy.loading, 'loading');

  var demo =
    typeof URLSearchParams !== 'undefined' &&
    new URLSearchParams(window.location.search).get('demo') === '1';

  if (demo) {
    renderIssues([
      {
        title: 'Sample bug: map pin stays after disconnect',
        html_url: 'https://github.com/meshngr/meshngr-web/issues',
        state: 'open',
        updated_at: '2026-12-16T12:00:00Z',
        labels: [{ name: 'bug' }],
      },
      {
        title: 'Sample feature: export chat as text',
        html_url: 'https://github.com/meshngr/meshngr-web/issues',
        state: 'open',
        updated_at: '2026-12-15T12:00:00Z',
        labels: [{ name: 'feature' }],
      },
    ]);
    return;
  }

  var base =
    'https://api.github.com/repos/meshngr/meshngr-web/issues?state=open&per_page=100&labels=';

  Promise.all([
    fetch(base + 'bug').then(function (res) {
      if (!res.ok) throw new Error('github ' + res.status);
      return res.json();
    }),
    fetch(base + 'feature').then(function (res) {
      if (!res.ok) throw new Error('github ' + res.status);
      return res.json();
    }),
  ])
    .then(function (parts) {
      var byNumber = {};
      parts.forEach(function (batch) {
        (batch || []).forEach(function (issue) {
          byNumber[issue.number] = issue;
        });
      });
      renderIssues(
        Object.keys(byNumber).map(function (key) {
          return byNumber[key];
        }),
      );
    })
    .catch(function () {
      setBoardMessage(copy.error, 'error');
    });
})();

// Public roadmap: reads /assets/roadmap.json, synced by a GitHub Action from the
// app backlog (public-safe fields only). No GitHub API calls from the browser.
(function () {
  var board = document.querySelector('[data-roadmap-board]');
  if (!board) return;
  var docLang = document.documentElement.lang;
  var lang = docLang === 'da' || docLang === 'de' ? docLang : 'en';
  var copy = {
    en: { loading: 'Loading roadmap…', empty: 'Nothing on the roadmap right now.', error: 'Could not load the roadmap right now.',
      epics: 'Platforms & major initiatives', planned: 'Planned features', shipped: 'Recently shipped',
      Epic: 'Platform', Feature: 'Feature', Bug: 'Fix', Task: 'Task', done: 'Shipped', updated: 'Updated' },
    da: { loading: 'Henter køreplan…', empty: 'Der er intet på køreplanen lige nu.', error: 'Køreplanen kunne ikke hentes lige nu.',
      epics: 'Platforme og større tiltag', planned: 'Planlagte funktioner', shipped: 'For nylig udgivet',
      Epic: 'Platform', Feature: 'Funktion', Bug: 'Rettelse', Task: 'Opgave', done: 'Udgivet', updated: 'Opdateret' },
    de: { loading: 'Roadmap wird geladen…', empty: 'Derzeit steht nichts auf der Roadmap.', error: 'Die Roadmap konnte gerade nicht geladen werden.',
      epics: 'Plattformen & größere Vorhaben', planned: 'Geplante Funktionen', shipped: 'Kürzlich veröffentlicht',
      Epic: 'Plattform', Feature: 'Funktion', Bug: 'Fehlerbehebung', Task: 'Aufgabe', done: 'Fertig', updated: 'Aktualisiert' }
  }[lang];

  function msg(text, state) {
    board.innerHTML = '';
    var p = document.createElement('p');
    p.className = 'support-board-status support-board-status--' + state;
    p.textContent = text;
    board.appendChild(p);
  }

  function group(heading, items, kindFor) {
    if (!items.length) return;
    var h = document.createElement('h3');
    h.className = 'roadmap-group-title';
    h.textContent = heading;
    board.appendChild(h);
    var list = document.createElement('ul');
    list.className = 'support-board-list';
    items.forEach(function (item) {
      var li = document.createElement('li');
      li.className = 'support-board-item roadmap-item' + (item.state === 'closed' ? ' roadmap-item--done' : '');
      var row = document.createElement('div');
      row.className = 'support-board-row roadmap-row';
      var badge = document.createElement('span');
      badge.className = 'support-board-kind';
      badge.textContent = kindFor(item);
      var title = document.createElement('span');
      title.className = 'support-board-title roadmap-title';
      title.textContent = item.title;
      row.appendChild(badge);
      row.appendChild(title);
      li.appendChild(row);
      list.appendChild(li);
    });
    board.appendChild(list);
  }

  msg(copy.loading, 'loading');
  fetch('/assets/roadmap.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      var items = (data && data.items) || [];
      if (!items.length) { msg(copy.empty, 'empty'); return; }
      var kind = function (i) { return copy[i.type] || copy.Feature; };
      board.innerHTML = '';
      group(copy.epics, items.filter(function (i) { return i.type === 'Epic' && i.state === 'open'; }), kind);
      group(copy.planned, items.filter(function (i) { return i.type !== 'Epic' && i.state === 'open'; }), kind);
      group(copy.shipped, items.filter(function (i) { return i.state === 'closed'; }), function () { return copy.done; });
      if (data.updated_at) {
        var d = new Date(data.updated_at);
        if (!isNaN(d)) {
          var p = document.createElement('p');
          p.className = 'roadmap-updated';
          p.textContent = copy.updated + ' ' + d.toLocaleDateString(lang === 'da' ? 'da-DK' : lang === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
          board.appendChild(p);
        }
      }
    })
    .catch(function () { msg(copy.error, 'error'); });
})();
