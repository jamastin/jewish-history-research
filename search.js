/* Site search for Where Did We Go Wrong.
   Adds a search bar at the top of every page. The index
   (search-index.js, built by build-tools/build-search-index.py)
   is loaded lazily the first time the bar is focused. */
(function () {
  "use strict";
  var script = document.currentScript;
  var base = script && script.src ? script.src.replace(/[^/]*$/, "") : "";

  var css = [
    ".wdwg-search{max-width:1060px;margin:14px auto 2px;padding:0 16px;position:relative;font-family:'Libre Franklin',system-ui,sans-serif}",
    ".wdwg-search.narrow{max-width:860px}",
    ".wdwg-search form{display:flex;gap:8px}",
    ".wdwg-search input{flex:1;min-width:0;min-height:52px;padding:10px 14px;font-size:17px;font-family:inherit;color:var(--ink,#211c15);background:var(--card,#fdfaf1);border:1.5px solid var(--rule,var(--line,#c9bb99));border-radius:0;-webkit-appearance:none;appearance:none}",
    ".wdwg-search input::placeholder{color:var(--ink,#211c15);opacity:.55}",
    ".wdwg-search input:focus{outline:2px solid var(--accent,#8a2b1d);outline-offset:1px}",
    ".wdwg-search button{min-height:52px;padding:10px 18px;font-size:14px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;font-family:inherit;color:var(--paper,#f8f2e2);background:var(--accent,#8a2b1d);border:1.5px solid var(--accent,#8a2b1d);border-radius:0;cursor:pointer}",
    ".wdwg-results{position:absolute;left:16px;right:16px;top:calc(100% + 6px);z-index:50;background:var(--card,#fdfaf1);border:1.5px solid var(--rule,var(--line,#c9bb99));box-shadow:4px 4px 0 rgba(33,28,21,.18);max-height:72vh;overflow-y:auto;-webkit-overflow-scrolling:touch}",
    ".wdwg-results[hidden]{display:none}",
    ".wdwg-count{padding:9px 14px 7px;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ink,#211c15);opacity:.65;border-bottom:1px solid var(--line,#c9bb99)}",
    ".wdwg-hit{display:block;padding:12px 14px;text-decoration:none;color:var(--ink,#211c15);border-bottom:1px solid var(--line,#c9bb99)}",
    ".wdwg-hit:last-child{border-bottom:none}",
    ".wdwg-hit:active,.wdwg-hit:hover{background:var(--paper-2,var(--paper,#f1e8d2))}",
    ".wdwg-hit-t{display:block;font-family:'Playfair Display',Georgia,serif;font-size:18px;font-weight:700;line-height:1.3}",
    ".wdwg-hit-s{display:block;font-size:14.5px;line-height:1.45;margin-top:2px;color:var(--ink,#211c15);opacity:.78}",
    ".wdwg-tag{display:inline-block;font-size:10.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:var(--accent,#8a2b1d);border:1px solid var(--accent,#8a2b1d);padding:1px 6px;margin-right:8px;vertical-align:2px}",
    ".wdwg-hit mark{background:#ffe45c;color:#1a1a1a;padding:0 1px}",
    ".wdwg-none{padding:16px 14px;font-size:16px;color:var(--ink,#211c15)}"
  ].join("\n");
  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var wrap = document.createElement("div");
  wrap.className = "wdwg-search";
  wrap.innerHTML =
    '<form role="search" action="#" method="get">' +
    '<input type="search" name="q" inputmode="search" autocomplete="off" ' +
    'placeholder="Search the research\\u2026" aria-label="Search this site">' +
    '<button type="submit">Search</button></form>' +
    '<div class="wdwg-results" hidden></div>';

  var header = document.querySelector("header.topbar, header.top");
  if (header && header.className.indexOf("top") > -1 && header.className.indexOf("topbar") === -1) {
    wrap.classList.add("narrow");
  }
  if (header && header.parentNode) {
    header.parentNode.insertBefore(wrap, header.nextSibling);
  } else {
    document.body.insertBefore(wrap, document.body.firstChild);
  }

  var input = wrap.querySelector("input");
  var panel = wrap.querySelector(".wdwg-results");
  var index = null, loading = false, timer = null;

  function loadIndex(cb) {
    if (index) { cb(); return; }
    if (loading) { var t = setInterval(function () { if (index) { clearInterval(t); cb(); } }, 60); return; }
    loading = true;
    var s = document.createElement("script");
    s.src = base + "search-index.js";
    s.onload = function () { index = window.WDWG_SEARCH_INDEX || []; cb(); };
    s.onerror = function () { index = []; cb(); };
    document.head.appendChild(s);
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function mark(text, tokens) {
    var out = esc(text);
    tokens.forEach(function (tok) {
      if (tok.length < 2) return;
      var re = new RegExp("(" + tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig");
      out = out.replace(re, "<mark>$1</mark>");
    });
    return out;
  }

  function search(q) {
    var phrase = q.trim().toLowerCase();
    var tokens = phrase.split(/[^a-z0-9]+/).filter(function (t) { return t.length > 1; });
    if (!tokens.length) { panel.hidden = true; panel.innerHTML = ""; return; }
    var hits = [];
    for (var i = 0; i < index.length; i++) {
      var e = index[i]; // [title, url, type, snippet, keywords]
      var title = e[0].toLowerCase(), snip = e[3].toLowerCase(), kw = e[4];
      var score = 0, ok = true;
      for (var j = 0; j < tokens.length; j++) {
        var tok = tokens[j], s = 0;
        if (title.indexOf(tok) > -1) s += 12;
        if (kw.indexOf(tok) > -1) s += 4;
        if (snip.indexOf(tok) > -1) s += 2;
        if (!s) { ok = false; break; }
        score += s;
      }
      if (!ok) continue;
      if (tokens.length > 1) {
        if (title.indexOf(phrase) > -1) score += 20;
        else if (kw.indexOf(phrase) > -1 || snip.indexOf(phrase) > -1) score += 6;
      }
      var bare = title.replace(/^the /, "");
      if (bare.indexOf(tokens[0]) === 0) score += 5;
      if (bare === phrase || bare.indexOf(phrase + " ") === 0 ||
          bare.indexOf(phrase + " —") === 0) score += 10;
      if (e[2] === "Topic" || e[2] === "Home") score += 7;
      if (e[2] === "Note") score -= 4;
      hits.push({ e: e, score: score });
    }
    hits.sort(function (a, b) { return b.score - a.score; });
    var total = hits.length;
    hits = hits.slice(0, 12);
    if (!total) {
      panel.innerHTML = '<div class="wdwg-none">No matches for \\u201c' + esc(q.trim()) +
        '\\u201d. Try fewer words, or a name like Rothschild or Khazar.</div>';
      panel.hidden = false;
      return;
    }
    var html = '<div class="wdwg-count">' + total + (total === 1 ? " match" : " matches") +
      " across " + index.length + " pages" + (total > 12 ? " \\u2014 showing the best 12" : "") + "</div>";
    hits.forEach(function (h) {
      html += '<a class="wdwg-hit" href="' + esc(base + h.e[1]) + '">' +
        '<span class="wdwg-hit-t"><span class="wdwg-tag">' + esc(h.e[2]) + "</span>" +
        mark(h.e[0], tokens) + "</span>" +
        (h.e[3] ? '<span class="wdwg-hit-s">' + mark(h.e[3], tokens) + "</span>" : "") +
        "</a>";
    });
    panel.innerHTML = html;
    panel.hidden = false;
  }

  function run() {
    var q = input.value;
    if (q.trim().length < 2) { panel.hidden = true; return; }
    loadIndex(function () { search(q); });
  }

  input.addEventListener("focus", function () { loadIndex(function () { if (input.value.trim().length >= 2) run(); }); });
  input.addEventListener("input", function () {
    clearTimeout(timer);
    timer = setTimeout(run, 120);
  });
  wrap.querySelector("form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    run();
    var first = panel.querySelector(".wdwg-hit");
    if (first && input.value.trim().length >= 2) window.location.href = first.href;
  });
  input.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { panel.hidden = true; input.blur(); }
  });
  document.addEventListener("click", function (ev) {
    if (!wrap.contains(ev.target)) panel.hidden = true;
  });
})();

