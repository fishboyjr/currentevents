(function () {
  var E = window.Engine, CATS = E.CATS, L = E.L;
  var app = document.getElementById("app");
  var timerHandle = null;
  var SECONDS = 15;

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function stopTimer() { if (timerHandle) { clearInterval(timerHandle); timerHandle = null; } }
  function render(html, keepScroll) {
    stopTimer();
    Array.prototype.forEach.call(document.querySelectorAll(".confetti"), function (c) { c.remove(); });
    app.innerHTML = '<div class="wrap">' + html + "</div>";
    if (!keepScroll) window.scrollTo(0, 0);
  }
  function on(sel, ev, fn) { Array.prototype.forEach.call(app.querySelectorAll(sel), function (el) { el.addEventListener(ev, fn); }); }
  function signed(n) { return (n > 0 ? "+" : n < 0 ? "&minus;" : "") + Math.abs(n); }
  function plural(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }
  function canSpeak() { return Store.settings().speak && Speak.supported(); }
  function catName(c) { return CATS[c] ? CATS[c].name : c; }
  function catBadge(c) { return '<span class="catbadge"><span aria-hidden="true">' + CATS[c].icon + "</span>" + esc(catName(c)) + "</span>"; }
  function setLabel() { return E.LEVELS[E.level()].short + (E.level() === "el" && E.harder() ? " + harder questions" : "") + " &middot; " + E.RANGES[E.range()].name; }
  function bestFor(kind) {
    var lv = E.level(), rg = E.range();
    return Store.rounds().filter(function (x) { return x.kind === kind && x.level === lv && x.range === rg; })
      .reduce(function (m, x) { return m == null ? x.score : Math.max(m, x.score); }, null);
  }

  /* Orbit the Globe, the news reporter */
  var ORBIT = {
    hello: ["Hi, reporter! Ready for the news?", "Let's catch up on 2026!", "Every headline is a clue!", "Stop the presses: it's quiz time!", "I believe in you, reporter!"],
    right: ["Scoop! You got it!", "That's front-page news!", "You nailed the story!", "Correct! Extra, extra!", "Great reporting!"],
    big: ["Six points! Headline news!", "Stop the presses! Great answer!", "Front page, top story!"],
    wrong: ["Good try! Now you know the story.", "Shake it off, reporter!", "Every story teaches us something.", "So close! You'll know it next time."],
    late: ["Time's up! Next time, take a guess."],
    abstain: ["Abstaining kept your score safe."],
    abstain3: ["That was a third abstain, so it cost 3 points."]
  };
  /* mood: "happy" (default), "cheer" (right answer) or "oops" (miss). Drawings live in index.html. */
  function orbit(text, mood) {
    return '<div class="orbit"><svg class="mascot ' + (mood || "happy") + '" aria-hidden="true" focusable="false"><use href="#orbit-' + (mood || "happy") + '"/></svg>' +
      '<span class="say"><span class="sr-only">Orbit says: </span>' + text + "</span></div>";
  }

  /* Newsroom ranks for a 72-point round */
  var RANKS = [["Cub Reporter", 0, "✏️"], ["Reporter", 24, "🗒️"], ["Star Reporter", 36, "⭐"], ["Editor", 48, "📝"], ["Editor-in-Chief", 60, "📰"]];
  function rankIndex(score) { var k = 0; RANKS.forEach(function (r, i) { if (score >= r[1]) k = i; }); return k; }

  function confetti(n) {
    var colors = ["#6b4330", "#1f93d1", "#ffc93c", "#ffffff", "#4a9e2f", "#9fd3f0"];
    var box = document.createElement("div"); box.className = "confetti"; box.setAttribute("aria-hidden", "true");
    for (var i = 0; i < (n || 60); i++) {
      var c = document.createElement("i");
      c.style.left = Math.random() * 100 + "vw";
      c.style.background = pick(colors);
      c.style.animationDuration = 1.4 + Math.random() * 1.4 + "s";
      c.style.animationDelay = Math.random() * 0.4 + "s";
      c.style.setProperty("--spin", (Math.random() * 720 - 360) + "deg");
      box.appendChild(c);
    }
    document.body.appendChild(box);
    setTimeout(function () { box.remove(); }, 3500);
  }
  function shake(sel) { var el = app.querySelector(sel); if (el) { el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); } }

  /* ---------- "Quit for now?" ----------
     While a round or drill is in progress, leaving (a link, the back button, refresh or
     closing the tab) asks first. The question is shown inside the page, so any running
     timer keeps going and nothing is lost unless the player chooses Quit. */
  var task = null, ignoreHash = false;
  function startTask(opts) { task = { hash: location.hash || "#/", ask: opts.ask, label: opts.label || "round" }; }
  function endTask() { task = null; }
  function taskNeedsAsk() { return task && (typeof task.ask === "function" ? task.ask() : task.ask); }
  function askQuit(target) {
    if (document.getElementById("quitBox")) return;
    var box = document.createElement("div");
    box.id = "quitBox"; box.className = "modal-back";
    box.innerHTML = '<div class="modal card" role="alertdialog" aria-modal="true" aria-labelledby="quitTitle">' +
      '<h2 id="quitTitle">Quit for now?</h2>' + orbit("If you quit, this " + task.label + " ends and you'll start over next time.", "oops") +
      '<div class="row"><button class="btn" id="keepGoing">Keep playing</button><button class="btn secondary" id="quitNow">Quit</button></div></div>';
    document.body.appendChild(box);
    function close() { box.remove(); document.removeEventListener("keydown", onKey); }
    function onKey(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);
    box.querySelector("#keepGoing").addEventListener("click", close);
    box.addEventListener("click", function (e) { if (e.target === box) close(); });
    box.querySelector("#quitNow").addEventListener("click", function () {
      close(); endTask(); Speak.stop();
      if (location.hash === target || (target === "#/" && !location.hash)) route(); else location.hash = target;
    });
    box.querySelector("#keepGoing").focus();
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || !taskNeedsAsk() || a.closest("#quitBox")) return;
    e.preventDefault();
    askQuit(a.getAttribute("href"));
  }, true);
  window.addEventListener("beforeunload", function (e) {
    if (taskNeedsAsk()) { e.preventDefault(); e.returnValue = ""; }   // browser asks "Leave site?" on refresh/close
  });

  /* ---------- shared question pieces ---------- */
  /* The four answer buttons. o: { pick, reveal, disabled, wait } */
  function choices(q, o) {
    o = o || {};
    return '<div class="choices' + (o.wait ? " wait" : "") + '" id="choices" role="group" aria-label="Choices">' + q.c.map(function (c, i) {
      var cls = "choice";
      if (o.reveal) cls += i === q.a ? " right" : i === o.pick ? " wrong" : " dim";
      return '<button type="button" class="' + cls + '" data-i="' + i + '" aria-pressed="' + (!o.reveal && o.pick === i) + '"' + (o.disabled ? " disabled" : "") +
        '><span class="let">' + L[i] + '</span><span class="txt">' + esc(c) + "</span></button>";
    }).join("") + "</div>";
  }
  function answerText(q) { return L[q.a] + ". " + esc(q.c[q.a]); }
  function sourceLinks(q) {
    return (q.src || []).map(function (u, i) {
      return '<a href="' + esc(u) + '" target="_blank" rel="noopener">source' + (q.src.length > 1 ? " " + (i + 1) : "") + "</a>";
    }).join(" &middot; ");
  }
  function readAgainButton() {
    return canSpeak() ? '<div class="listen"><button class="btn secondary small" id="again" type="button">🔊 Read it again</button><span class="status" id="say" role="status"></span></div>' : "";
  }
  function bindReadAgain(q) {
    on("#again", "click", function () {
      Speak.readItem({ id: q.id, text: E.sayText(q) }, 1, function () { var el = app.querySelector("#say"); if (el) el.innerHTML = '<span class="wave">🔊</span> Reading&hellip;'; },
        function () { var el = app.querySelector("#say"); if (el) el.textContent = ""; });
    });
  }

  /* ---------- Home ---------- */
  function home() {
    var missed = E.missed().length, bl = bestFor("lightning"), bw = bestFor("wager");
    var n = E.LEVELS[E.level()].slots.length;
    render(
      '<div class="hello"><h1>Hi, reporter!</h1>' +
        '<p class="muted" style="margin:0">Current Events &middot; the news of <b>2026</b></p>' +
        '<p class="small" style="margin:4px 0 0">Playing: <a href="#/settings">' + setLabel() + "</a></p></div>" +
      orbit(pick(ORBIT.hello)) +
      (bl != null || bw != null ? '<p class="row" style="gap:8px">' + (bl != null ? '<span class="chip">⚡ Best Lightning: ' + bl + "</span>" : "") +
        (bw != null ? '<span class="chip">🎲 Best Wager: ' + bw + "</span>" : "") + "</p>" : "") +
      '<div class="menu">' +
        '<a class="mi main" href="#/lightning"><span class="ic">⚡</span><span><strong>Lightning Round</strong><span class="d">' + n + " questions &middot; 2, 4 and 6 points</span></span></a>" +
        '<a class="mi orange" href="#/wager"><span class="ic">🎲</span><span><strong>Wager Round</strong><span class="d">12 questions &middot; bet 6, 4 or 2</span></span></a>' +
        '<a class="mi" href="#/drills"><span class="ic">🗂️</span><span><strong>Category Drills</strong><span class="d">Practice one news category</span></span></a>' +
        '<a class="mi orange" href="#/months"><span class="ic">📅</span><span><strong>Month by Month</strong><span class="d">Practice one month of 2026</span></span></a>' +
        '<a class="mi gold" href="#/drill/mix"><span class="ic">🎯</span><span><strong>Quick Mix</strong><span class="d">10 random questions</span></span></a>' +
        '<a class="mi" href="#/review"><span class="ic">🔁</span><span><strong>Review My Misses</strong><span class="d">' + (missed ? missed + " to practice" : "Nothing missed yet. Nice!") + "</span></span></a>" +
        '<a class="mi orange" href="#/study"><span class="ic">📰</span><span><strong>Study 2026</strong><span class="d">The year\'s news, month by month</span></span></a>' +
      "</div>"
    );
  }

  /* ---------- Round intros ---------- */
  function settingsLine() {
    var s = Store.settings();
    return '<p class="small muted">Read it to me: <b>' + (canSpeak() ? "on" : "off") + "</b> &middot; Timer: <b>" + (s.timer ? "on" : "off") +
      "</b> &middot; Sound: <b>" + (s.sound ? "on" : "off") + '</b> &middot; <a href="#/settings">change in Settings</a></p>';
  }
  function lightningIntro() {
    var lv = E.level(), slots = E.LEVELS[lv].slots, best = bestFor("lightning");
    var n2 = slots.filter(function (p) { return p === 2; }).length, n4 = slots.filter(function (p) { return p === 4; }).length;
    render(
      '<h1>Lightning Round</h1>' +
      '<div class="card"><span class="tape"></span>' +
        "<p>You get <b>" + slots.length + " questions</b> from all the news categories. For each one you hear the category, then the question and four choices, read twice. Then you have <b>15 seconds</b> to pick A, B, C or D.</p>" +
        '<ul style="margin:0;padding-left:20px"><li>Questions 1&ndash;' + n2 + ": <b>2 points</b> each.</li>" +
        "<li>Questions " + (n2 + 1) + "&ndash;" + (n2 + n4) + ": <b>4 points</b> each.</li>" +
        "<li>Questions " + (n2 + n4 + 1) + "&ndash;" + slots.length + ": <b>6 points</b> each.</li>" +
        "<li>A wrong answer scores 0, so always take a guess!</li></ul>" +
        '<p class="small muted" style="margin:8px 0 0">Best possible score: 72. ' + setLabel() + "</p></div>" +
      orbit(best != null ? "Your best Lightning Round is <b>" + best + "</b>. Can you beat it?" : "Listen to the whole question before you pick!") +
      settingsLine() +
      '<button class="btn block" id="start">Start round &rarr;</button>'
    );
    on("#start", "click", function () { Sound.flip(); playRound("lightning"); });
  }
  function wagerIntro() {
    var best = bestFor("wager");
    render(
      '<h1>Wager Round</h1>' +
      '<div class="card"><span class="tape"></span>' +
        "<p>You get <b>12 questions</b>: 3 from each of 4 categories. First you hear the <b>category</b>. Then you choose how many points to bet: <b>6, 4 or 2</b>. Then you hear the question, read twice, and have <b>15 seconds</b> to answer.</p>" +
        '<ul style="margin:0;padding-left:20px"><li>Right: you <b>win</b> your bet (+6, +4 or +2).</li>' +
        "<li>Wrong: you <b>lose half</b> your bet (&minus;3, &minus;2 or &minus;1).</li>" +
        "<li>Not sure? You may <b>abstain</b> (skip) twice for 0 points. A third abstain costs 3 points.</li></ul>" +
        '<p class="small muted" style="margin:8px 0 0">Best possible score: 72. Mystery questions are never in the Wager Round.' +
        (E.level() === "el" ? " At tournaments, the Wager Round starts in Middle Division. Elementary players can try it here for practice!" : "") + "</p></div>" +
      orbit(best != null ? "Your best Wager Round is <b>" + best + "</b>. Can you beat it?" : "Bet <b>6</b> on the categories you know best!") +
      settingsLine() +
      '<button class="btn block" id="start">Start round &rarr;</button>'
    );
    on("#start", "click", function () { Sound.flip(); playRound("wager"); });
  }

  /* ---------- Lightning and Wager rounds ---------- */
  function playRound(kind) {
    var wagerMode = kind === "wager";
    var qs = wagerMode ? E.buildWager() : E.buildLightning();
    if (!qs.length) return render("<p>Could not build a round. Try changing the level in Settings.</p>");
    var s = Store.settings(), speak = canSpeak(), prevBest = bestFor(kind);
    // phase: "wager" (choose a bet), "reading" (being read; answers wait), "ready" (no read-aloud:
    // read it yourself, then start the clock), "answer", "done" (answer shown)
    var st = { qi: 0, phase: null, part: 1, pick: null, wager: null, total: 0, log: [], left: SECONDS, fresh: true, abstains: 0 };
    startTask({ ask: true, label: "round" });

    function dots() {
      return '<div class="dots" aria-hidden="true">' + qs.map(function (x, i) {
        var cls = i < st.log.length ? (st.log[i].ok ? "ok" : st.log[i].abstain ? "" : "miss") : i === st.qi ? "now" : "";
        return '<i class="' + cls + '"></i>';
      }).join("") + "</div>";
    }
    function slotPts() { return wagerMode ? st.wager : qs[st.qi].pts; }
    function show() {
      var item = qs[st.qi], q = item.q;
      var head = '<div class="qhead"><h2>Question ' + (st.qi + 1) + " of " + qs.length + '</h2><span class="score">⭐ ' + signed(st.total) + " pts</span></div>" + dots();
      var top = '<div class="exnum">' + catBadge(q.cat) +
        (wagerMode ? (st.wager ? '<span class="wagerchip">Bet: ' + st.wager + "</span>" : "") : '<span class="ptsbadge" aria-label="' + item.pts + ' points">' + item.pts + "</span>") + "</div>";
      var body;
      if (st.phase === "wager") {
        var catLeft = qs.filter(function (x, i) { return i >= st.qi && x.q.cat === q.cat; }).length;
        body = '<div class="card">' + top + '<p class="qtext">The category is <b>' + esc(catName(q.cat)) + "</b>.</p>" +
          '<p class="small muted" style="margin:0">' + (catLeft === 3 ? "3 questions in this category." : plural(catLeft, "question") + " left in this category.") + "</p></div>" +
          '<p class="prompt">How many points do you want to bet?</p>' +
          '<div class="wagers" role="group" aria-label="Choose your bet">' + [6, 4, 2].map(function (w) {
            return '<button type="button" class="wg" data-w="' + w + '"><b>' + w + "</b><small>+" + w + " or &minus;" + w / 2 + "</small></button>";
          }).join("") + "</div>" +
          orbit(pick(["Know this category well? Bet 6!", "Not so sure? Bet 2 to play it safe.", "Pick your bet, reporter!"]));
      } else if (st.phase === "reading") {
        body = '<div class="card">' + top + '<p class="qtext' + (st.fresh ? " now" : "") + '">' + esc(q.q) + "</p>" +
          '<div class="listen"><span class="status" role="status"><span class="wave">🔊</span> Reading ' + (st.part === 1 ? "once&hellip;" : "a second time&hellip;") + "</span>" +
          '<button class="btn secondary small" id="skip" type="button">Skip &rarr;</button></div></div>' +
          '<p class="prompt">Listen first! You can answer after the second reading.</p>' + choices(q, { disabled: true, wait: true });
      } else if (st.phase === "ready") {
        body = '<div class="card">' + top + '<p class="qtext' + (st.fresh ? " now" : "") + '">' + esc(q.q) + "</p></div>" +
          choices(q, { disabled: true }) +
          '<div class="sticky-actions"><button class="btn" id="go">' + (s.timer ? "I read it. Start the 15 seconds!" : "I read it. Let me answer!") + "</button></div>";
      } else if (st.phase === "answer") {
        var timer = s.timer ? '<div class="timerrow" aria-hidden="true"><div class="timer' + (st.left <= 5 ? " warn" : "") + '"><i id="bar" style="width:' + (st.left / SECONDS * 100) + '%"></i></div>' +
          '<span class="secs' + (st.left <= 5 ? " warn" : "") + '" id="secs">' + st.left + "s</span></div>" : "";
        body = '<div class="card">' + top + '<p class="qtext' + (st.fresh ? " now" : "") + '">' + esc(q.q) + "</p>" + readAgainButton() + "</div>" + timer +
          '<p class="prompt">' + (st.pick == null ? "Pick A, B, C or D." : "You picked <b>" + L[st.pick] + "</b>. Ready? Lock it in!") + "</p>" +
          choices(q, { pick: st.pick }) +
          '<div class="sticky-actions"><button class="btn" id="lock"' + (st.pick != null ? "" : " disabled") + ">" + (st.pick != null ? "Lock in " + L[st.pick] + " ✓" : "Lock in ✓") + "</button>" +
          (wagerMode ? '<button class="btn secondary" id="abstain">Abstain<small style="font:800 .7rem var(--body);display:block;margin-left:4px">' +
            (st.abstains < 2 ? "(" + (2 - st.abstains) + " free left)" : "(&minus;3)") + "</small></button>" : "") + "</div>";
      } else {
        var x = st.log[st.log.length - 1];
        var label = x.abstain ? "ABSTAIN" : x.ok ? "CORRECT" : x.pick == null ? "TIME'S UP" : "NOT THIS TIME";
        var stamp = '<div class="bigstamp' + (x.pts > 0 || (x.abstain && x.pts === 0) ? "" : " no") + '">' + (x.pts === 0 ? "0" : signed(x.pts)) + "<small>" + label + "</small></div>";
        var headline = x.abstain ? (x.pts === 0 ? "You abstained: 0 points" : "Third abstain: &minus;3")
          : x.ok ? "Right! " + signed(x.pts)
          : x.pick == null ? "No answer in time: " + (x.pts ? signed(x.pts) : "0 points")
          : "Not this time: " + (x.pts ? signed(x.pts) : "0 points");
        var feedback = '<div class="feedback ' + (x.ok ? "ok" : "no") + '"><div class="head">' + headline + "</div>" +
          '<span class="ans">The answer is <b>' + answerText(q) + "</b>.</span>" +
          '<span class="note">' + esc(q.fact) + "</span></div>";
        var say = x.abstain ? (x.pts < 0 ? ORBIT.abstain3 : ORBIT.abstain) : x.ok ? (x.pts >= 6 ? ORBIT.big : ORBIT.right) : x.pick == null ? ORBIT.late : ORBIT.wrong;
        body = '<div class="card">' + top + '<p class="qtext">' + esc(q.q) + "</p>" + stamp + "</div>" + feedback + orbit(pick(say), x.ok ? "cheer" : x.abstain ? "happy" : "oops") +
          choices(q, { reveal: true, pick: x.pick, disabled: true }) +
          '<div class="sticky-actions"><button class="btn" id="nextq">' + (st.qi + 1 < qs.length ? "Next question &rarr;" : "See my score!") + "</button></div>";
      }
      render(head + body, !st.fresh && st.phase === "answer");
      st.fresh = false;
      if (st.phase === "answer" && s.timer) startTimer();
      on(".choice", "click", function (e) {
        if (st.phase !== "answer") return;
        Sound.tap();
        var i = +e.currentTarget.getAttribute("data-i");
        st.pick = st.pick === i ? null : i;
        show();
      });
      on("[data-w]", "click", function (e) { Sound.tap(); st.wager = +e.currentTarget.getAttribute("data-w"); st.fresh = true; startReading(); });
      on("#lock", "click", function () { finish(false); });
      on("#abstain", "click", function () { finish(true); });
      on("#skip", "click", function () { Speak.stop(); startAnswer(); });
      on("#go", "click", function () { Sound.tap(); startAnswer(); });
      bindReadAgain(q);
      on("#nextq", "click", nextQuestion);
    }
    function begin() {
      st.fresh = true;
      if (wagerMode) { st.phase = "wager"; show(); } else startReading();
    }
    function startReading() {
      if (!speak) { st.phase = "ready"; return show(); }
      st.phase = "reading"; st.part = 1; show();
      var q = qs[st.qi].q;
      if (qs[st.qi + 1]) Speak.prefetch({ id: qs[st.qi + 1].q.id });
      Speak.readItem({ id: q.id, text: E.sayText(q) }, 2, function (k) {
        st.part = k;
        var el = app.querySelector(".listen .status");
        if (el && st.phase === "reading") el.innerHTML = '<span class="wave">🔊</span> Reading ' + (k === 1 ? "once&hellip;" : "a second time&hellip;");
      }, function () { if (st.phase === "reading" && qs[st.qi].q === q) startAnswer(); });
    }
    function startAnswer() { st.phase = "answer"; st.left = SECONDS; show(); }
    /* The 15-second timer keeps its time when the screen redraws (e.g. changing a pick). */
    function startTimer() {
      timerHandle = setInterval(function () {
        st.left--;
        var bar = document.getElementById("bar"), secs = document.getElementById("secs");
        if (bar) bar.style.width = Math.max(0, st.left / SECONDS * 100) + "%";
        if (secs) secs.textContent = Math.max(0, st.left) + "s";
        if (st.left === 5) {          // five-second warning
          Sound.tap();
          if (bar) bar.parentNode.classList.add("warn");
          if (secs) secs.classList.add("warn");
        }
        if (st.left <= 0) { stopTimer(); finish(false); }
      }, 1000);
    }
    /* Score this question. When time runs out, a picked answer still counts. */
    function finish(abstain) {
      stopTimer(); Speak.stop();
      var item = qs[st.qi], q = item.q, ok = !abstain && st.pick === q.a, pts;
      if (wagerMode) { pts = E.wagerPoints(st.wager, ok, abstain, st.abstains); if (abstain) st.abstains++; }
      else pts = ok ? item.pts : 0;
      st.total += pts;
      st.log.push({ q: q, pick: abstain ? null : st.pick, ok: ok, abstain: abstain, pts: pts, wager: st.wager, slot: item.pts });
      if (!abstain) Store.record(q.id, ok);
      st.phase = "done"; show();
      if (ok) { Sound.correct(pts >= 6 ? 6 : 4); confetti(pts >= 6 ? 80 : 45); }
      else if (!abstain) { Sound.wrong(); shake("#choices"); }
      else Sound.tap();
    }
    function nextQuestion() {
      st.qi++; st.pick = null; st.wager = null; st.left = SECONDS;
      if (st.qi < qs.length) { Sound.flip(); begin(); } else results();
    }
    function results() {
      endTask();
      var max = 72, right = st.log.filter(function (x) { return x.ok; }).length;
      var abst = st.log.filter(function (x) { return x.abstain; }).length;
      var late = st.log.filter(function (x) { return !x.abstain && x.pick == null; }).length;
      var wrong = st.log.length - right - abst - late;
      Store.addRound({ t: Date.now(), kind: kind, level: E.level(), range: E.range(), score: st.total, max: max, right: right, n: st.log.length });
      var record = prevBest != null && st.total > prevBest;
      var k = rankIndex(st.total), next = RANKS[k + 1];
      var missed = st.log.filter(function (x) { return !x.ok; });
      var msg = next ? "<b>" + plural(next[1] - st.total, "more point") + "</b> to " + next[0] + "!" : "You're the <b>Editor-in-Chief</b>! Stop the presses!";
      // Wager "what if": the same answers, with a 6 bet on every right one and 2 on every miss.
      var best = wagerMode ? st.log.reduce(function (sum, x) { return sum + (x.ok ? 6 : x.abstain ? x.pts : -1); }, 0) : null;
      render(
        "<h1>Round complete!</h1>" +
        '<div class="card scorecard">' + (record ? '<div class="record">New record!</div>' : "") +
          '<div class="big">' + signed(st.total) + '</div><div class="of">out of ' + max + " &middot; " + (wagerMode ? "Wager" : "Lightning") + (prevBest != null ? " &middot; best was " + prevBest : "") + "</div>" +
          '<div class="rank">Rank: ' + RANKS[k][0] + " " + RANKS[k][2] + "</div>" +
          '<div class="ladder">' + RANKS.map(function (x, i) { return '<span class="' + (i < k ? "done" : i === k ? "cur" : "") + '">' + x[0] + "</span>"; }).join("") + "</div></div>" +
        '<div class="tally">' +
          '<div><b style="color:var(--right-text)">' + right + "</b><span>right</span></div>" +
          '<div><b style="color:var(--miss-text)">' + wrong + "</b><span>not this time</span></div>" +
          "<div><b>" + late + "</b><span>time ran out</span></div>" +
          "<div><b>" + (wagerMode ? abst : st.log.length) + "</b><span>" + (wagerMode ? "abstained" : "questions") + "</span></div></div>" +
        (wagerMode && best > st.total ? '<div class="whatif">💡 <b>What if?</b> Betting 6 on every one you got right and 2 on the rest would have scored <b>' + signed(best) + "</b>. Bet big on what you know!</div>" : "") +
        orbit(msg, record || !next || k >= 3 ? "cheer" : "happy") +
        '<div class="row" style="margin-bottom:14px"><button class="btn" id="again">Play again</button>' +
          (missed.length ? '<button class="btn secondary" id="missed">Review the ' + (missed.length === 1 ? "one" : missed.length) + " I missed</button>" : "") +
          '<a class="btn ghost" href="#/">Home</a></div>' +
        '<details class="card"><summary>See all ' + st.log.length + ' answers</summary><table class="results"><thead><tr><th>#</th><th>Answer</th><th>You</th><th>Pts</th></tr></thead><tbody>' +
          st.log.map(function (x, i) {
            return "<tr><td>" + (i + 1) + '</td><td><span aria-hidden="true">' + CATS[x.q.cat].icon + "</span> " + answerText(x.q) + "</td><td>" +
              (x.abstain ? "Abstain" : x.pick == null ? "&mdash;" : L[x.pick]) + (wagerMode && !x.abstain ? " (bet " + x.wager + ")" : "") +
              '</td><td class="pts">' + signed(x.pts) + "</td></tr>";
          }).join("") + "</tbody></table></details>"
      );
      on("#again", "click", function () { Sound.flip(); playRound(kind); });
      on("#missed", "click", function () { missedList(missed); });
      Sound.fanfare(record);
      if (record || k >= 3) confetti(record ? 120 : 70);
    }
    function missedList(missed) {
      render("<h1>Questions to look at again</h1>" + orbit("Read each story again. Next time you'll know it!") +
        missed.map(function (x) { return eventCard(x.q, { you: x }); }).join("") +
        '<div class="row"><button class="btn" id="again">Play another round</button><a class="btn ghost" href="#/">Home</a></div>');
      on("#again", "click", function () { Sound.flip(); playRound(kind); });
    }
    begin();
  }

  /* ---------- Drills (practice: no timer, answer right away, learn the story) ---------- */
  function drillList(which) {
    var p = E.pool(), m;
    if (which === "mix") return { title: "Quick Mix", items: E.shuffle(p).slice(0, 10), back: "#/" };
    if (which === "review") return { title: "Review My Misses", items: E.shuffle(E.missed()), back: "#/review" };
    if ((m = /^review-(\w+)$/.exec(which)) && CATS[m[1]]) return { title: "Review: " + catName(m[1]), items: E.shuffle(E.missed(m[1])), back: "#/review" };
    if ((m = /^cat-(\w+)$/.exec(which)) && CATS[m[1]]) return { title: catName(m[1]), items: E.freshFirst(p.filter(function (q) { return q.cat === m[1]; })).slice(0, 10), back: "#/drills" };
    if ((m = /^month-(\d{4}-\d\d)$/.exec(which))) return { title: E.monthName(m[1]) + " 2026", items: E.freshFirst(p.filter(function (q) { return E.month(q) === m[1]; })).slice(0, 10), back: "#/months" };
    return null;
  }
  function drill(which) {
    var d = drillList(which);
    if (!d) return notFound();
    if (!d.items.length) {
      return render("<h1>" + esc(d.title) + "</h1>" + orbit(which.indexOf("review") === 0 ? "Nothing to review here. Great job!" : "No questions here for your level yet.", "happy") +
        '<a class="btn" href="' + d.back + '">Back</a>');
    }
    var st = { i: 0, pick: null, right: 0, answered: 0, fresh: true, done: false };
    startTask({ ask: function () { return st.answered > 0 && !st.done; }, label: "practice" });
    function show() {
      var q = d.items[st.i], answered = st.pick != null;
      var head = '<div class="qhead"><h2>' + esc(d.title) + '</h2><span class="score">' + (st.i + 1) + " / " + d.items.length + "</span></div>";
      var card = '<div class="card"><div class="exnum">' + catBadge(q.cat) + (answered ? '<span class="date">' + E.fmtDate(q.date) + "</span>" : "") + "</div>" +
        '<p class="qtext' + (st.fresh ? " now" : "") + '">' + esc(q.q) + "</p>" + (answered ? "" : readAgainButton()) + "</div>";
      var body;
      if (!answered) body = card + '<p class="prompt">Tap the answer you think is right.</p>' + choices(q, {});
      else {
        var ok = st.pick === q.a;
        body = card + '<div class="feedback ' + (ok ? "ok" : "no") + '"><div class="head">' + (ok ? "Right!" : "Not this time.") + "</div>" +
          '<span class="ans">The answer is <b>' + answerText(q) + "</b>.</span>" +
          '<span class="note">' + esc(q.fact) + "</span></div>" +
          orbit(pick(ok ? ORBIT.right : ORBIT.wrong), ok ? "cheer" : "oops") +
          choices(q, { reveal: true, pick: st.pick, disabled: true }) +
          '<div class="sticky-actions"><button class="btn" id="nextq">' + (st.i + 1 < d.items.length ? "Next question &rarr;" : "Finish") + "</button></div>";
      }
      render(head + body);
      st.fresh = false;
      on(".choice", "click", function (e) {
        if (st.pick != null) return;
        Speak.stop();
        st.pick = +e.currentTarget.getAttribute("data-i");
        var ok = st.pick === q.a;
        st.answered++; if (ok) st.right++;
        Store.record(q.id, ok);
        show();
        if (ok) { Sound.correct(4); confetti(35); } else { Sound.wrong(); shake("#choices"); }
      });
      bindReadAgain(q);
      on("#nextq", "click", function () {
        st.i++; st.pick = null; st.fresh = true;
        if (st.i < d.items.length) { Sound.flip(); show(); readOnce(); } else done();
      });
    }
    function readOnce() {
      if (!canSpeak()) return;
      var q = d.items[st.i];
      if (d.items[st.i + 1]) Speak.prefetch({ id: d.items[st.i + 1].id });
      Speak.readItem({ id: q.id, text: E.sayText(q) }, 1, function () { var el = app.querySelector("#say"); if (el) el.innerHTML = '<span class="wave">🔊</span> Reading&hellip;'; },
        function () { var el = app.querySelector("#say"); if (el) el.textContent = ""; });
    }
    function done() {
      st.done = true; endTask();
      var all = st.right === st.answered;
      render("<h1>Practice done!</h1>" +
        '<div class="card scorecard"><div class="big">' + st.right + '</div><div class="of">right out of ' + st.answered + " &middot; " + esc(d.title) + "</div></div>" +
        orbit(all ? "Every one right! Front-page work!" : "Nice practice! Each story you read sticks a little better.", all ? "cheer" : "happy") +
        '<div class="row"><button class="btn" id="again">Practice again</button><a class="btn secondary" href="' + d.back + '">Back</a><a class="btn ghost" href="#/">Home</a></div>');
      on("#again", "click", function () { Sound.flip(); drill(which); });
      Sound.fanfare(all);
      if (all) confetti(90);
    }
    show(); readOnce();
  }
  function progressRow(href, icon, title, items) {
    var k = E.known(items), pct = items.length ? Math.round(k / items.length * 100) : 0;
    return '<a href="' + href + '"><span class="em" aria-hidden="true">' + icon + '</span><span class="grow"><b>' + esc(title) + "</b><small>" + k + " of " + items.length + " learned</small></span>" +
      '<span class="meter" aria-hidden="true"><i style="width:' + pct + '%"></i></span></a>';
  }
  function drillsMenu() {
    var p = E.pool();
    render("<h1>Category Drills</h1>" + orbit("Pick a category. Each drill has up to 10 questions, newest-to-you first.") +
      '<div class="catlist">' + E.cats().map(function (c) {
        var items = p.filter(function (q) { return q.cat === c; });
        return items.length ? progressRow("#/drill/cat-" + c, CATS[c].icon, catName(c), items) : "";
      }).join("") + "</div>" +
      '<p class="small muted" style="margin-top:12px">"Learned" means you got it right the last time you tried it. ' + setLabel() + "</p>");
  }
  function monthsMenu() {
    var p = E.pool();
    render("<h1>Month by Month</h1>" + orbit("What happened when? Pick a month!") +
      '<div class="catlist">' + E.monthsInPlay().map(function (m) {
        return progressRow("#/drill/month-" + m, "📅", E.monthName(m), p.filter(function (q) { return E.month(q) === m; }));
      }).join("") + "</div>" +
      (E.range() === "local" ? '<p class="small muted" style="margin-top:12px">Local tournaments cover January through September. Switch to Nationals in <a href="#/settings">Settings</a> to add October to December.</p>' : ""));
  }
  function reviewMenu() {
    var all = E.missed();
    if (!all.length) return render("<h1>Review My Misses</h1>" + orbit("Nothing to review yet. Play a round or a drill, and any question you miss shows up here.", "happy") +
      '<a class="btn" href="#/">Home</a>');
    render("<h1>Review My Misses</h1>" + orbit("You have <b>" + plural(all.length, "question") + "</b> to practice. Let's get them!") +
      '<a class="btn block" href="#/drill/review" style="margin-bottom:14px">Practice all ' + all.length + " &rarr;</a>" +
      '<div class="catlist">' + E.cats().map(function (c) {
        var n = E.missed(c).length;
        return n ? '<a href="#/drill/review-' + c + '"><span class="em" aria-hidden="true">' + CATS[c].icon + '</span><span class="grow"><b>' + esc(catName(c)) + "</b><small>" + plural(n, "question") + " to practice</small></span></a>" : "";
      }).join("") + "</div>");
  }

  /* ---------- Study ---------- */
  /* A news story as a sticky note: date, category, the fact, and the quiz question with its answer. */
  function eventCard(q, o) {
    o = o || {};
    var you = o.you;
    return '<div class="card event"><div class="top"><span class="date">' + E.fmtDate(q.date) + "</span>" + catBadge(q.cat) + "</div>" +
      '<p class="eq">' + esc(q.q) + "</p>" +
      '<p class="ea">' + esc(q.c[q.a]) + "</p>" +
      '<p class="qa">' + esc(q.fact) +
      (you ? '<br><span class="you">' + (you.abstain ? "You abstained." : you.pick == null ? "You didn't answer in time." : "You answered " + L[you.pick] + ". " + esc(q.c[you.pick]) + ".") + "</span>" : "") +
      (o.src ? '<br><span class="small">' + sourceLinks(q) + "</span>" : "") + "</p></div>";
  }
  function studyHome() {
    var mode = Store.settings().studyBy === "cat" ? "cat" : "month";
    var p = E.pool();
    render("<h1>Study 2026</h1>" +
      '<nav class="tabs" aria-label="Study by"><a href="#/study/by-month"' + (mode === "month" ? ' aria-current="page"' : "") + ">By month</a>" +
        '<a href="#/study/by-cat"' + (mode === "cat" ? ' aria-current="page"' : "") + ">By category</a></nav>" +
      orbit(mode === "month" ? "Read the news one month at a time." : "Read the news one category at a time.") +
      '<div class="catlist">' + (mode === "month" ? E.monthsInPlay().map(function (m) {
        var n = p.filter(function (q) { return E.month(q) === m; }).length;
        return '<a href="#/study/m/' + m + '"><span class="em" aria-hidden="true">📅</span><span class="grow"><b>' + E.monthName(m) + "</b><small>" + (n === 1 ? "1 story" : n + " stories") + "</small></span></a>";
      }) : E.cats().map(function (c) {
        var n = p.filter(function (q) { return q.cat === c; }).length;
        return n ? '<a href="#/study/c/' + c + '"><span class="em" aria-hidden="true">' + CATS[c].icon + '</span><span class="grow"><b>' + esc(catName(c)) + "</b><small>" + (n === 1 ? "1 story" : n + " stories") + "</small></span></a>" : "";
      })).join("") + "</div>" +
      '<p class="small muted" style="margin-top:12px">' + setLabel() + ". Change it in <a href=\"#/settings\">Settings</a>.</p>");
  }
  function studyPage(kind, key) {
    var p = E.pool(), list, keys, title;
    if (kind === "m") {
      keys = E.monthsInPlay(); list = p.filter(function (q) { return E.month(q) === key; });
      title = E.monthName(key);
    } else {
      keys = E.cats().filter(function (c) { return p.some(function (q) { return q.cat === c; }); });
      list = p.filter(function (q) { return q.cat === key; });
      title = CATS[key] ? CATS[key].icon + " " + esc(catName(key)) : "";
    }
    var i = keys.indexOf(key);
    if (i < 0) return notFound();
    var prev = keys[i - 1], next = keys[i + 1];
    function navBtn(k, label, txt) { return k ? '<a class="btn ghost" href="#/study/' + kind + "/" + k + '" aria-label="' + label + '">' + txt + "</a>" : '<span class="navpad"></span>'; }
    render('<div class="study-head">' + navBtn(prev, "Previous", "&lsaquo;") + "<h1>" + title + "</h1>" + navBtn(next, "Next", "&rsaquo;") + "</div>" +
      list.map(function (q) { return eventCard(q, { src: true }); }).join("") +
      '<div class="row"><a class="btn" href="#/drill/' + (kind === "m" ? "month-" : "cat-") + key + '">Practice ' + (kind === "m" ? E.monthName(key) : "this category") + " &rarr;</a>" +
      '<a class="btn ghost" href="#/study">All ' + (kind === "m" ? "months" : "categories") + "</a></div>");
  }

  /* ---------- Settings ---------- */
  /* Voice choice for "Read it to me". The voices come from the device, so the list differs
     from phone to phone; the most natural-sounding ones are listed first. */
  function voiceCard(s) {
    if (!Speak.supported()) return "";
    var list = Speak.voices(), cur = Speak.current(), rec = Speak.hasRecordings();
    var rates = [[0.8, "Slow"], [0.92, "Normal"], [1.05, "Fast"]];
    return '<div class="card" id="voiceCard"><h3>Reading voice</h3>' +
      (list.length || rec
        ? '<label class="small muted" for="voice">Voice</label><select id="voice" class="pick">' +
            (rec ? '<option value=""' + (s.voice ? "" : " selected") + ">✨ Orbit (recorded voice, sounds natural)</option>" : "") +
            '<option value="' + (rec ? "auto" : "") + '"' + ((rec ? s.voice === "auto" : !s.voice) ? " selected" : "") + ">Best device voice" + (cur ? " (" + esc(cur.name) + ")" : "") + "</option>" +
            '<option value="device"' + (s.voice === "device" ? " selected" : "") + ">Device default (let the device choose)</option>" +
            list.map(function (v) {
              return '<option value="' + esc(v.voiceURI) + '"' + (s.voice === v.voiceURI ? " selected" : "") + ">" + (Speak.natural(v) ? "✨ " : "") + esc(v.name) + " (" + esc(v.lang) + ")</option>";
            }).join("") + "</select>" +
            '<p class="small muted" style="margin:4px 0 10px">✨ marks voices that usually sound more natural.</p>'
        : '<p class="small muted">Looking for voices on this device&hellip;</p>') +
      '<div class="small muted">Speed</div><div class="seg three" role="group" aria-label="Reading speed">' + rates.map(function (r) {
        return '<button type="button" data-rate="' + r[0] + '" aria-pressed="' + (Math.abs((+s.rate || 0.92) - r[0]) < 0.01) + '">' + r[1] + "</button>";
      }).join("") + "</div>" +
      '<div class="row" style="padding-top:10px"><button class="btn secondary small" id="testVoice">Test the voice</button>' +
        '<button class="btn secondary small" id="refreshVoices">Refresh voice list</button></div>' +
      '<p class="small muted" style="margin:6px 0 0">This device is sharing ' + plural(list.length, "English voice") + " with the app.</p>" +
      '<p class="small" id="voiceNote" role="status" style="color:var(--accent-2-text);margin:8px 0 0"></p>' +
      '<details style="margin-top:6px"><summary>Want a less robotic voice?</summary><div class="small">' +
        (rec ? "<p><b>Orbit's recorded voice</b> (the first choice above) sounds natural on every device. If a recording can't load, for example when you're offline and haven't heard that question before, the app uses a device voice instead.</p>" : "") +
        "<p>The other voices come from your device, and what this app can use depends on the device:</p>" +
        '<ul class="facts">' +
          "<li><b>iPhone and iPad:</b> Apple lets web pages use only the built-in voices. Voices you download in Settings &rarr; Accessibility &rarr; Read &amp; Speak (Enhanced, Premium) and Siri voices are kept for Apple's own features, so they won't appear here. Try the voices in the list above and pick the one you like best.</li>" +
          "<li><b>Mac:</b> the same applies in Safari: only the built-in voices. In Chrome, try the <i>Google US English</i> voice (needs internet).</li>" +
          "<li><b>Android:</b> Settings &rarr; search for <i>Text-to-speech</i>. Choose <i>Speech Services by Google</i>, then install English voice data and pick a voice. Close and reopen this app afterward.</li>" +
          "<li><b>Windows:</b> open this app in <b>Microsoft Edge</b>. It has natural voices, like <i>Microsoft Ava Online (Natural)</i>, while you're online.</li>" +
          "<li><b>Chromebook:</b> try the <i>Google US English</i> or <i>Google UK English</i> voices (they need internet).</li>" +
        "</ul></div></details></div>";
  }
  function settings(notice) {
    var s = Store.settings();
    var rounds = Store.rounds().length, facts = Object.keys(Store.allFacts()).length;
    var misses = E.missed().length;
    function sw(id, on, title, help) {
      return '<label class="switch"><input type="checkbox" id="' + id + '"' + (on ? " checked" : "") + "><span><b>" + title + "</b><small>" + help + "</small></span></label>";
    }
    function seg(key, opts, cur, label) {
      return '<div class="seg two" role="group" aria-label="' + label + '">' + opts.map(function (o) {
        return '<button type="button" data-' + key + '="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + o[1] + "<small>" + o[2] + "</small></button>";
      }).join("") + "</div>";
    }
    render(
      "<h1>Settings</h1>" +
      '<div class="card"><h3>Level</h3>' + seg("level", [["el", "Elementary", "Minor &amp; Elementary"], ["mid", "Middle", "Middle Division"]], E.level(), "Level") +
        '<p class="small muted" style="margin:8px 0 0"><b>Elementary</b> plays 16-question Lightning Rounds. <b>Middle</b> plays 18-question Lightning Rounds, adds the Worldwide Government category and harder questions.</p>' +
        (E.level() === "el" ? '<div style="margin-top:10px">' + sw("harder", s.harder, "💪 Harder questions too", "Also practice the Middle questions (" + plural(E.extraCount(), "more question") + "). Worldwide Government stays Middle only.") + "</div>" : "") +
        '<h3 style="margin-top:14px">Events from</h3>' + seg("range", [["local", "Local", "Jan 1 &ndash; Sep 30"], ["nat", "Nationals", "All of 2026"]], E.range(), "Events from") +
        '<p class="small muted" style="margin:8px 0 0">Local tournaments ask about January 1 to September 30. The National Tournament asks about the whole year.</p></div>' +
      '<div class="card">' +
        sw("speak", s.speak, "🗣️ Read it to me", Speak.supported() ? "Each question and its choices are read aloud twice, like at a tournament. The 15 seconds start after the second reading."
          : "This device can't read aloud, so questions are shown on screen only.") +
        sw("timer", s.timer, "⏱️ 15-second timer", "Each question in a round gets 15 seconds, like a real round. Turn off to take as long as you like.") +
        sw("sound", s.sound, "🔊 Sound effects", "Stamps, cheers and page flips.") +
        '<div class="row" style="padding-top:10px"><button class="btn secondary small" id="test">Test the sound</button></div><p class="small" id="soundNote" role="status" style="color:var(--accent-2-text);margin:8px 0 0"></p>' +
      "</div>" + voiceCard(s) +
      '<div class="card"><span class="tape" style="left:64%"></span><h3>Your progress</h3><p>' + plural(facts, "question") + " practiced, " + plural(rounds, "round") + " played. Progress is saved only on this device.</p>" +
        '<div id="resetArea"><div class="row"><button class="btn secondary" id="resetMisses"' + (misses ? "" : " disabled") + ">Reset my misses" + (misses ? " (" + misses + ")" : "") + "</button>" +
        '<button class="btn secondary" id="reset">Reset my progress</button></div></div>' +
        (notice ? '<p class="small" role="status" style="color:var(--right-text);font-weight:800;margin:10px 0 0">' + notice + "</p>" : "") +
        '<p class="small muted" style="margin:10px 0 0">Reset my misses empties the Review My Misses list but keeps everything else. Reset my progress erases all progress and round scores (these settings stay).</p></div>',
      notice !== undefined   // stay in place after a reset or Cancel
    );
    on("#speak", "change", function (e) { Store.set("speak", e.target.checked); Sound.tap(); if (!e.target.checked) Speak.stop(); });
    on("#harder", "change", function (e) { Store.set("harder", e.target.checked); Sound.tap(); settings(""); });
    on("#timer", "change", function (e) { Store.set("timer", e.target.checked); Sound.tap(); });
    on("#sound", "change", function (e) { Store.set("sound", e.target.checked); if (e.target.checked) Sound.correct(6); });
    on("#test", "click", function () {
      // Say on the page what happened (no pop-up dialogs: some app previews and home-screen apps block them).
      var n = app.querySelector("#soundNote");
      var msg = !Store.settings().sound ? "Sound is off. Turn on Sound effects first."
        : !Sound.available() ? "Sorry, this browser can't play sound effects."
        : "🔊 Playing a test sound. Can't hear it? Turn the volume up. On an iPhone or iPad, also check that the silent switch is off.";
      if (Store.settings().sound) Sound.correct(6);
      if (n) n.textContent = msg;
    });
    on("[data-level]", "click", function (e) { Sound.tap(); Store.set("level", e.currentTarget.getAttribute("data-level")); settings(""); });
    on("[data-range]", "click", function (e) { Sound.tap(); Store.set("range", e.currentTarget.getAttribute("data-range")); settings(""); });
    on("#voice", "change", function (e) { Store.set("voice", e.target.value); testVoice(); });
    on("[data-rate]", "click", function (e) { Store.set("rate", +e.currentTarget.getAttribute("data-rate")); settings(""); testVoice(); });
    on("#testVoice", "click", testVoice);
    on("#refreshVoices", "click", function () {
      Sound.tap();
      try { window.speechSynthesis.getVoices(); } catch (e) {}
      setTimeout(function () { settings(""); var n = app.querySelector("#voiceNote"); if (n) n.textContent = "Voice list refreshed."; }, 400);
    });
    function testVoice() {
      var n = app.querySelector("#voiceNote");
      if (n) n.textContent = "If you can't hear me, check that the volume is up and the device isn't on silent.";
      Speak.readItem({ id: "greeting", text: "Hi, reporter! This is how I will read each question. Listen closely!" }, 1);
    }
    /* Ask "Are you sure?" inside the page instead of a browser pop-up, which some
       app previews and home-screen apps block (they silently answer "no"). */
    function ask(question, yesLabel, action, done) {
      var area = app.querySelector("#resetArea");
      area.innerHTML = '<div class="feedback no plain" role="alertdialog" aria-label="Are you sure?"><div class="head">Are you sure?</div>' + question +
        '<div class="row" style="margin-top:10px"><button class="btn" id="confirmYes">' + yesLabel + "</button>" +
        '<button class="btn secondary" id="confirmNo">Cancel</button></div></div>';
      area.querySelector("#confirmNo").addEventListener("click", function () { settings(""); });
      area.querySelector("#confirmYes").addEventListener("click", function () { action(); Sound.tap(); settings(done); });
      area.querySelector("#confirmNo").focus();
    }
    on("#resetMisses", "click", function () {
      ask("This clears your Review My Misses list. Everything else stays.", "Yes, reset my misses",
        function () { Store.clearMisses(); }, "Done! Your misses list is empty.");
    });
    on("#reset", "click", function () {
      ask("This erases all your progress and round scores on this device. It can't be undone.", "Yes, erase everything",
        function () { Store.reset(); }, "Done! All progress was erased.");
    });
  }

  /* ---------- About ---------- */
  function about() {
    render(
      "<h1>About</h1>" +
      '<div class="card"><span class="tape"></span><h3>How CURRENT EVENTS is played</h3>' +
        "<p>Current Events is about the news: government, the world, business, disasters, entertainment, science, sports and the people we lost this year. A reader announces the category, then reads a question and four choices twice. You have 15 seconds to circle A, B, C or D.</p>" +
        "<p><b>Lightning Round:</b> Elementary players answer 16 questions (4 worth 2 points, 4 worth 4, and 8 worth 6). Middle and older players answer 18 (6 each worth 2, 4 and 6). A wrong answer scores 0. The best score is 72.</p>" +
        "<p><b>Wager Round</b> (Middle Division and up at tournaments): 12 questions, 3 from each of 4 categories. After hearing the category, you bet 6, 4 or 2. Right wins your bet; wrong loses half of it. You may abstain twice for 0 points; each abstain after that is &minus;3. At a tournament, leaving the bet blank scores +2 if right and &minus;3 if wrong; this app always asks for a bet. The best score is 72.</p>" +
        '<p style="margin:0"><b>Which news?</b> Local tournaments ask about January 1 to September 30, 2026. The National Tournament asks about all of 2026. Choose in <a href="#/settings">Settings</a>.</p></div>' +
      '<div class="card"><span class="tape" style="left:20%"></span><h3>Where the questions come from</h3>' +
        "<p>The Academic Games Leagues of America (AGLOA) doesn't publish practice questions for Current Events, so every question in this app was written for it from news reports about 2026 and checked against at least one source. Tap <b>Study 2026</b> to see each story with its source.</p>" +
        '<p>The rules come from AGLOA\'s <a href="https://agloa.org/ce-docs/" target="_blank" rel="noopener">Current Events Rules and Documents</a> (2025-26).</p>' +
        '<p class="small muted" style="margin:0">Real tournament questions will be different. These are practice. Hard news is told in calm, simple words. This app is not made by AGLOA.</p></div>' +
      '<p class="small muted">Read-aloud, timer, sound and reset options are in <a href="#/settings">Settings</a>.</p>' +
      orbit("Hi! I'm <b>Orbit</b>, your news reporter. Let's cover the big stories!")
    );
  }

  function notFound() { render("<h1>Page not found</h1>" + orbit("Oops! Let's head home.", "oops") + '<a class="btn" href="#/">Home</a>'); }

  /* ---------- router ---------- */
  function route() {
    if (ignoreHash) { ignoreHash = false; return; }
    if (taskNeedsAsk() && location.hash !== task.hash) {
      var target = location.hash || "#/";
      ignoreHash = true; location.hash = task.hash;     // stay on the task...
      askQuit(target);                                  // ...and ask before leaving
      return;
    }
    if (task && location.hash !== task.hash) endTask();
    Speak.stop();
    var h = location.hash.replace(/^#\/?/, "").split("/");
    Array.prototype.forEach.call(document.querySelectorAll(".topnav a"), function (a) {
      a.classList.toggle("active", a.getAttribute("href") === "#/" + (h[0] || ""));
    });
    switch (h[0]) {
      case "": return home();
      case "lightning": return lightningIntro();
      case "wager": return wagerIntro();
      case "drills": return drillsMenu();
      case "months": return monthsMenu();
      case "drill": return drill(h[1] || "mix");
      case "review": return reviewMenu();
      case "study":
        if (h[1] === "by-month" || h[1] === "by-cat") { Store.set("studyBy", h[1] === "by-cat" ? "cat" : "month"); return studyHome(); }
        if ((h[1] === "m" || h[1] === "c") && h[2]) return studyPage(h[1], h[2]);
        return studyHome();
      case "settings": return settings();
      case "about": return about();
      default: return notFound();
    }
  }
  /* Let pinned headers sit right under the top bar, whatever its height. */
  function measureTopbar() {
    var bar = document.querySelector(".topbar");
    if (bar) document.documentElement.style.setProperty("--topbar-h", bar.offsetHeight + "px");
  }
  window.addEventListener("resize", measureTopbar);
  measureTopbar();

  Speak.onVoices(function () { if (/^#\/settings/.test(location.hash) && !document.querySelector("#resetArea .feedback")) settings(""); });

  window.addEventListener("hashchange", route);
  route();
})();
