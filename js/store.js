/* Saves settings and progress in this browser (localStorage). Nothing leaves the device. */
(function () {
  var KEY = "agp-currentevents-v1";
  var defaults = {
    settings: { level: "el", range: "local", timer: true, sound: true, speak: true, voice: "", rate: 0.92, harder: false },
    facts: {},      // question id -> { r: rightCount, w: wrongCount, last: 1|0, t: timestamp }
    rounds: []      // { t, kind: "lightning"|"wager", level, range, score, max, right, n }
  };
  var mem = null;

  function load() {
    if (mem) return mem;
    try {
      var raw = localStorage.getItem(KEY);
      mem = raw ? JSON.parse(raw) : {};
    } catch (e) { mem = {}; }
    mem.settings = Object.assign({}, defaults.settings, mem.settings || {});
    // Version 2 added Orbit's recorded voice. A voice picked before then was a device voice
    // (the only kind there was), so switch to Orbit once; a later choice in Settings sticks.
    if (!mem.settings.voice2) { mem.settings.voice = ""; mem.settings.voice2 = true; }
    mem.facts = mem.facts || {};
    mem.rounds = mem.rounds || [];
    return mem;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* private mode: keep in memory */ }
  }

  /* A question counts as "missed" if the last try was wrong or it has been missed more often than gotten right. */
  function isMiss(f) { return !!f && (f.last === 0 || f.w > f.r); }

  window.Store = {
    isMiss: isMiss,
    /* Clear miss status only: keeps right-answer counts and rounds, so drill progress is unchanged. */
    clearMisses: function () {
      var facts = load().facts, n = 0;
      Object.keys(facts).forEach(function (k) {
        var f = facts[k];
        if (isMiss(f)) { f.w = 0; f.last = null; n++; }
      });
      save(); return n;
    },
    settings: function () { return load().settings; },
    set: function (k, v) { load().settings[k] = v; save(); },
    record: function (id, ok) {
      var f = load().facts[id] || { r: 0, w: 0 };
      if (ok) f.r++; else f.w++;
      f.last = ok ? 1 : 0; f.t = Date.now();
      mem.facts[id] = f; save();
    },
    fact: function (id) { return load().facts[id]; },
    allFacts: function () { return load().facts; },
    addRound: function (r) { var d = load(); d.rounds.push(r); if (d.rounds.length > 100) d.rounds.shift(); save(); },
    rounds: function () { return load().rounds; },
    /* Erase progress and round scores; keep the player's settings. */
    reset: function () { var keep = load().settings; mem = JSON.parse(JSON.stringify(defaults)); mem.settings = keep; save(); }
  };
})();
