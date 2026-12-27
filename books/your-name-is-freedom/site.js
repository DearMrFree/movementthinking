/* Stand-in for the Claude-only features when this site runs on its own web address.
   Listen uses the browser's own voice. Downloads save directly.
   Ask the Book, sign-in, shared pages and registration need a server; until one is connected they stay in their offline form. */
(function () {
  if (window.claude && window.claude.use) return;
  var lineFns = [], run = 0, synth = window.speechSynthesis;
  var tts = synth && {
    speak: function (x, o) {
      var lines = (Array.isArray(x) ? x : [Object.assign({ text: x }, o || {})]).map(function (l) { return typeof l === "string" ? { text: l } : l; });
      var me = ++run, pitch = { rounded: 0.9, glassy: 0.75, airy: 1.2 };
      synth.cancel();
      return new Promise(function (ok, no) {
        var i = 0;
        tts._stop = function () { no({ code: "stopped" }); };
        (function next() {
          if (me !== run) return no({ code: "replaced" });
          if (i >= lines.length) return ok();
          var l = lines[i++], parts = String(l.text || "").match(/[^.!?]+[.!?]*["”’]?\s*/g) || [], j = 0;
          lineFns.forEach(function (f) { f({ line: i - 1, id: l.id }); });
          (function part() {
            if (me !== run) return no({ code: "replaced" });
            if (j >= parts.length) return next();
            var u = new SpeechSynthesisUtterance(parts[j++]); u.lang = "en-US"; u.pitch = pitch[l.voice] || 1; u.rate = 0.95;
            u.onend = part; u.onerror = function (e) { me === run && e.error !== "canceled" ? part() : no({ code: "stopped" }); };
            synth.speak(u);
          })();
        })();
      });
    },
    stop: function () { run++; synth.cancel(); if (tts._stop) tts._stop(); },
    onLine: function (f) { lineFns.push(f); return function () { lineFns = lineFns.filter(function (g) { return g !== f; }); }; }
  };
  var downloads = { save: function (o) { var a = document.createElement("a"); a.href = URL.createObjectURL(o.data); a.download = o.filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); return Promise.resolve(); } };
  window.claude = { use: function (n) { return Promise.resolve(n === "tts" ? tts || null : n === "downloads" ? downloads : null); } };
})();
