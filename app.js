/* 붕괴: 스타레일 세팅 가이드 — 렌더링 로직 */
(function () {
  "use strict";

  var CHARS = (window.HSR_CHARS || []).slice();
  var EIDO = window.HSR_EIDO || {};
  var IC = window.HSR_ICONS || { c: {}, l: {}, r: {} };
  var EL_COLOR = {
    "물리": "#dfe0e8", "화염": "#ff7a4d", "얼음": "#7fd0ff", "번개": "#b98bff",
    "바람": "#4fe0b0", "양자": "#7b6bff", "허수": "#f4d96b"
  };
  var EL_ORDER = ["물리", "화염", "얼음", "번개", "바람", "양자", "허수"];
  var PATH_ORDER = ["파멸", "수렵", "지식", "화합", "공허", "보존", "풍요", "기억", "환락", "종말"];
  var TIER_LABEL = { low: "가성비", mid: "준종결", top: "종결" };
  var TIERS = ["low", "mid", "top"];
  var SLOT = ["몸통", "다리", "구체", "매듭"];

  var state = { q: "", el: null, path: null, st: null, view: "tier", open: null, tier: "top", compare: false };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function isUp(c) { return !!c.up; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m];
    });
  }

  /* ── 아이콘 ── */
  var FB = { c: "✦", l: "◈", r: "❖" };

  function normName(n) {
    return String(n || "")
      .replace(/\s*\(예상\)/g, "")
      .replace(/\([^)]*\)/g, "")
      .replace(/\bS\d\b/g, "")
      .replace(/\s*또는.*$/, "")
      .replace(/\s*(4|2)\s*$/, "")
      .trim();
  }

  function iconSrc(kind, name) {
    var map = IC[kind] || {};
    var direct = String(name || "").trim();
    if (map[direct]) return map[direct];
    var base = normName(direct);
    if (map[base]) return map[base];
    // "세트 2 + 세트 2" 처럼 조합 표기 → 조각별로 다시 시도
    var parts = direct.split("+");
    for (var i = 0; i < parts.length; i++) {
      var p = normName(parts[i]);
      if (map[p]) return map[p];
    }
    return null;
  }

  function iconHtml(kind, name, cls) {
    var src = iconSrc(kind, name);
    var f = '<span class="ic-fb ' + (cls || "") + '">' + FB[kind] + "</span>";
    if (!src) return f;
    return '<img class="ic ' + (cls || "") + '" src="' + src + '" alt="" loading="lazy" decoding="async" ' +
      'onerror="this.outerHTML=\'<span class=&quot;ic-fb ' + (cls || "") + '&quot;>' + FB[kind] + '</span>\'">';
  }

  /* 세트 이름에서 조각 아이콘(최대 2개) */
  function setIcons(name) {
    var parts = String(name || "").split("+").slice(0, 2);
    var out = "";
    parts.forEach(function (p) {
      var tested = normName(p);
      var src = IC.r[tested];
      if (src) out += '<img class="ic i-set" src="' + src + '" alt="" loading="lazy" decoding="async" ' +
        'onerror="this.outerHTML=\'<span class=&quot;ic-fb i-set&quot;>❖</span>\'">';
      else out += '<span class="ic-fb i-set">❖</span>';
    });
    return out;
  }

  function charIcon(name, cls) {
    var src = IC.c[String(name || "").trim()];
    if (!src) return '<span class="ic-fb ' + (cls || "") + '">✦</span>';
    return '<img class="ic ' + (cls || "") + '" src="' + src + '" alt="" loading="lazy" decoding="async" ' +
      'onerror="this.outerHTML=\'<span class=&quot;ic-fb ' + (cls || "") + '&quot;>✦</span>\'">';
  }

  /* ── 필터 칩 ── */
  function buildFilters() {
    var elBox = $("#elFilter");
    elBox.dataset.label = "속성";
    var elHtml = '<button class="chip on" data-el="" type="button">전체</button>';
    EL_ORDER.forEach(function (e) {
      if (!CHARS.some(function (c) { return c.el === e; })) return;
      elHtml += '<button class="chip" data-el="' + e + '" type="button">' +
        '<span class="dot" style="color:' + EL_COLOR[e] + ';background:' + EL_COLOR[e] + '"></span>' + e + "</button>";
    });
    elBox.innerHTML = elHtml;

    var pathBox = $("#pathFilter");
    pathBox.dataset.label = "운명의 길";
    var pHtml = '<button class="chip on" data-path="" type="button">전체</button>';
    PATH_ORDER.forEach(function (p) {
      if (!CHARS.some(function (c) { return c.path === p; })) return;
      pHtml += '<button class="chip" data-path="' + p + '" type="button">' + p + "</button>";
    });
    pathBox.innerHTML = pHtml;

    var stBox = $("#statusFilter");
    stBox.dataset.label = "구분";
    stBox.innerHTML = '<button class="chip on" data-st="" type="button">전체</button>' +
      '<button class="chip" data-st="rel" type="button">출시</button>' +
      '<button class="chip" data-st="up" type="button">출시 예정 <b>' +
      CHARS.filter(isUp).length + "</b></button>";

    elBox.addEventListener("click", function (e) {
      var b = e.target.closest(".chip"); if (!b) return;
      state.el = b.dataset.el || null;
      $$(".chip", elBox).forEach(function (x) { x.classList.toggle("on", x === b); });
      render();
    });
    pathBox.addEventListener("click", function (e) {
      var b = e.target.closest(".chip"); if (!b) return;
      state.path = b.dataset.path || null;
      $$(".chip", pathBox).forEach(function (x) { x.classList.toggle("on", x === b); });
      render();
    });
    stBox.addEventListener("click", function (e) {
      var b = e.target.closest(".chip"); if (!b) return;
      state.st = b.dataset.st || null;
      $$(".chip", stBox).forEach(function (x) { x.classList.toggle("on", x === b); });
      render();
    });
  }

  /* ── 카드 ── */
  function filtered() {
    var q = state.q.trim().toLowerCase();
    return CHARS.filter(function (c) {
      if (state.el && c.el !== state.el) return false;
      if (state.path && c.path !== state.path) return false;
      if (state.st === "up" && !isUp(c)) return false;
      if (state.st === "rel" && isUp(c)) return false;
      if (!q) return true;
      return (c.nm + " " + c.role + " " + c.el + " " + c.path + " " + c.id + " " + (c.ver || "") + " " + (c.up || "")).toLowerCase().indexOf(q) >= 0;
    });
  }

  function stars(n) { return n === 5 ? "5★" : "4★"; }

  function cardHtml(c, i) {
    var col = EL_COLOR[c.el] || "#fff";
    return '<button class="card' + (isUp(c) ? " is-up" : "") + '" type="button" data-id="' + c.id + '" style="--elc:' + col + ';animation-delay:' + Math.min(i * 22, 260) + 'ms">' +
      (isUp(c) ? '<span class="up-flag">' + esc(c.up) + "</span>" : "") +
      '<div class="card-top">' +
      '<div class="card-ava">' + charIcon(c.nm, "i-ava") + "</div>" +
      '<div class="card-title"><h3>' + esc(c.nm) + ' <span class="rar">' + stars(c.rar) + "</span></h3>" +
      '<div class="badges"><span class="badge el"><span class="dot"></span>' + esc(c.el) + "</span>" +
      '<span class="badge">' + esc(c.path) + "</span></div></div>" +
      (c.ver ? '<span class="ver">' + esc(c.ver) + "</span>" : "") + "</div>" +
      '<p class="line">' + esc(c.line) + "</p>" +
      '<div class="card-foot"><span>' + esc(c.role) + "</span><span><b>3</b>단계 세팅</span></div>" +
      "</button>";
  }

  function render() {
    var list = filtered();
    var grid = $("#grid");
    grid.innerHTML = list.map(cardHtml).join("");
    $("#resultCount").textContent = list.length;
    $("#empty").hidden = list.length > 0;
    $$(".card", grid).forEach(function (el) {
      el.addEventListener("click", function () { openDetail(el.dataset.id); });
    });
  }

  /* ── 상세 공통 ── */
  function badge(c) {
    var col = EL_COLOR[c.el] || "#fff";
    return '<span class="badge el" style="--elc:' + col + '"><span class="dot"></span>' + esc(c.el) + "</span>" +
      '<span class="badge">' + esc(c.path) + "</span>" +
      '<span class="badge">' + esc(c.role) + "</span>" +
      '<span class="badge">' + stars(c.rar) + "</span>" +
      (c.ver ? '<span class="badge ver-badge">' + esc(c.ver) + "</span>" : "") +
      (isUp(c) ? '<span class="badge up-badge">출시 전 (예상 세팅)</span>' : "");
  }

  function findChar(id) {
    for (var i = 0; i < CHARS.length; i++) if (CHARS[i].id === id) return CHARS[i];
    return null;
  }

  function tag(t, show) {
    return show ? '<span class="tag ' + t + '">' + TIER_LABEL[t] + "</span>" : "";
  }

  /* ── 섹션 머리 ── */
  function secHead(ico, title, sub) {
    return '<div class="sec-h"><span class="ico">' + ico + "</span><h3>" + title + "</h3>" +
      (sub ? '<span class="sec-sub">' + sub + "</span>" : "") + "</div>";
  }

  /* ── 돌파 · 전광 효율 ── */
  function eidoBlock(c) {
    var e = EIDO[c.id];
    if (!e) return "";
    var cards = [
      ["low", "가성비 추천선", e.v, e.vn],
      ["mid", "여유 시 추천선", e.s, e.sn],
      ["top", "그 이상 투자", e.h, e.hn]
    ].map(function (x) {
      return '<div class="ecard ' + x[0] + '"><span class="ec-k">' + x[1] + "</span>" +
        '<span class="ec-r">' + esc(x[2]) + "</span><p>" + esc(x[3]) + "</p></div>";
    }).join("");

    var rows = (e.p || []).map(function (p) {
      var a = p.a || 0;
      var star = "";
      for (var i = 1; i <= 3; i++) star += '<i class="' + (i <= a ? "on" : "") + '">★</i>';
      return "<tr><td class=\"c-pt\"><b>" + esc(p.r) + "</b></td><td>" + esc(p.t) + "</td>" +
        '<td class="c-st"><span class="stars-mini">' + star + "</span></td></tr>";
    }).join("");

    var tbl = rows
      ? '<table class="tbl eido-tbl"><thead><tr><th class="c-pt">돌파</th><th>효과 · 의미</th><th class="c-st">체감</th></tr></thead><tbody>' + rows + "</tbody></table>"
      : '<p class="none-note">출시 후 성혼 효과가 공개되면 이 표에 1·2·6돌 효율을 채웁니다.</p>';

    return '<section class="sec">' + secHead("◆", "돌파 · 전광 효율", e.src === "미공개" ? "출시 전" : "가성비 → 어디까지") +
      '<div class="ecards">' + cards + "</div>" + tbl + "</section>";
  }

  /* ── 광추 표 ── */
  function lcBlock(c, tier, showTag) {
    var x = c.lc[tier];
    var rk = x.r.charAt(0) === "5" ? "s5" : x.r.charAt(0) === "4" ? "s4" : "s3";
    var rows = '<tr class="is-pick"><td class="c-ico">' + iconHtml("l", x.n) + "</td>" +
      '<td class="c-name"><b>' + esc(x.n) + '</b><span class="pick">추천</span>' +
      "<small>" + esc(x.w) + "</small></td>" +
      '<td class="c-rank"><span class="sub-tag ' + rk + '">' + esc(x.r) + " · " + esc(x.s) + "</span></td></tr>";
    (x.a || []).forEach(function (a) {
      rows += '<tr><td class="c-ico">' + iconHtml("l", a) + "</td>" +
        '<td class="c-name"><span class="alt">' + esc(a) + '</span><span class="pick alt-tag">대체</span></td>' +
        '<td class="c-rank"></td></tr>';
    });
    return '<section class="sec">' + secHead("◈", "광추", showTag ? TIER_LABEL[tier] : "") +
      '<table class="tbl lc-tbl"><thead><tr><th class="c-ico"></th><th>광추</th><th class="c-rank">등급</th></tr></thead>' +
      "<tbody>" + rows + "</tbody></table></section>";
  }

  /* ── 유물 표 ── */
  function relBlock(c, tier, showTag) {
    var r = c.rel[tier];
    var mains = r.main.map(function (m, i) {
      return "<td>" + esc(m) + "</td>";
    }).join("");
    var tgts = r.tgt.map(function (t) { return '<span class="t">' + esc(t) + "</span>"; }).join("");
    return '<section class="sec">' + secHead("✦", "유물 · 장신구", showTag ? TIER_LABEL[tier] : "") +
      '<table class="tbl rel-tbl"><tbody>' +
      '<tr><th class="c-k">터널 유물</th><td><span class="set-cell">' + setIcons(r.set) + "<span>" + esc(r.set) + "</span></span></td></tr>" +
      '<tr><th class="c-k">차원 장신구</th><td><span class="set-cell">' + setIcons(r.planar) + "<span>" + esc(r.planar) + "</span></span></td></tr>" +
      "</tbody></table>" +
      '<div class="tbl-cap">주옵션</div>' +
      '<table class="tbl main-tbl"><thead><tr><th>몸통</th><th>다리</th><th>구체</th><th>매듭</th></tr></thead>' +
      "<tbody><tr>" + mains + "</tr></tbody></table>" +
      '<div class="kv"><span class="kv-k">부옵션</span><span class="kv-v">' + esc(r.subs) + "</span></div>" +
      '<div class="kv kv-tgt"><span class="kv-k">목표</span><span class="tgts">' + tgts + "</span></div>" +
      "</section>";
  }

  /* ── 파티 표 ── */
  function partyBlock(c, tier, showTag) {
    var p = c.party[tier];
    var cells = p.m.map(function (nm, i) {
      return '<td class="pcell' + (i === 0 ? " main" : "") + '"><span class="pc"><span class="pc-ic">' + charIcon(nm) + "</span>" +
        '<span class="pc-nm">' + esc(nm) + "</span></span></td>";
    }).join("");
    return '<section class="sec">' + secHead("▣", "파티", showTag ? TIER_LABEL[tier] : "") +
      '<table class="tbl party-tbl"><tbody><tr>' + cells + "</tr></tbody></table>" +
      '<p class="note">' + esc(p.note) + "</p></section>";
  }

  /* ── 3단계 비교 표 ── */
  function tierCellLc(c, t) {
    var x = c.lc[t];
    return '<div class="cc-lc">' + iconHtml("l", x.n) + "<span><b>" + esc(x.n) + "</b>" +
      '<i class="dim">' + esc(x.r) + " · " + esc(x.s) + "</i></span></div>";
  }
  function tierCellRel(c, t) {
    var r = c.rel[t];
    return '<div class="cc-set"><span class="cc-ic">' + setIcons(r.set) + "</span><span>" + esc(r.set.replace(/\s*\+\s*/g, " + ")) + "</span></div>" +
      '<div class="cc-set"><span class="cc-ic">' + setIcons(r.planar) + "</span><span>" + esc(r.planar) + "</span></div>";
  }
  function tierCellMain(c, t) {
    return '<div class="cc-main">' + c.rel[t].main.map(function (m, i) {
      return '<span><i class="dim">' + SLOT[i] + "</i>" + esc(m) + "</span>";
    }).join("") + "</div>";
  }
  function tierCellParty(c, t) {
    return '<div class="cc-party">' + c.party[t].m.map(function (nm, i) {
      return '<span class="cp' + (i === 0 ? " main" : "") + '" title="' + esc(nm) + '">' +
        charIcon(nm, "i-party") + '<i>' + esc(nm) + "</i></span>";
    }).join("") + "</div>";
  }
  function tierCellsTgt(c, t) {
    return c.rel[t].tgt.map(function (x) { return '<span class="t">' + esc(x) + "</span>"; }).join("");
  }

  function compareTable(c) {
    return '<section class="sec sec-cmp">' + secHead("≣", "3단계 비교", "가성비 · 준종결 · 종결") +
      '<div class="cmp-scroll"><table class="tbl cmp-tbl"><thead><tr><th class="cmp-k"></th>' +
      TIERS.map(function (t) { return "<th>" + tag(t, true) + "</th>"; }).join("") +
      "</tr></thead><tbody>" +
      "<tr><th class=\"cmp-k\">광추</th>" + TIERS.map(function (t) { return "<td>" + tierCellLc(c, t) + "</td>"; }).join("") + "</tr>" +
      "<tr><th class=\"cmp-k\">터널 유물</th>" + TIERS.map(function (t) { return "<td>" + tierCellRel(c, t) + "</td>"; }).join("") + "</tr>" +
      "<tr><th class=\"cmp-k\">주옵션</th>" + TIERS.map(function (t) { return "<td>" + tierCellMain(c, t) + "</td>"; }).join("") + "</tr>" +
      "<tr><th class=\"cmp-k\">부옵션</th>" + TIERS.map(function (t) { return "<td class=\"cc-sub\">" + esc(c.rel[t].subs) + "</td>"; }).join("") + "</tr>" +
      "<tr><th class=\"cmp-k\">목표 스탯</th>" + TIERS.map(function (t) { return "<td><div class=\"tgts\">" + tierCellsTgt(c, t) + "</div></td>"; }).join("") + "</tr>" +
      "<tr><th class=\"cmp-k\">파티</th>" + TIERS.map(function (t) { return "<td>" + tierCellParty(c, t) + "</td>"; }).join("") + "</tr>" +
      "</tbody></table></div>" +
      "</section>";
  }

  function renderBody() {
    var c = state.open;
    var body = $("#mBody");
    if (!c) return;
    if (state.compare) {
      body.classList.add("compare");
      body.innerHTML = eidoBlock(c) + compareTable(c);
      $$("#mTiers button").forEach(function (x) { x.classList.remove("on"); });
    } else {
      body.classList.remove("compare");
      var t = state.tier;
      body.innerHTML = eidoBlock(c) + lcBlock(c, t, true) + relBlock(c, t, true) + partyBlock(c, t, true);
      $$("#mTiers button").forEach(function (x) { x.classList.toggle("on", x.dataset.tier === t); });
    }
    $("#mTiers").style.opacity = state.compare ? ".45" : "1";
    $("#mTiers").style.pointerEvents = state.compare ? "none" : "auto";
  }

  function openDetail(id) {
    var c = findChar(id);
    if (!c) return;
    state.open = c;
    state.compare = state.view === "all";
    $("#mCompare").checked = state.compare;
    $("#mName").textContent = c.nm;
    var av = $("#mAvatar");
    if (av) av.innerHTML = charIcon(c.nm, "i-hero");
    $("#mBadges").innerHTML = badge(c);
    $("#mLine").textContent = c.line;
    $("#mHead").style.setProperty("--elc", EL_COLOR[c.el] || "#fff");
    $("#mHead").style.background = "radial-gradient(120% 100% at 0% 0%," +
      hexA(EL_COLOR[c.el], 0.22) + " 0%,transparent 62%)";
    $("#mTip").innerHTML = "<b>운용 팁</b>" + esc(c.tip);
    var nt = $("#mNotice");
    if (c.notice) { nt.innerHTML = "<b>" + esc(c.up || "출시 전") + " · 예상 세팅</b>" + esc(c.notice); nt.hidden = false; }
    else { nt.hidden = true; nt.innerHTML = ""; }
    $$("#mTiers button").forEach(function (x) {
      x.classList.toggle("on", x.dataset.tier === state.tier);
    });
    var m = $("#modal");
    m.hidden = false;
    document.body.style.overflow = "hidden";
    renderBody();
    if (history.replaceState) history.replaceState(null, "", "#" + c.id);
    var panel = $(".modal-panel");
    if (panel) panel.scrollTop = 0;
    $("#mClose").focus({ preventScroll: true });
  }

  function hexA(hex, a) {
    if (!hex) return "rgba(255,255,255,0.1)";
    var h = hex.replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return "rgba(" + r + "," + g + "," + b + "," + a + ")";
  }

  function closeDetail() {
    $("#modal").hidden = true;
    state.open = null;
    document.body.style.overflow = "";
    if (history.replaceState) history.replaceState(null, "", location.pathname + location.search);
  }

  /* ── 이벤트 ── */
  function bind() {
    $("#q").addEventListener("input", function (e) { state.q = e.target.value; render(); });
    $("#resetBtn").addEventListener("click", function () {
      state.q = ""; state.el = null; state.path = null; state.st = null;
      $("#q").value = "";
      $$("#elFilter .chip").forEach(function (x) { x.classList.toggle("on", !x.dataset.el); });
      $$("#pathFilter .chip").forEach(function (x) { x.classList.toggle("on", !x.dataset.path); });
      $$("#statusFilter .chip").forEach(function (x) { x.classList.toggle("on", !x.dataset.st); });
      render(); $("#q").focus();
    });
    $$(".vt").forEach(function (b) {
      b.addEventListener("click", function () {
        state.view = b.dataset.view;
        $$(".vt").forEach(function (x) { x.classList.toggle("on", x === b); });
        state.compare = state.view === "all";
        $("#mCompare").checked = state.compare;
        if (state.open) renderBody();
      });
    });
    $$("#mTiers button").forEach(function (b) {
      b.addEventListener("click", function () {
        state.tier = b.dataset.tier;
        $$("#mTiers button").forEach(function (x) { x.classList.toggle("on", x === b); });
        renderBody();
      });
    });
    $("#mCompare").addEventListener("change", function (e) {
      state.compare = e.target.checked;
      state.view = state.compare ? "all" : "tier";
      $$(".vt").forEach(function (x) { x.classList.toggle("on", x.dataset.view === state.view); });
      renderBody();
    });
    $("#mClose").addEventListener("click", closeDetail);
    $$("[data-close]").forEach(function (el) { el.addEventListener("click", closeDetail); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !$("#modal").hidden) { closeDetail(); return; }
      if (e.key === "/" && document.activeElement !== $("#q") && $("#modal").hidden) {
        e.preventDefault(); $("#q").focus();
      }
    });
    window.addEventListener("hashchange", function () {
      var id = location.hash.replace("#", "");
      if (id) openDetail(id); else if (state.open) closeDetail();
    });
  }

  /* ── 시작 ── */
  function init() {
    if (!CHARS.length) {
      $("#grid").innerHTML = '<p style="color:#a9a2c4">데이터를 불러오지 못했습니다.</p>';
      return;
    }
    buildFilters();
    bind();
    $("#metaCount").textContent = CHARS.length + "명 수록" +
      (CHARS.some(isUp) ? " (출시 예정 " + CHARS.filter(isUp).length + ")" : "");
    render();
    var id = location.hash.replace("#", "");
    if (id) openDetail(id);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
