// Sonargaon BD \u2014 app logic. Offline, localStorage only, no network.
(function () {
  'use strict';
  var D = window.SonargaonData;
  var KEY = 'sonargaon-bd-v1';

  var state = load();
  var lang = state.lang || 'en';
  var eraFilter = 'all';
  var catFilter = 'all';
  var placeQuery = '';
  var glossaryQuery = '';
  var detailId = null;
  var quizOrder = [], quizIdx = 0, quizScore = 0, quizRunning = false, quizAnswered = false;

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return freshState();
      var s = JSON.parse(raw);
      var notes = {};
      if (s.notes && typeof s.notes === 'object') {
        Object.keys(s.notes).forEach(function (k) {
          if (D.placeById(k) && D.validNote(s.notes[k])) notes[k] = s.notes[k];
        });
      }
      return {
        lang: s.lang === 'bn' ? 'bn' : 'en',
        favourites: Array.isArray(s.favourites) ? s.favourites.filter(D.validFavId) : [],
        notes: notes,
        ticks: Array.isArray(s.ticks) ? s.ticks.filter(function (id) { return D.itineraryById(id) !== null; }) : [],
        quizBest: typeof s.quizBest === 'number' ? Math.max(0, Math.min(D.QUIZ.length, s.quizBest)) : 0,
      };
    } catch (e) { return freshState(); }
  }
  function freshState() {
    return { lang: 'en', favourites: [], notes: {}, ticks: [], quizBest: 0 };
  }
  function save() {
    state.lang = lang;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full/blocked */ }
  }

  function t(key) { return D.I18N[lang][key]; }
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function L(item) { return lang === 'bn' ? item.bn : item.en; }
  function fmt(n) { return D.fmtNum(n, lang); }
  function fmtD(n) { return D.fmtDec(n, lang); }
  function isFav(id) { return state.favourites.indexOf(id) !== -1; }
  function starBtn(id) {
    var on = isFav(id);
    return '<button class="star" type="button" data-fav="' + esc(id) + '" aria-label="' + esc(t('save')) + '">' + (on ? '\u2605' : '\u2606') + '</button>';
  }
  function eraLabel(era) {
    var map = {
      ancient: { en: 'Ancient & Hindu', bn: '\u09aa\u09cd\u09b0\u09be\u099a\u09c0\u09a8 \u0993 \u09b9\u09bf\u09a8\u09cd\u09a6\u09c1 \u09af\u09c1\u0997' },
      sultanate: { en: 'Sultanate', bn: '\u09b8\u09c1\u09b2\u09a4\u09be\u09a8\u09bf \u09af\u09c1\u0997' },
      baro: { en: 'Baro-Bhuiyan', bn: '\u09ac\u09be\u09b0\u09cb \u09ad\u09c2\u0981\u0987\u09af\u09bc\u09be' },
      mughal: { en: 'Mughal', bn: '\u09ae\u09c1\u0998\u09b2 \u09af\u09c1\u0997' },
      colonial: { en: 'Colonial', bn: '\u0994\u09aa\u09a8\u09bf\u09ac\u09c7\u09b6\u09bf\u0995 \u09af\u09c1\u0997' },
      modern: { en: 'Modern', bn: '\u0986\u09a7\u09c1\u09a8\u09bf\u0995 \u09af\u09c1\u0997' },
    };
    return L(map[era] || { en: era, bn: era });
  }
  function catLabel(cat) {
    var map = {
      street: { en: 'Street', bn: '\u09b0\u09be\u09b8\u09cd\u09a4\u09be' },
      museum: { en: 'Museum', bn: '\u099c\u09be\u09a6\u09c1\u0998\u09b0' },
      mosque: { en: 'Mosque', bn: '\u09ae\u09b8\u099c\u09bf\u09a6' },
      tomb: { en: 'Tomb', bn: '\u09b8\u09ae\u09be\u09a7\u09bf' },
      fort: { en: 'Fort', bn: '\u09a6\u09c1\u09b0\u09cd\u0997' },
      bridge: { en: 'Bridge', bn: '\u09b8\u09c7\u09a4\u09c1' },
      house: { en: 'House', bn: '\u09ac\u09be\u09a1\u09bc\u09bf' },
      craft: { en: 'Craft', bn: '\u0995\u09be\u09b0\u09c1\u09b6\u09bf\u09b2\u09cd\u09aa' },
    };
    return L(map[cat] || { en: cat, bn: cat });
  }
  function yearLabel(ev) {
    if (ev.yearLabel) return lang === 'bn' ? ev.bnYearLabel : ev.yearLabel;
    return fmt(ev.year);
  }

  function applyI18n() {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph')));
    });
    $('langBtn').textContent = lang === 'bn' ? 'English' : '\u09ac\u09be\u0982\u09b2\u09be';
    document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
  }

  function renderOverview() {
    var days = D.daysSince(new Date(), D.FACTS.museumFoundedYear, D.FACTS.museumFoundedMonth, D.FACTS.museumFoundedDay);
    $('ageCard').innerHTML = '<h2>' + esc(t('museumAgeH')) + '</h2>'
      + '<p class="big">' + esc(fmt(days)) + '</p>'
      + '<p>' + esc(t('museumAgeText')) + '</p>';
    $('atGlanceText').textContent = t('atGlance');
    var cards = [
      { v: fmt(D.FACTS.distanceKm) + (lang === 'bn' ? ' \u0995\u09bf\u09ae\u09bf' : ' km'), l: lang === 'bn' ? '\u09a2\u09be\u0995\u09be \u09a5\u09c7\u0995\u09c7 \u09a6\u0995\u09cd\u09b7\u09bf\u09a3-\u09aa\u09c2\u09b0\u09cd\u09ac\u09c7' : 'south-east of Dhaka' },
      { v: fmt(D.FACTS.sultanateStart) + '\u2013' + fmt(D.FACTS.sultanateEnd), l: lang === 'bn' ? '\u09aa\u09cd\u09b0\u09a5\u09ae \u09b8\u09cd\u09ac\u09be\u09a7\u09c0\u09a8 \u09b8\u09c1\u09b2\u09a4\u09be\u09a8\u09bf' : 'first independent sultanate' },
      { v: fmt(D.FACTS.panamHouses), l: lang === 'bn' ? '\u09aa\u09be\u09a8\u09be\u09ae \u09a8\u0997\u09b0\u09c7\u09b0 \u09ac\u09be\u09a1\u09bc\u09bf' : 'houses on Panam Nagar' },
      { v: '~' + fmt(D.FACTS.panamStreetM) + (lang === 'bn' ? ' \u09ae\u09bf' : ' m'), l: lang === 'bn' ? '\u09aa\u09be\u09a8\u09be\u09ae \u09a8\u0997\u09b0\u09c7\u09b0 \u09b0\u09be\u09b8\u09cd\u09a4\u09be\u09b0 \u09a6\u09c8\u09b0\u09cd\u0998\u09cd\u09af' : 'Panam Nagar street length' },
      { v: fmt(D.FACTS.goaldiYear), l: lang === 'bn' ? '\u0997\u09cb\u09af\u09bc\u09be\u09b2\u09a6\u09c0 \u09ae\u09b8\u099c\u09bf\u09a6\u09c7\u09b0 \u09b6\u09bf\u09b2\u09be\u09b2\u09bf\u09aa\u09bf' : 'Goaldi Mosque inscription' },
      { v: fmtD(D.FACTS.sonakandaLengthM) + ' \u00d7 ' + fmtD(D.FACTS.sonakandaWidthM) + (lang === 'bn' ? ' \u09ae\u09bf' : ' m'), l: lang === 'bn' ? '\u09b8\u09cb\u09a8\u09be\u0995\u09be\u09a8\u09cd\u09a6\u09be \u09a6\u09c1\u09b0\u09cd\u0997\u09c7\u09b0 \u0986\u0995\u09be\u09b0' : 'Sonakanda Fort size' },
    ];
    var html = '';
    cards.forEach(function (c) {
      html += '<div class="card"><p class="big">' + esc(c.v) + '</p><p>' + esc(c.l) + '</p></div>';
    });
    $('factCards').innerHTML = html;
    var stats = [
      { v: fmt(D.FACTS.distanceKm) + (lang === 'bn' ? ' \u0995\u09bf\u09ae\u09bf' : ' km'), l: lang === 'bn' ? '\u09a2\u09be\u0995\u09be \u09a5\u09c7\u0995\u09c7' : 'from Dhaka' },
      { v: fmt(D.FACTS.panamHouses), l: lang === 'bn' ? '\u09aa\u09be\u09a8\u09be\u09ae \u09a8\u0997\u09b0\u09c7\u09b0 \u09ac\u09be\u09a1\u09bc\u09bf' : 'Panam houses' },
      { v: fmt(D.FACTS.sultanateStart), l: lang === 'bn' ? '\u09b8\u09c1\u09b2\u09a4\u09be\u09a8\u09bf \u09aa\u09cd\u09b0\u09a4\u09bf\u09b7\u09cd\u09a0\u09be' : 'sultanate founded' },
      { v: fmt(days), l: lang === 'bn' ? '\u099c\u09be\u09a6\u09c1\u0998\u09b0\u09c7\u09b0 \u09a6\u09bf\u09a8' : 'museum days' },
    ];
    var sh = '';
    stats.forEach(function (s) {
      sh += '<div class="stat"><b>' + esc(s.v) + '</b><span>' + esc(s.l) + '</span></div>';
    });
    $('factGrid').innerHTML = sh;
  }

  function renderTimeline() {
    $('timelineNote').textContent = t('timelineNote');
    var eras = ['all', 'ancient', 'sultanate', 'baro', 'mughal', 'colonial', 'modern'];
    var fh = '';
    eras.forEach(function (e) {
      var label = e === 'all' ? (lang === 'bn' ? '\u09b8\u09ac' : 'All') : eraLabel(e);
      fh += '<button class="chip' + (eraFilter === e ? ' active' : '') + '" type="button" data-era="' + e + '">' + esc(label) + '</button>';
    });
    $('eraFilters').innerHTML = fh;
    var list = D.TIMELINE.filter(function (ev) {
      return eraFilter === 'all' || ev.era === eraFilter;
    });
    var html = '';
    list.forEach(function (ev) {
      html += '<li><b>' + esc(yearLabel(ev)) + ' \u2014 ' + esc(L(ev)) + '</b><br>' + esc(L({ en: ev.enText, bn: ev.bnText })) + '</li>';
    });
    $('timelineList').innerHTML = html;
    $('timelineEmpty').hidden = list.length !== 0;
  }

  function renderPlaces() {
    var cats = ['all', 'street', 'museum', 'mosque', 'tomb', 'fort', 'bridge', 'house', 'craft'];
    var fh = '';
    cats.forEach(function (c) {
      var label = c === 'all' ? (lang === 'bn' ? '\u09b8\u09ac' : 'All') : catLabel(c);
      fh += '<button class="chip' + (catFilter === c ? ' active' : '') + '" type="button" data-cat="' + c + '">' + esc(label) + '</button>';
    });
    $('catFilters').innerHTML = fh;
    var list = D.PLACES.filter(function (p) {
      return catFilter === 'all' || p.cat === catFilter;
    });
    list = D.searchItems(list, placeQuery, ['en', 'bn', 'enText', 'bnText']);
    var html = '';
    list.forEach(function (p) {
      var id = 'place:' + p.id;
      html += '<div class="card"><h3>' + starBtn(id) + esc(L(p)) + '</h3>'
        + '<p><span class="tag">' + esc(eraLabel(p.era)) + '</span><span class="tag">' + esc(catLabel(p.cat)) + '</span></p>'
        + '<p>' + esc(L({ en: p.enText, bn: p.bnText })) + '</p>'
        + '<p><button class="link-btn" type="button" data-detail="' + esc(p.id) + '">' + esc(lang === 'bn' ? '\u09ac\u09bf\u09b8\u09cd\u09a4\u09be\u09b0\u09bf\u09a4 \u09a6\u09c7\u0996\u09c1\u09a8 \u2192' : 'See details \u2192') + '</button></p></div>';
    });
    $('placeGrid').innerHTML = html;
    $('placeEmpty').hidden = list.length !== 0;
    if (detailId) renderDetail();
  }

  function renderDetail() {
    var p = D.placeById(detailId);
    if (!p) { detailId = null; $('placeDetail').hidden = true; $('placesList').hidden = false; return; }
    $('placesList').hidden = true;
    var box = $('placeDetail');
    var note = state.notes[p.id] || '';
    var hl = '';
    p.highlights.forEach(function (h) { hl += '<li>' + esc(L(h)) + '</li>'; });
    box.innerHTML = '<p><button class="link-btn" type="button" data-back="1">' + esc(t('backToPlaces')) + '</button></p>'
      + '<div class="detail"><h2>' + starBtn('place:' + p.id) + ' ' + esc(L(p)) + '</h2>'
      + '<p><span class="tag">' + esc(eraLabel(p.era)) + '</span><span class="tag">' + esc(catLabel(p.cat)) + '</span></p>'
      + '<p>' + esc(L({ en: p.enText, bn: p.bnText })) + '</p>'
      + '<h3>' + esc(t('detailHighlights')) + '</h3><ul class="checklist">' + hl + '</ul>'
      + '<div class="note"><b>' + esc(t('detailDidYouKnow')) + '</b> ' + esc(L(p.dyk)) + '</div>'
      + '<h3>' + esc(t('detailNote')) + '</h3>'
      + '<textarea id="noteBox" rows="3" placeholder="' + esc(t('notePh')) + '">' + esc(note) + '</textarea>'
      + '<div class="data-actions"><button id="noteSaveBtn" type="button">' + esc(t('noteSave')) + '</button>'
      + '<button id="noteClearBtn" type="button">' + esc(t('noteClear')) + '</button></div>'
      + '<p class="error" id="noteErr" hidden></p><p class="ok" id="noteOk" hidden></p></div>';
    box.hidden = false;
    $('noteSaveBtn').addEventListener('click', function () {
      var v = $('noteBox').value;
      if (!D.validNote(v)) {
        $('noteErr').textContent = t('noteTooLong');
        $('noteErr').hidden = false;
        $('noteOk').hidden = true;
        return;
      }
      if (v.trim() === '') delete state.notes[p.id];
      else state.notes[p.id] = v;
      save();
      $('noteErr').hidden = true;
      $('noteOk').textContent = t('noteSaved');
      $('noteOk').hidden = false;
      renderData();
    });
    $('noteClearBtn').addEventListener('click', function () {
      delete state.notes[p.id];
      save();
      $('noteBox').value = '';
      $('noteOk').textContent = t('noteSaved');
      $('noteOk').hidden = false;
      $('noteErr').hidden = true;
      renderData();
    });
  }

  function renderPlanner() {
    var steps = '';
    D.REACH_STEPS.forEach(function (s) {
      steps += '<li><b>' + esc(L(s)) + '</b><br>' + esc(L({ en: s.enText, bn: s.bnText })) + '</li>';
    });
    $('reachSteps').innerHTML = steps;
    $('bestTimeText').textContent = t('bestTime');
    var html = '';
    D.ITINERARY.forEach(function (st, i) {
      var done = state.ticks.indexOf(st.id) !== -1;
      html += '<li><label class="tick"><input type="checkbox" data-tick="' + esc(st.id) + '"' + (done ? ' checked' : '') + '> '
        + '<b>' + esc(fmt(i + 1)) + '. ' + esc(L(st)) + '</b> <span class="muted">(' + esc(L({ en: st.when, bn: st.bnWhen })) + ')</span><br>'
        + esc(L({ en: st.enText, bn: st.bnText })) + '</label></li>';
    });
    $('itineraryList').innerHTML = html;
    $('itineraryCount').textContent = fmt(state.ticks.length) + '/' + fmt(D.ITINERARY.length);
    var tips = '';
    D.TIPS.forEach(function (x) { tips += '<li>' + esc(L(x)) + '</li>'; });
    $('tipsList').innerHTML = tips;
  }

  function renderGlossary() {
    var list = D.searchItems(D.GLOSSARY, glossaryQuery, ['en', 'bn', 'enText', 'bnText']);
    var html = '';
    list.forEach(function (g) {
      html += '<div class="card"><h3>' + esc(L(g)) + '</h3><p>' + esc(L({ en: g.enText, bn: g.bnText })) + '</p></div>';
    });
    $('glossaryGrid').innerHTML = html;
    $('glossaryEmpty').hidden = list.length !== 0;
  }

  function renderQuiz() {
    $('quizBest').textContent = fmt(state.quizBest) + '/' + fmt(D.QUIZ.length);
    if (!quizRunning) {
      $('quizBox').innerHTML = '<button id="quizStart" type="button">' + esc(t('quizStart')) + '</button>';
      $('quizStart').addEventListener('click', startQuiz);
    }
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function startQuiz() {
    quizOrder = shuffle(D.QUIZ.map(function (_, i) { return i; }));
    quizIdx = 0; quizScore = 0; quizRunning = true; quizAnswered = false;
    showQuestion();
  }

  function showQuestion() {
    var qi = quizOrder[quizIdx];
    var q = D.QUIZ[qi];
    var opts = shuffle(q.options.map(function (o, i) { return i; }));
    var html = '<div class="quiz-q"><p class="muted">' + esc(t('quizQ').replace('{a}', fmt(quizIdx + 1)).replace('{b}', fmt(D.QUIZ.length))) + '</p>'
      + '<h3>' + esc(lang === 'bn' ? q.bnq : q.q) + '</h3>';
    opts.forEach(function (oi) {
      html += '<button class="opt" type="button" data-opt="' + oi + '">' + esc(lang === 'bn' ? q.bnoptions[oi] : q.options[oi]) + '</button>';
    });
    html += '<p class="quiz-exp" id="quizExp" hidden></p>'
      + '<div class="quiz-nav"><button id="quizNext" type="button" hidden>' + esc(t('quizNext')) + '</button></div></div>';
    $('quizBox').innerHTML = html;
    quizAnswered = false;
    document.querySelectorAll('#quizBox .opt').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (quizAnswered) return;
        quizAnswered = true;
        var chosen = +btn.getAttribute('data-opt');
        var correct = chosen === q.answer;
        if (correct) quizScore++;
        document.querySelectorAll('#quizBox .opt').forEach(function (b) {
          b.disabled = true;
          if (+b.getAttribute('data-opt') === q.answer) b.classList.add('correct');
          else if (b === btn) b.classList.add('wrong');
        });
        var exp = $('quizExp');
        exp.innerHTML = '<b>' + esc(correct ? t('quizCorrect') : t('quizWrong')) + '</b> ' + esc(lang === 'bn' ? q.bnexp : q.exp);
        exp.hidden = false;
        var next = $('quizNext');
        next.hidden = false;
        next.textContent = quizIdx + 1 >= D.QUIZ.length ? t('quizDone') : t('quizNext');
        next.addEventListener('click', function () {
          quizIdx++;
          if (quizIdx >= D.QUIZ.length) finishQuiz();
          else showQuestion();
        });
      });
    });
  }

  function finishQuiz() {
    quizRunning = false;
    if (quizScore > state.quizBest) { state.quizBest = quizScore; save(); }
    $('quizBox').innerHTML = '<div class="quiz-q"><h3>' + esc(t('quizDone')) + '</h3>'
      + '<p>' + esc(t('quizScore').replace('{s}', fmt(quizScore)).replace('{t}', fmt(D.QUIZ.length))) + '</p>'
      + '<button id="quizAgain" type="button">' + esc(t('quizAgain')) + '</button></div>';
    $('quizAgain').addEventListener('click', startQuiz);
    renderQuizBest();
  }

  function renderQuizBest() {
    $('quizBest').textContent = fmt(state.quizBest) + '/' + fmt(D.QUIZ.length);
  }

  function favLabel(id) {
    var p = D.placeById(id.slice(6));
    return p ? L(p) : id;
  }

  function renderData() {
    var html = '';
    state.favourites.forEach(function (id) {
      html += '<li>' + esc(favLabel(id)) + '</li>';
    });
    $('favList').innerHTML = html;
    $('favEmpty').hidden = state.favourites.length !== 0;
    var nh = '';
    Object.keys(state.notes).forEach(function (pid) {
      var p = D.placeById(pid);
      if (p) nh += '<li><b>' + esc(L(p)) + ':</b> ' + esc(state.notes[pid]) + '</li>';
    });
    $('notesList').innerHTML = nh;
    $('notesEmpty').hidden = Object.keys(state.notes).length !== 0;
    var th = '';
    state.ticks.forEach(function (id) {
      var st = D.itineraryById(id);
      if (st) th += '<li>' + esc(L(st)) + '</li>';
    });
    $('ticksList').innerHTML = th;
    $('ticksEmpty').hidden = state.ticks.length !== 0;
    renderQuizBest();
  }

  function renderAll() {
    applyI18n();
    renderOverview();
    renderTimeline();
    renderPlaces();
    renderPlanner();
    renderGlossary();
    renderQuiz();
    renderData();
  }

  function setLang(l) {
    lang = l;
    save();
    renderAll();
  }

  // ---- Events (delegated where content is re-rendered) ----
  document.addEventListener('click', function (e) {
    var favBtn = e.target.closest('[data-fav]');
    if (favBtn) {
      var id = favBtn.getAttribute('data-fav');
      var i = state.favourites.indexOf(id);
      if (i === -1) state.favourites.push(id);
      else state.favourites.splice(i, 1);
      save();
      renderPlaces(); renderData();
      return;
    }
    var eraBtn = e.target.closest('[data-era]');
    if (eraBtn) {
      eraFilter = eraBtn.getAttribute('data-era');
      renderTimeline();
      return;
    }
    var catBtn = e.target.closest('[data-cat]');
    if (catBtn) {
      catFilter = catBtn.getAttribute('data-cat');
      renderPlaces();
      return;
    }
    var detailBtn = e.target.closest('[data-detail]');
    if (detailBtn) {
      detailId = detailBtn.getAttribute('data-detail');
      renderDetail();
      return;
    }
    var backBtn = e.target.closest('[data-back]');
    if (backBtn) {
      detailId = null;
      $('placeDetail').hidden = true;
      $('placesList').hidden = false;
      renderPlaces();
      return;
    }
    var tabBtn = e.target.closest('.tab');
    if (tabBtn) {
      document.querySelectorAll('.tab').forEach(function (b) { b.classList.remove('active'); });
      tabBtn.classList.add('active');
      document.querySelectorAll('.panel').forEach(function (p) { p.classList.remove('active'); });
      $('tab-' + tabBtn.getAttribute('data-tab')).classList.add('active');
    }
  });

  document.addEventListener('change', function (e) {
    var tick = e.target.closest('[data-tick]');
    if (tick) {
      var id = tick.getAttribute('data-tick');
      var i = state.ticks.indexOf(id);
      if (tick.checked && i === -1) state.ticks.push(id);
      else if (!tick.checked && i !== -1) state.ticks.splice(i, 1);
      save();
      $('itineraryCount').textContent = fmt(state.ticks.length) + '/' + fmt(D.ITINERARY.length);
      renderData();
    }
  });

  $('langBtn').addEventListener('click', function () {
    setLang(lang === 'bn' ? 'en' : 'bn');
  });
  $('placeSearch').addEventListener('input', function () {
    placeQuery = this.value;
    renderPlaces();
  });
  $('glossarySearch').addEventListener('input', function () {
    glossaryQuery = this.value;
    renderGlossary();
  });
  $('exportBtn').addEventListener('click', function () {
    var data = { app: 'sonargaon-bd', v: 1, lang: lang, favourites: state.favourites, notes: state.notes, ticks: state.ticks, quizBest: state.quizBest };
    var box = $('exportBox');
    box.textContent = JSON.stringify(data, null, 2);
    box.hidden = false;
    $('importOk').hidden = true;
    $('importErr').hidden = true;
  });
  $('importBtn').addEventListener('click', function () {
    var raw = $('importBox').value;
    var okEl = $('importOk'), errEl = $('importErr');
    try {
      var o = JSON.parse(raw);
      if (!D.validateBackup(o)) throw new Error('invalid backup');
      state.favourites = o.favourites.slice();
      state.notes = o.notes;
      state.ticks = o.ticks.slice();
      state.quizBest = o.quizBest;
      save();
      setLang(o.lang);
      okEl.textContent = t('importOkMsg');
      okEl.hidden = false;
      errEl.hidden = true;
    } catch (err) {
      errEl.textContent = t('importErrMsg');
      errEl.hidden = false;
      okEl.hidden = true;
    }
  });
  $('eraseBtn').addEventListener('click', function () {
    var ans = window.prompt(t('eraseConfirm'));
    if (ans === 'DELETE') {
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      state = freshState();
      lang = 'en';
      detailId = null;
      $('placeDetail').hidden = true;
      $('placesList').hidden = false;
      renderAll();
      var okEl = $('importOk');
      okEl.textContent = t('eraseDone');
      okEl.hidden = false;
    }
  });

  renderAll();
})();
