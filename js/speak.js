/*
 * "Read it to me": reads a question aloud twice with a short pause, like the reader at a
 * tournament. It plays Orbit's recorded voice (audio/*.mp3, listed in js/data/audio.js) when
 * there is a recording, and otherwise uses the device's built-in voices (Web Speech API).
 * If a recording can't load, it falls back to the device voice; if reading gets stuck, it moves on.
 */
(function () {
  var synth = window.speechSynthesis || null;
  var run = 0;          // bumps on every new reading, so a stopped reading never calls back
  var guard = null;

  function supported() { return !!(synth && window.SpeechSynthesisUtterance); }

  /* Some browsers stop long utterances partway, so read one sentence at a time. */
  function chunks(text) {
    var parts = String(text).replace(/\s+/g, " ").match(/[^.!?]+[.!?]+["”’')]*\s*|[^.!?]+$/g) || [text];
    return parts.map(function (s) { return s.trim(); }).filter(Boolean);
  }
  /* Rank voices so the most natural-sounding ones come first. Phones and computers come with
     very different voices; the "natural", "enhanced" and "premium" ones sound far less robotic. */
  var ROBOTIC = /espeak|compact|eloquence|novelty|albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|superstar|trinoids|whisper|wobble|zarvox|\bfred\b|junior|ralph|kathy|princess|grandma|grandpa|rocko|shelley|\bflo\b|eddy|reed|sandy/i;
  function quality(v) {
    var n = v.name || "", q = 0;
    if (/siri/i.test(n)) q += 150;   // Apple keeps Siri voices out of web pages today, but use them if that changes
    if (/natural|neural|premium|enhanced|wavenet|studio|journey/i.test(n)) q += 100;
    if (/online/i.test(n)) q += 40;
    if (/^google/i.test(n)) q += 60;
    if (/\b(samantha|ava|allison|susan|zoe|evan|nathan|joelle|noelle|karen|daniel|moira|tessa|serena|aria|jenny|guy|libby|sonia|natasha|emma|andrew|brian|michelle)\b/i.test(n)) q += 30;
    if (/^en[-_]us/i.test(v.lang)) q += 8; else if (/^en[-_](gb|au|ca|ie|nz)/i.test(v.lang)) q += 5;
    if (ROBOTIC.test(n)) q -= 120;
    return q;
  }
  function natural(v) { return quality(v) >= 60; }
  function voices() {
    if (!supported()) return [];
    var vs = (synth.getVoices() || []).filter(function (v) { return /^en([-_]|$)/i.test(v.lang); });
    return vs.sort(function (a, b) { return quality(b) - quality(a) || a.name.localeCompare(b.name); });
  }
  /* The voice chosen in Settings, or the best one available. */
  function pickVoice() {
    var want = (window.Store && Store.settings().voice) || "", list = voices();
    if (want === "device") return null;   // let the device choose its own default voice
    for (var i = 0; i < list.length; i++) if (list[i].voiceURI === want || list[i].name === want) return list[i];
    return list[0] || null;
  }

  /* ---------- Orbit's recorded voice ---------- */
  var AUDIO = window.AUDIO || {};
  var player = window.Audio ? new Audio() : null;
  var blobs = {}, blobOrder = [];     // a few recent recordings kept ready to play
  var SILENT = "data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";   // 0.1 s of silence (an empty clip may not count as playing)
  if (player) {
    player.preload = "auto"; player.setAttribute("playsinline", "");
    // iPhones and iPads only let a page play sound it started from a tap; "warm up" the player
    // and the device voice on the first tap, so a reading that starts on its own can be heard.
    // iPads count a tap only when the finger lifts (touchend, click), not on touchdown, so listen
    // for those too, and keep trying until the player has really played once.
    var EVENTS = ["pointerdown", "touchend", "click", "keydown"], spoke = false, warmed = false, trying = false;
    var warm = function (e) {
      if (!spoke && supported() && e.type !== "pointerdown") { try { var u = new SpeechSynthesisUtterance(" "); u.volume = 0; synth.speak(u); spoke = true; } catch (x) {} }
      if (warmed || (player.src && player.src !== SILENT)) { if (spoke || !supported()) done(); return; }
      if (trying) return;             // one tap sends several events; let the first try finish
      try {
        player.src = SILENT; trying = true;
        var pr = player.play();
        if (pr && pr.then) pr.then(function () { trying = false; warmed = true; if (spoke || !supported()) done(); }, function () { trying = false; });
        else warmed = true;
      } catch (x) {}
    };
    function done() { EVENTS.forEach(function (ev) { document.removeEventListener(ev, warm, true); }); }
    EVENTS.forEach(function (ev) { document.addEventListener(ev, warm, true); });
  }
  function useRecorded() { var v = window.Store ? Store.settings().voice : ""; return !v || v === "orbit"; }
  function recordingFor(id) { return id && AUDIO[id] && player ? "audio/" + AUDIO[id] : null; }
  function fetchBlob(url) {
    if (blobs[url]) return Promise.resolve(blobs[url]);
    return fetch(url).then(function (r) { if (!r.ok) throw new Error("audio " + r.status); return r.blob(); }).then(function (b) {
      var u = URL.createObjectURL(b); blobs[url] = u; blobOrder.push(url);
      while (blobOrder.length > 6) { var old = blobOrder.shift(); URL.revokeObjectURL(blobs[old]); delete blobs[old]; }
      return u;
    });
  }
  function playbackRate() {
    var r = (window.Store && +Store.settings().rate) || 0.92;
    return r < 0.86 ? 0.85 : r > 1 ? 1.12 : 1;     // Slow / Normal / Fast
  }

  function stop() {
    run++;
    if (guard) { clearTimeout(guard); guard = null; }
    if (supported()) { try { synth.cancel(); } catch (e) {} }
    if (player) { try { player.pause(); player.onended = player.onerror = null; } catch (e) {} }
  }

  /* Read a question ({ id, text }) `times` times: the recording if there is one, else the device voice. */
  function readItem(item, times, onPart, onDone) {
    var url = useRecorded() ? recordingFor(item.id) : null;
    if (!url) return readAloud(item.text, times, onPart, onDone);
    stop();
    var me = run, k = 0, fellBack = false;
    function fallback() {               // recording failed: use the device voice instead
      if (me !== run || fellBack) return; fellBack = true;
      readAloud(item.text, times - k, function (j) { if (onPart) onPart(j + k); }, onDone);
    }
    function finish() { if (me !== run) return; if (guard) { clearTimeout(guard); guard = null; } run++; if (onDone) onDone(); }
    function arm(seconds) {             // safety net in case "ended" never arrives
      if (guard) clearTimeout(guard);
      guard = setTimeout(function () { if (me === run) finish(); }, seconds * 1000);
    }
    arm(15);
    fetchBlob(url).then(function (src) {
      if (me !== run) return;
      function once() {
        if (me !== run) return;
        if (onPart) onPart(k + 1);
        player.onended = function () {
          if (me !== run) return;
          k++;
          if (k >= times) return finish();
          setTimeout(once, 900);
        };
        player.onerror = fallback;
        try {
          if (player.src !== src) player.src = src;
          player.currentTime = 0;
          player.playbackRate = playbackRate();
          if ("preservesPitch" in player) player.preservesPitch = true;
          var pr = player.play();
          if (pr && pr.catch) pr.catch(function () { if (me === run) fallback(); });
        } catch (e) { fallback(); return; }
        var dur = isFinite(player.duration) && player.duration > 0 ? player.duration : 30;
        arm(dur / playbackRate() + 8);
      }
      once();
    }, fallback);
  }
  /* Start downloading a question's recording ahead of time (e.g. the next question in a round). */
  function prefetch(item) { var url = item && useRecorded() ? recordingFor(item.id) : null; if (url) fetchBlob(url).catch(function () {}); }
  function hasRecordings() { return !!(player && Object.keys(AUDIO).length); }

  /* Read text `times` times. onPart(k) is called as reading k (1-based) starts; onDone when finished. */
  function readAloud(text, times, onPart, onDone) {
    stop();
    var me = run;
    if (!supported()) { if (onDone) onDone(); return; }
    var list = chunks(text), voice = pickVoice(), k = 0, i = 0;
    // Safety net: if the voice never reports that it finished, carry on anyway.
    var words = String(text).split(/\s+/).length;
    var budget = (words / 2.2 + 2.5) * times * 1000 + 3000;
    guard = setTimeout(function () { if (me === run) finish(); }, budget);

    function finish() {
      if (me !== run) return;
      if (guard) { clearTimeout(guard); guard = null; }
      run++;
      if (onDone) onDone();
    }
    function next() {
      if (me !== run) return;
      if (i >= list.length) {
        k++; i = 0;
        if (k >= times) return finish();
        return setTimeout(function () { if (me === run) { if (onPart) onPart(k + 1); next(); } }, 900);
      }
      var u = new SpeechSynthesisUtterance(list[i++]);
      if (voice) u.voice = voice;
      u.lang = voice ? voice.lang : "en-US";
      u.rate = (window.Store && +Store.settings().rate) || 0.92;
      u.onend = function () { next(); };
      u.onerror = function () { next(); };
      synth.speak(u);
    }
    if (onPart) onPart(1);
    next();
  }

  // Voices load in the background on some browsers; let the page know when the list changes.
  var listeners = [];
  if (supported() && synth.addEventListener) synth.addEventListener("voiceschanged", function () { listeners.forEach(function (f) { f(); }); });

  window.Speak = { supported: function () { return supported() || hasRecordings(); }, deviceVoices: supported, hasRecordings: hasRecordings,
    read: readAloud, readItem: readItem, prefetch: prefetch, stop: stop, voices: voices, natural: natural, current: function () { return supported() ? pickVoice() : null; },
    onVoices: function (f) { listeners.push(f); } };
})();
