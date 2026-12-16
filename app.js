/* 붕괴: 스타레일 세팅 가이드 — 렌더링 로직 */
(function () {
  "use strict";

  var CHARS = (window.HSR_CHARS || []).slice();
  var EL_COLOR = {
    "물리": "#dfe0e8", "화염": "#ff7a4d", "얼음": "#7fd0ff", "번개": "#b98bff",
    "바람": "#4fe0b0", "양자": "#7b6bff", "허수": "#f4d96b"
  };
  var EL_ORDER = ["물리", "화염", "얼음", "번개", "바람", "양자", "허수"];
  var PATH_ORDER = ["파멸", "수렵", "지식", "화합", "공허", "보존", "풍요", "기억", "환락", "종말"];
  var TIER_LABEL = { low: "가성비", mid: "준종결", top: "종결" };
  var TIERS = ["low", "mid", "top"];

  var state = { q: "", el: null, path: null, st: null, view: "tier", open: null, tier: "top", compare: false };

  function isUp(c) { return !!c.up; }

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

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
      (isUp(c) ? '<span class="up-flag">' + c.up + "</span>" : "") +
      '<div class="card-top"><h3>' + c.nm + ' <span class="rar">' + stars(c.rar) + "</span></h3>" +
      (c.ver ? '<span class="ver">' + c.ver + "</span>" : "") + "</div>" +
      '<div class="badges"><span class="badge el"><span class="dot"></span>' + c.el + "</span>" +
      '<span class="badge">' + c.path + "</span></div>" +
      '<p class="line">' + c.line + "</p>" +
      '<div class="card-foot"><span>' + c.role + "</span><span><b>3</b>단계 세팅</span></div>" +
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

  /* ── 상세 ── */
  function badge(c) {
    var col = EL_COLOR[c.el] || "#fff";
    return '<span class="badge el" style="--elc:' + col + '"><span class="dot"></span>' + c.el + "</span>" +
      '<span class="badge">' + c.path + "</span>" +
      '<span class="badge">' + c.role + "</span>" +
      '<span class="badge">' + stars(c.rar) + "</span>" +
      (c.ver ? '<span class="badge ver-badge">' + c.ver + "</span>" : "") +
      (isUp(c) ? '<span class="badge up-badge">출시 전 (예상 세팅)</span>' : "");
  }

  function findChar(id) {
    for (var i = 0; i < CHARS.length; i++) if (CHARS[i].id === id) return CHARS[i];
    return null;
  }

  function partyBlock(c, tier, showTag) {
    var p = c.party[tier];
    var members = p.m.map(function (nm, i) {
      return '<span class="member' + (i === 0 ? " main" : "") + '">' + nm + "</span>";
    }).join("");
    return '<div class="block"><h3><span class="ico">◆</span>파티 세팅' +
      (showTag ? '<span class="tag ' + tier + '">' + TIER_LABEL[tier] + "</span>" : "") + "</h3>" +
      '<div class="party">' + members + "</div>" +
      '<p class="note">' + p.note + "</p></div>";
  }

  function lcBlock(c, tier, showTag) {
    var x = c.lc[tier];
    var alts = (x.a || []).map(function (a) { return '<span class="c">' + a + "</span>"; }).join("");
    return '<div class="block"><h3><span class="ico">◈</span>광추 세팅' +
      (showTag ? '<span class="tag ' + tier + '">' + TIER_LABEL[tier] + "</span>" : "") + "</h3>" +
      '<div class="row"><div class="k">추천</div><div class="v">' + x.n +
      '<span class="sub-tag ' + (x.r.charAt(0) === "5" ? "s5" : x.r.charAt(0) === "4" ? "s4" : "s3") + '">' + x.r + " · " + x.s + "</span>" +
      "<small>" + x.w + "</small></div></div>" +
      (alts ? '<div class="row"><div class="k">대체</div><div class="v"><div class="chips">' + alts + "</div></div></div>" : "") +
      "</div>";
  }

  function relBlock(c, tier, showTag) {
    var r = c.rel[tier];
    var main = r.main.map(function (m, i) {
      return "<span>" + ["몸통", "다리", "구체", "매듭"][i] + " · " + m + "</span>";
    }).join('<span style="color:#4a4560"> | </span>');
    var tgts = r.tgt.map(function (t) { return '<span class="t">' + t + "</span>"; }).join("");
    return '<div class="block"><h3><span class="ico">✦</span>유물 세팅' +
      (showTag ? '<span class="tag ' + tier + '">' + TIER_LABEL[tier] + "</span>" : "") + "</h3>" +
      '<div class="row"><div class="k">터널 유물</div><div class="v">' + r.set + "</div></div>" +
      '<div class="row"><div class="k">차원 장신구</div><div class="v">' + r.planar + "</div></div>" +
      '<div class="row"><div class="k">주옵션</div><div class="v" style="font-size:.8rem;color:#c9c3de">' + main + "</div></div>" +
      '<div class="row"><div class="k">부옵션</div><div class="v" style="font-size:.82rem">' + r.subs + "</div></div>" +
      '<div class="row"><div class="k">목표 스탯</div><div class="v"><div class="tgts">' + tgts + "</div></div></div>" +
      "</div>";
  }

  function renderBody() {
    var c = state.open;
    var body = $("#mBody");
    if (!c) return;
    if (state.compare) {
      body.classList.add("compare");
      body.innerHTML = TIERS.map(function (t) {
        return '<div class="col">' +
          '<div class="tier-head"><span class="tag ' + t + '">' + TIER_LABEL[t] + "</span></div>" +
          partyBlock(c, t) + lcBlock(c, t) + relBlock(c, t) +
          "</div>";
      }).join("");
      $$("#mTiers button").forEach(function (x) { x.classList.remove("on"); });
    } else {
      body.classList.remove("compare");
      var t = state.tier;
      body.innerHTML = partyBlock(c, t) + lcBlock(c, t) + relBlock(c, t);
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
    $("#mBadges").innerHTML = badge(c);
    $("#mLine").textContent = c.line;
    $("#mHead").style.setProperty("--elc", EL_COLOR[c.el] || "#fff");
    $("#mHead").style.background = "radial-gradient(120% 100% at 0% 0%," +
      hexA(EL_COLOR[c.el], 0.22) + " 0%,transparent 62%)";
    $("#mTip").innerHTML = "<b>운용 팁</b>" + c.tip;
    var nt = $("#mNotice");
    if (c.notice) { nt.innerHTML = '<b>' + (c.up || "출시 전") + ' · 예상 세팅</b>' + c.notice; nt.hidden = false; }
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
