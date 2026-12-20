/* Design atlas prototype: the interface language switch, and the picker and filters of the
   browse pages. Plain script; nothing is fetched, everything it shows or hides is already
   in the page, so it works opened from disk. Without it every section and card is shown. */
(function () {
  'use strict';

  var root = document.documentElement;
  var KEY = 'atlas-ui';

  var COUNT = {
    designs: {
      zh: function (n) { return '顯示 ' + n + ' 份教案'; },
      en: function (n) { return 'Showing ' + n + (n === 1 ? ' design' : ' designs'); }
    },
    passages: {
      zh: function (n, m) { return '顯示 ' + n + ' 段，來自 ' + m + ' 份教案'; },
      en: function (n, m) {
        return 'Showing ' + n + (n === 1 ? ' passage' : ' passages') + ' from ' + m + (m === 1 ? ' design' : ' designs');
      }
    },
    subtasks: {
      zh: function (n, m) { return '顯示 ' + n + ' 個子任務，來自 ' + m + ' 份教案'; },
      en: function (n, m) {
        return 'Showing ' + n + (n === 1 ? ' subtask' : ' subtasks') + ' from ' + m + (m === 1 ? ' design' : ' designs');
      }
    }
  };

  function each(list, fn) { for (var i = 0; i < list.length; i++) fn(list[i], i); }
  function current() { return root.getAttribute('data-ui') === 'en' ? 'en' : 'zh'; }

  /* ---------- language */

  function applyLanguage(l) {
    root.setAttribute('data-ui', l);
    root.setAttribute('lang', l === 'en' ? 'en' : 'zh-Hant');
    each(document.querySelectorAll('[data-zh][data-en]'), function (el) {
      el.textContent = el.getAttribute('data-' + l);
    });
    each(document.querySelectorAll('[data-label-zh][data-label-en]'), function (el) {
      el.setAttribute('aria-label', el.getAttribute('data-label-' + l));
    });
    var btn = document.getElementById('lang-toggle');
    if (btn) {
      btn.textContent = l === 'en' ? '中文' : 'English';
      btn.setAttribute('lang', l === 'en' ? 'zh-Hant' : 'en');
    }
  }

  /* ---------- browsing */

  var form = document.querySelector('form.filters');
  var sections = document.querySelectorAll('[data-section]');
  var links = document.querySelectorAll('a[data-section-link]');
  var cards = document.querySelectorAll('.card');

  var shown = null;  // the section on screen; other hashes (the skip link's #main) leave it be

  function sectionNamed(hash) {
    var id = decodeURIComponent(hash.replace(/^#/, ''));
    for (var i = 0; i < sections.length; i++) if (sections[i].id === id) return sections[i];
    return null;
  }

  function activeSection() {
    if (!sections.length) return null;
    return sectionNamed(location.hash) || shown || sections[0];
  }

  function matches(card) {
    if (!form) return true;
    var selects = form.querySelectorAll('select[data-filter]');
    for (var i = 0; i < selects.length; i++) {
      var want = selects[i].value;
      if (!want) continue;
      var have = (card.getAttribute('data-' + selects[i].getAttribute('data-filter')) || '').split('|');
      if (have.indexOf(want) === -1) return false;
    }
    return true;
  }

  function updateCount() {
    if (!form) return;
    var scope = activeSection() || document;
    var n = 0, m = 0, seen = {};
    each(scope.querySelectorAll('.card'), function (card) {
      if (card.hidden) return;
      n += parseInt(card.getAttribute('data-count') || '1', 10);  // a card may hold several passages or subtasks
      var d = card.getAttribute('data-design');
      if (!seen[d]) { seen[d] = true; m++; }
    });
    var unit = COUNT[form.getAttribute('data-unit')] || COUNT.designs;
    var out = form.querySelector('.count');
    out.querySelector('.ui-zh').textContent = unit.zh(n, m);
    out.querySelector('.ui-en').textContent = unit.en(n, m);
  }

  function applyFilters() {
    each(cards, function (card) { card.hidden = !matches(card); });
    var scopes = sections.length ? sections : [document.querySelector('main')];
    each(scopes, function (scope) {
      var none = scope.querySelector('.none-match');
      if (!none) return;
      var all = scope.querySelectorAll('.card'), shown = 0;
      each(all, function (card) { if (!card.hidden) shown++; });
      none.hidden = !(all.length && !shown);
    });
    updateCount();
  }

  function showSection(moveFocus) {
    var active = activeSection();
    shown = active;
    each(sections, function (s) { s.hidden = s !== active; });
    // a section with nothing to filter (P10–P12 today) shows no filters and no "0 of 0" count
    if (form) form.hidden = !(active && active.querySelector('.card'));
    each(links, function (a) {
      if (active && a.getAttribute('href') === '#' + active.id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    if (moveFocus && active) active.focus();
    updateCount();
  }

  /* ---------- start */

  var toggle = document.getElementById('lang-toggle');
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener('click', function () {
      var next = current() === 'en' ? 'zh' : 'en';
      try { localStorage.setItem(KEY, next); } catch (e) { /* storage may be refused for file:// pages */ }
      applyLanguage(next);
    });
  }
  applyLanguage(current());

  if (form) {
    form.hidden = false;
    form.addEventListener('change', applyFilters);
    form.addEventListener('reset', function () { setTimeout(applyFilters, 0); });
  }
  if (sections.length) {
    window.addEventListener('hashchange', function () {
      // no hash (Back to the bare page) means the first section; a hash naming
      // another element (the skip link's #main) leaves the section on screen
      if (!location.hash) { shown = null; showSection(true); }
      else if (sectionNamed(location.hash)) showSection(true);
    });
    showSection(false);
  }
  applyFilters();
})();
