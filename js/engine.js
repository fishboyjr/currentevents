/* Game rules for Current Events: which questions are in play, how rounds are built and scored. */
(function () {
  var QS = window.QUESTIONS || [], CATS = window.CATS || {};
  var LOCAL_END = window.LOCAL_END || "2026-09-30";
  var ORDER = ["GOV", "WORLD", "BIZ", "DIS", "ENT", "MYS", "OBIT", "SCI", "SPORT"];
  var L = "ABCD";

  /* AGLOA 2025-26: Elementary plays 16-question Lightning Rounds (4 x 2 pts, 4 x 4, 8 x 6);
     Middle plays 18 (6 x 2, 6 x 4, 6 x 6). Both add up to 72. */
  var LEVELS = {
    el: { name: "Minor & Elementary", short: "Elementary", slots: [2, 2, 2, 2, 4, 4, 4, 4, 6, 6, 6, 6, 6, 6, 6, 6] },
    mid: { name: "Middle", short: "Middle", slots: [2, 2, 2, 2, 2, 2, 4, 4, 4, 4, 4, 4, 6, 6, 6, 6, 6, 6] }
  };
  var RANGES = {
    local: { name: "Local tournaments", sub: "Jan 1 to Sep 30, 2026" },
    nat: { name: "Nationals", sub: "All of 2026" }
  };
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function level() { var l = Store.settings().level; return LEVELS[l] ? l : "el"; }
  /* Elementary can add the Middle questions (not Worldwide Government) for extra practice. */
  function harder() { return !!Store.settings().harder; }
  function range() { return Store.settings().range === "nat" ? "nat" : "local"; }
  /* Worldwide Government is a Middle-and-up category; questions marked "M" are Middle only. */
  function cats() { return ORDER.filter(function (c) { return CATS[c] && (c !== "WORLD" || level() === "mid"); }); }
  function inPlay(q) {
    if (level() === "el" && (q.cat === "WORLD" || (q.lv === "M" && !harder()))) return false;
    if (range() === "local" && q.date > LOCAL_END) return false;
    return true;
  }
  function pool() { return QS.filter(inPlay); }
  /* How many Middle questions "Harder questions too" adds for Elementary, in the chosen events range. */
  function extraCount() { return QS.filter(function (q) { return q.lv === "M" && q.cat !== "WORLD" && (range() !== "local" || q.date <= LOCAL_END); }).length; }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  /* Questions not answered right last time come first, so practice goes where it helps most. */
  function freshFirst(list) {
    var a = shuffle(list);
    return a.filter(function (q) { var f = Store.fact(q.id); return !f || f.last !== 1; })
      .concat(a.filter(function (q) { var f = Store.fact(q.id); return f && f.last === 1; }));
  }

  /* Lightning Round: one question per slot, matched to the slot's points when possible,
     with the categories spread out (no category more than about a quarter of the round). */
  function buildLightning() {
    var slots = LEVELS[level()].slots, used = {}, perCat = {}, out = [];
    var all = freshFirst(pool());
    var cap = Math.ceil(slots.length / 4);
    slots.forEach(function (pts) {
      function ok(q, strictPts, strictCap) {
        return !used[q.id] && (!strictPts || q.pts === pts) && (!strictCap || (perCat[q.cat] || 0) < cap);
      }
      var q = null;
      [[true, true], [true, false], [false, true], [false, false]].some(function (m) {
        // prefer the least-used category among matching questions
        var best = null;
        all.forEach(function (x) { if (ok(x, m[0], m[1]) && (!best || (perCat[x.cat] || 0) < (perCat[best.cat] || 0))) best = x; });
        q = best; return !!q;
      });
      if (!q) return;
      used[q.id] = 1; perCat[q.cat] = (perCat[q.cat] || 0) + 1;
      out.push({ q: q, pts: pts });
    });
    return out;
  }

  /* Wager Round: 12 questions, 3 from each of 4 categories. Mystery is never used. */
  function buildWager() {
    var p = freshFirst(pool().filter(function (q) { return q.cat !== "MYS"; })), by = {};
    p.forEach(function (q) { (by[q.cat] = by[q.cat] || []).push(q); });
    var cs = shuffle(Object.keys(by).filter(function (c) { return by[c].length >= 3; })).slice(0, 4);
    var out = [];
    cs.sort(function (a, b) { return ORDER.indexOf(a) - ORDER.indexOf(b); }).forEach(function (c) {
      by[c].slice(0, 3).forEach(function (q) { out.push({ q: q }); });
    });
    return out;
  }
  /* AGLOA Wager scoring: right = +wager, wrong = minus half the wager. Two abstentions score 0;
     each one after that scores -3. */
  function wagerPoints(wager, ok, abstain, abstainsBefore) {
    if (abstain) return abstainsBefore < 2 ? 0 : -3;
    return ok ? wager : -wager / 2;
  }

  function missed(cat) {
    return pool().filter(function (q) { return (!cat || q.cat === cat) && Store.isMiss(Store.fact(q.id)); });
  }
  function known(list) { return list.filter(function (q) { var f = Store.fact(q.id); return f && f.last === 1; }).length; }
  function month(q) { return q.date.slice(0, 7); }
  function monthsInPlay() {
    var seen = {};
    pool().forEach(function (q) { seen[month(q)] = (seen[month(q)] || 0) + 1; });
    return Object.keys(seen).sort();
  }
  function monthName(m) { return MONTHS[+m.slice(5, 7) - 1]; }
  /* "March 6" or just "March" when the day isn't known. */
  function fmtDate(d) { var m = MONTHS[+d.slice(5, 7) - 1]; return d.length > 7 ? m + " " + (+d.slice(8, 10)) : m; }
  /* What the reader says: the category, the question and the four choices. */
  function sayText(q) {
    function dot(s) { return /[.!?]["”’)]*$/.test(s) ? s : s + "."; }
    return (CATS[q.cat].name + ". " + dot(q.q) + " " + q.c.map(function (c, i) { return L[i] + ": " + dot(c); }).join(" ")).replace(/&/g, "and");
  }

  window.Engine = {
    LEVELS: LEVELS, RANGES: RANGES, CATS: CATS, ORDER: ORDER, L: L, LOCAL_END: LOCAL_END,
    level: level, harder: harder, range: range, cats: cats, pool: pool, extraCount: extraCount, shuffle: shuffle, freshFirst: freshFirst,
    buildLightning: buildLightning, buildWager: buildWager, wagerPoints: wagerPoints,
    missed: missed, known: known, month: month, monthsInPlay: monthsInPlay, monthName: monthName, fmtDate: fmtDate,
    sayText: sayText, byId: function (id) { for (var i = 0; i < QS.length; i++) if (QS[i].id === id) return QS[i]; return null; }
  };
})();