/* Roll-up sections (James, 2026-12-18): on long pages each section
   shows its title and first picture; the text rolls up behind a
   big "Read this section" button so scrolling to a topic is quick. */
(function () {
  "use strict";
  function init() {
    if (document.querySelector(".rollup-btn")) return;
    var path = location.pathname;
    if (/\/(index\.html|topics\.html)?$/.test(path)) return;
    var main = document.querySelector("main") || document.body;
    var heads = Array.prototype.slice.call(main.querySelectorAll("h2")).filter(function (h) {
      return !h.closest("header,footer,nav,.sources,.wdwg-search");
    });
    if (heads.length < 3) return;
    var css = document.createElement("style");
    css.textContent =
      ".rollup-btn{display:block;width:100%;min-height:56px;margin:12px 0;padding:12px;font:inherit;font-size:20px;font-weight:bold;color:#fff;background:var(--accent,#8a2b1d);border:none;border-radius:8px;cursor:pointer}" +
      ".rollup-controls{display:flex;gap:10px;margin:18px 0 4px}" +
      ".rollup-controls button{flex:1;min-height:52px;font:inherit;font-size:19px;font-weight:bold;color:var(--ink,#211c15);background:var(--paper-2,var(--paper2,#efe8d8));border:2px solid var(--accent,#8a2b1d);border-radius:8px;cursor:pointer}" +
      ".rolled{display:none}";
    document.head.appendChild(css);
    var made = [];
    heads.forEach(function (h) {
      var nodes = [], n = h.nextSibling;
      while (n) {
        if (n.nodeType === 1 && (n.tagName === "H2" || n.querySelector && n.querySelector(":scope > h2"))) break;
        nodes.push(n); n = n.nextSibling;
      }
      var text = nodes.map(function (x) { return x.textContent || ""; }).join("").trim();
      if (text.length < 400) return;
      var fig = null;
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].nodeType === 1 && (nodes[i].tagName === "FIGURE" || nodes[i].querySelector && nodes[i].querySelector("figure,img.fullimg"))) { fig = nodes[i]; break; }
      }
      var wrap = document.createElement("div"); wrap.className = "rolled";
      nodes.forEach(function (x) { if (x !== fig) wrap.appendChild(x); });
      var btn = document.createElement("button");
      btn.type = "button"; btn.className = "rollup-btn"; btn.textContent = "Read this section \u25BC";
      function setOpen(open) {
        wrap.classList.toggle("rolled", !open);
        btn.textContent = open ? "Roll this section up \u25B2" : "Read this section \u25BC";
      }
      btn.addEventListener("click", function () { setOpen(wrap.classList.contains("rolled")); });
      var anchor = fig || h;
      if (fig) h.after(fig);
      anchor.after(btn); btn.after(wrap);
      made.push({ h: h, wrap: wrap, setOpen: setOpen });
    });
    if (!made.length) return;
    var bar = document.createElement("div"); bar.className = "rollup-controls";
    bar.innerHTML = '<button type="button">Open all sections</button><button type="button">Roll all up</button>';
    made[0].h.parentNode.insertBefore(bar, made[0].h);
    bar.children[0].addEventListener("click", function () { made.forEach(function (m) { m.setOpen(true); }); });
    bar.children[1].addEventListener("click", function () { made.forEach(function (m) { m.setOpen(false); }); window.scrollTo({ top: 0, behavior: "smooth" }); });
    function openHash() {
      if (!location.hash) return;
      var t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (!t) return;
      made.forEach(function (m) { if (m.h === t || m.wrap.contains(t) || m.h.contains(t)) m.setOpen(true); });
    }
    window.addEventListener("hashchange", openHash); openHash();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
