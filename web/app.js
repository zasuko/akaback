/* 赤ペンバック 画面 */
"use strict";
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const COLORS = [
  { c: "#e5484d", name: "赤：直す" },
  { c: "#2f6fe4", name: "青：こうしてほしい・参考" },
  { c: "#22a05b", name: "緑：ここは良い・残す" },
  { c: "#f5b700", name: "黄：注意・確認" },
  { c: "#ffffff", name: "白：暗い所に書く" },
  { c: "#111111", name: "黒：明るい所に書く" },
];
// 道具のアイコン（線画のSVG）
const svg = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  move: svg('<path d="M12 2v20M2 12h20M12 2l-3 3M12 2l3 3M12 22l-3-3M12 22l3-3M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3"/>'),
  select: svg('<rect x="4" y="4" width="16" height="16" stroke-dasharray="3 3"/>'),
  lasso: svg('<ellipse cx="12" cy="9" rx="8" ry="5" stroke-dasharray="3 3"/><path d="M7 13c-2 3 0 6 3 7"/>'),
  pen: svg('<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>'),
  arrow: svg('<path d="M5 19L19 5M10 5h9v9"/>'),
  rect: svg('<rect x="4" y="6" width="16" height="12" rx="1"/>'),
  ellipse: svg('<ellipse cx="12" cy="12" rx="8" ry="6"/>'),
  text: svg('<path d="M5 7V4h14v3M12 4v16M9 20h6"/>'),
  pin: svg('<circle cx="12" cy="9" r="6"/><path d="M12 15v6M10.5 7l1.5-1v6"/>'),
  eraser: svg('<path d="M8 20h12M3.5 14.5l9-9 7 7-6.5 6.5H8z"/><path d="M8 10l7 7"/>'),
  copy: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/>'),
  paste: svg('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4M9 11h6M9 15h4"/>'),
  undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
  redo: svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>'),
  layers: svg('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>'),
  eye: svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeoff: svg('<path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3 3.6M6.6 6.6A17 17 0 0 0 2 12s4 7 10 7a9.6 9.6 0 0 0 4.4-1"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
  up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  down: svg('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  zoom: svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 7.5v6M7.5 10.5h6"/>'),
  picker: svg('<path d="M19.5 4.5a2.1 2.1 0 0 0-3 0L14 7l-1-1-2 2 1 1-7 7v3h3l7-7 1 1 2-2-1-1 2.5-2.5a2.1 2.1 0 0 0 0-3z"/>'),
  flipH: svg('<path d="M12 3v18"/><path d="M9 7L4 12l5 5z"/><path d="M15 7l5 5-5 5z"/>'),
  flipV: svg('<path d="M3 12h18"/><path d="M7 9l5-5 5 5z"/><path d="M7 15l5 5 5-5z"/>'),
  rotL: svg('<path d="M4 4v5h5"/><path d="M4.6 9A8 8 0 1 1 6 17"/>'),
  rotR: svg('<path d="M20 4v5h-5"/><path d="M19.4 9A8 8 0 1 0 18 17"/>'),
  cutout: svg('<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>'),
  fillNone: svg('<rect x="5" y="5" width="14" height="14" rx="2"/>'),
  fillSolid: '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" stroke="currentColor" stroke-width="2"/></svg>',
  fillHalf: '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="2"/></svg>',
  line: svg('<path d="M5 19L19 5"/>'),
  ruler: svg('<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>'),
  grid: svg('<path d="M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16"/>'),
  magnet: svg('<path d="M6 3v8a6 6 0 0 0 12 0V3"/><path d="M6 7h4M14 7h4"/>'),
  hand: svg('<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5V4a1.5 1.5 0 0 1 3 0v7.5M14 11.5V6a1.5 1.5 0 0 1 3 0v8c0 4-2.5 7-6.5 7-3 0-4.5-1.5-6-4l-1.8-3a1.5 1.5 0 0 1 2.5-1.6L8 15"/>'),
};
document.querySelectorAll("[data-icon]").forEach((b) => b.insertAdjacentHTML("afterbegin", ICON[b.dataset.icon] || ""));
let FPS = 30, FPS_FIXED = false;   // 1コマの幅＝1/FPS。動画の箱から読む。読めなければ再生中のコマ間隔から測る
const SAME_FRAME = 0.045;  // 同じコマとみなす幅（秒）

const S = {
  tab: "pending", q: "", list: [],
  cur: null,        // {meta, annotations}
  fi: 0,            // 表示中のファイル番号
  data: {},         // file -> {strokes:[], pins:[], comment:""}
  overall: "", verdict: "",
  tool: "pen", color: COLORS[0].c, width: 0.006,
  fill: "none",     // 四角・丸の塗り：none=線だけ／solid=塗りつぶし／half=半透明
  drawing: null, focusPin: null,
  undo: {}, redo: {},
  dirty: false,
  sel: null,        // 選択範囲 {type:'rect'|'lasso', pts}（保存しない）
  selDraft: null,   // 選択中のドラッグ
  selItem: null,    // 移動ツールでつかんでいる書き込み
  drag: null,       // 移動・拡大のドラッグ状態
  clip: null,       // コピーした画像 {src, w, h, from, file, size}
  editing: null,    // 編集中のテキスト
};
const TEXT_SIZE = { 0.003: 0.022, 0.006: 0.032, 0.012: 0.05 };  // 細・中・太 → 文字の大きさ（画像の幅に対する割合）
const IMG_CACHE = new Map();

// 1ファイル分のデータを整える（古いデータにはレイヤーが無いので足す）
function normFile(f) {
  f.strokes ||= []; f.pins ||= []; f.comment ||= "";
  if (!f.layers || !f.layers.length) f.layers = [{ id: 1, name: "レイヤー1", visible: true }];
  if (!f.layers.some((l) => l.id === f.active)) f.active = f.layers[f.layers.length - 1].id;
  for (const x of [...f.strokes, ...f.pins]) if (x.layer == null || !f.layers.some((l) => l.id === x.layer)) x.layer = f.layers[0].id;
  return f;
}

// ------------------------------------------------------------ API
async function api(path, opt = {}) {
  const r = await fetch(path, opt);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j;
}
const post = (path, body) => api(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
// デスクトップ版（edition: "company"）の言葉づかい。AIとの連携を前提にした言い方を、人が自分で使う言い方へ置き換える
function L(s) {
  if (!S.co || (S.cur && S.cur.meta.via === "ai")) return s;   // AI からの依頼は「AIへ返す」のまま
  return String(s).replace(/AIへ返したよ ✅/g, "完了にしました ✅").replace(/直して返し直す/g, "完了し直す")
    .replace(/「AIへ返す」でチェックバックできる/g, "「完了にする」で保存できる").replace(/AIへ返す/g, "完了にする")
    .replace(/に返却済み/g, "に完了").replace(/返却済み/g, "完了");
}
function toast(msg, ms = 2200) {
  const t = $("#toast"); t.textContent = L(msg); t.classList.add("show");
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), ms);
}
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmtT = (t) => { t = Math.max(0, t || 0); return `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}`; };
const fmtDate = (iso) => iso ? iso.slice(5, 16).replace("T", " ").replace("-", "/") : "";

// ------------------------------------------------------------ 一覧
async function loadList() {
  try {
    const [list, pend] = await Promise.all([
      api(`/api/reviews?q=${encodeURIComponent(S.q)}${S.tab === "pending" ? "&status=pending" : ""}${S.tab === "trash" ? "&trashed=1" : ""}`),
      S.tab === "pending" ? null : api("/api/reviews?status=pending"),
    ]);
    S.list = list;
    $("#cntPending").textContent = (pend || list).filter((x) => x.status === "pending").length || "";
    renderList();
  } catch (e) { /* サーバー停止中 */ }
}
function renderList() {
  const el = $("#list");
  if (!S.list.length) { el.innerHTML = `<p class="sub">${{ pending: "添削待ちはありません", trash: "ゴミ箱は空です" }[S.tab] || "まだ履歴がありません"}</p>`; return; }
  let html = "", lastDay = "";
  for (const it of S.list) {
    const day = (it.created_at || "").slice(0, 10);
    if (S.tab === "all" && day !== lastDay) { html += `<div class="daysep">${day}</div>`; lastDay = day; }
    const th = it.thumb ? `style="background-image:url('${it.thumb}')"` : "";
    const vd = it.verdict ? { ok: "OK", fix: "直して", redo: "作り直し" }[it.verdict] : "";
    const tb = S.tab === "trash"
      ? `<button class="cardbtn restore" data-act="restore" title="ゴミ箱から戻す">↩ 戻す</button>`
      : `<button class="cardbtn trash" data-act="trash" title="確認不要になったのでゴミ箱へ（あとで戻せる）">${ICON.trash || "🗑"}</button>`;
    html += `<div class="card ${S.cur && S.cur.meta.id === it.id ? "cur" : ""}" data-id="${it.id}">${tb}
      <div class="th" ${th}>${it.thumb ? "" : "🎞"}</div>
      <div><div class="t">${esc(it.task)}</div>
      <div class="m">${it.inbox ? '<span title="見張るフォルダから来た依頼">📥</span> ' : ""}${esc(it.agent)} ・ ${fmtDate(it.created_at)}${it.reply_error ? ' <span title="返信フォルダへ置けませんでした">⚠返信</span>' : ""}</div>
      <div class="m">${it.status === "pending" ? "🔴 添削待ち" : L("✅ 返却済み")}${vd ? " ・ " + vd : ""} ・ ${it.count}件</div></div></div>`;
  }
  el.innerHTML = html;
}
$("#list").addEventListener("click", async (e) => {
  const c = e.target.closest(".card"); if (!c) return;
  const b = e.target.closest(".cardbtn");
  if (b) { e.stopPropagation(); return trashReview(c.dataset.id, b.dataset.act); }
  location.hash = `#/review/${c.dataset.id}`;
});
async function trashReview(id, act) {
  try { await post(`/api/reviews/${id}/${act}`, {}); }
  catch (err) { toast("できなかった：" + err.message); return; }
  if (act === "trash") {
    toast("ゴミ箱へ移した（「ゴミ箱」タブから戻せる）", 3000);
    if (S.cur && S.cur.meta.id === id) {   // 開いていた物を捨てたら、次の添削待ちへ（無ければ空の画面）
      S.dirty = false;
      const p = await api("/api/reviews?status=pending").catch(() => []);
      if (p.length) location.hash = `#/review/${p[0].id}`; else { location.hash = ""; location.reload(); return; }
    }
  } else toast("ゴミ箱から戻した", 2500);
  loadList();
}
$$(".tabs button").forEach((b) => b.onclick = () => { $$(".tabs button").forEach((x) => x.classList.toggle("on", x === b)); S.tab = b.dataset.tab; loadList(); if (S.tab === "pending") leavePast(); });
// 「添削待ち」へ切り替えたら、履歴やゴミ箱から開いていた過去のタスクは残さない（待ちがあればその先頭、無ければ空の画面）
async function leavePast() {
  if (!S.cur) return;
  const id = S.cur.meta.id;
  let p; try { p = await api("/api/reviews?status=pending"); } catch (e) { return; }
  if (p.some((x) => x.id === id)) return;
  await flushDraft();
  if (S.tab !== "pending" || !S.cur || S.cur.meta.id !== id) return;   // 待っている間に別の物を開いた
  if (p.length) location.hash = `#/review/${p[0].id}`; else closeReview();
}
$("#search").addEventListener("input", (e) => { S.q = e.target.value; clearTimeout(loadList._t); loadList._t = setTimeout(loadList, 250); });

// ------------------------------------------------------------ レビューを開く
async function openReview(id, keepFi = 0) {
  await flushDraft();
  let res;
  try { res = await api(`/api/reviews/${id}`); } catch (e) { toast("見つからない：" + id); return; }
  S.removed = res.meta.media.filter((m) => m.removed);          // ✖で外したファイル（戻せる）
  res.meta.media = res.meta.media.filter((m) => !m.removed);
  S.cur = res; $("#btnSubmit").textContent = L("AIへ返す"); S.fi = 0; S.undo = {}; S.redo = {}; S.focusPin = null;
  { const a = document.activeElement; if (a && /TEXTAREA|INPUT/.test(a.tagName) && a.id !== "search") a.blur(); }   // 前の依頼で打っていた欄の入力状態を持ち越さない
  const a = res.annotations || {};
  S.data = {};
  for (const m of [...res.meta.media, ...S.removed]) {   // 外した物の書き込みも保持（戻したとき消えないように）
    const f = (a.files || {})[m.file] || {};
    S.data[m.file] = normFile({ strokes: f.strokes, pins: f.pins, comment: f.comment, layers: f.layers, active: f.active });
  }
  S.overall = a.overall || ""; S.verdict = res.meta.verdict || "";
  $("#overall").value = S.overall;
  $$(".vbtns button").forEach((b) => b.classList.toggle("on", b.dataset.v === S.verdict));
  const m = res.meta;
  document.title = `${S.appName} - ${m.task}`;
  renderWaiting();
  $("#linkUrl").value = m.link || "";
  $("#taskinfo").innerHTML = `<b class="rename" title="クリックで名前を変える">${esc(m.task)}</b>${m.agent ? `<span class="chip ai">${esc(m.agent)}</span>` : ""}${m.project ? `<span class="chip">${esc(m.project)}</span>` : ""}<span class="chip st-${m.status}">${m.status === "pending" ? "添削待ち" : L("返却済み")}</span><span class="chip">${fmtDate(m.created_at)}</span>`;
  $("#note").innerHTML = m.note ? `<span class="who">${esc(m.agent)} より</span>${esc(m.note)}` : "";
  renderDone();
  S.fi = Math.min(keepFi, res.meta.media.length - 1);
  renderMediaTabs();
  showFile(S.fi);
  renderList();
}
async function removeMedia(file, removed) {
  await flushDraft();
  try { await post(`/api/reviews/${S.cur.meta.id}/media`, { file, removed }); }
  catch (err) { toast(err.message, 3500); return; }
  const fi = S.fi;
  await openReview(S.cur.meta.id, removed ? fi : S.cur.meta.media.length);
  toast(removed ? "このファイルを外した（タブ列の右端「外した物」から戻せる）" : "戻した", 2800);
}
function renderDone() {
  const m = S.cur.meta, box = $("#doneBox");
  $("#btnSubmit").textContent = L(m.status === "done" ? "直して返し直す" : "AIへ返す");
  if (m.status !== "done") { box.innerHTML = ""; return; }
  box.innerHTML = `✅ ${fmtDate(m.returned_at)} ${L("に返却済み")}。<br>保存先：<code>${esc(m.dir)}</code>` +
    (m.annotated || []).slice(0, 6).map((a) => `<img src="/files/${m.id}/${a}?v=${Date.now()}" title="${esc(a)}">`).join("");
}
function renderMediaTabs() {
  const el = $("#mediatabs"); const media = S.cur.meta.media;
  const hadFocus = el.contains(document.activeElement);   // 描き直しても、タブを選んでいる状態を保つ（←→で送れるように）
  $("#fileCount").textContent = media.length > 1 ? `${S.fi + 1} / ${media.length} 枚　[ ] で切替` : "";
  const rem = S.removed || [];
  const remHtml = rem.length ? `<span class="remmed">外した物：${rem.map((m) => `<button class="unrm" data-file="${esc(m.file)}" title="戻す">↩ ${esc(m.caption || m.file)}</button>`).join("")}</span>` : "";
  if (media.length < 2) { el.innerHTML = remHtml; return; }
  el.innerHTML = media.map((m, i) => {
    const d = S.data[m.file]; const has = d.strokes.length || d.pins.length || d.comment;
    const th = m.kind === "image" ? `<img src="/files/${S.cur.meta.id}/source/${encodeURIComponent(m.file)}" alt="">` : `<span class="vi">🎞</span>`;
    return `<button data-i="${i}" class="${i === S.fi ? "on" : ""}" title="${esc(m.caption || m.file)}">${th}<span class="lb">${i + 1}. ${esc(m.caption || m.file)}</span>${has ? '<span class="dot"></span>' : ""}<span class="x" data-x="${i}" title="このファイルを外す（確認不要）">✖</span></button>`;
  }).join("") + remHtml;
  if (hadFocus) { const t = el.querySelector(`button[data-i="${S.fi}"]`); if (t) t.focus({ preventScroll: true }); }
}
$("#mediatabs").addEventListener("click", (e) => {
  const x = e.target.closest(".x");
  if (x) { e.stopPropagation(); return removeMedia(S.cur.meta.media[+x.dataset.x].file, true); }
  const u = e.target.closest(".unrm");
  if (u) return removeMedia(u.dataset.file, false);
  const b = e.target.closest("button"); if (b) { b.focus({ preventScroll: true }); showFile(+b.dataset.i); }
});

const img = $("#img"), video = $("#video"), canvas = $("#canvas"), ctx = canvas.getContext("2d");
const curMedia = () => S.cur && S.cur.meta.media[S.fi];
const curData = () => S.cur && S.data[curMedia().file];
const isVideo = () => curMedia() && curMedia().kind === "video";
const mediaEl = () => (isVideo() ? video : img);
const natSize = () => isVideo() ? [video.videoWidth, video.videoHeight] : [img.naturalWidth, img.naturalHeight];

function showFile(i) {
  commitText(); setTimeout(drawOverlay, 0);
  S.fi = i; S.focusPin = null; S.sel = null; S.selDraft = null; S.selItem = null; S.drag = null;
  Z.zoom = 1; Z.px = 0; Z.py = 0;
  const m = curMedia(); if (!m) return;
  $("#empty").style.display = "none";
  $("#frame").style.display = "block";
  const src = `/files/${S.cur.meta.id}/source/${encodeURIComponent(m.file)}`;
  video.pause();
  if (m.kind === "video") {
    img.style.display = "none"; video.style.display = "block";
    video.src = src; video.onloadedmetadata = () => { layout(); renderMarks(); };
    FPS = 30; FPS_FIXED = false;   // 動画の箱から正しいコマ数を読む（読めなければ再生中に測る）
    fetch(`/api/fps/${S.cur.meta.id}/${encodeURIComponent(m.file)}`).then((r) => r.json()).then((j) => { if (j.fps > 1 && j.fps < 1000) { FPS = j.fps; FPS_FIXED = true; } }).catch(() => {});
    $("#vbar").style.display = "flex";
  } else {
    video.removeAttribute("src"); video.load(); video.style.display = "none";
    img.style.display = "block"; img.onload = tallStart; img.src = src;
    $("#vbar").style.display = "none";
  }
  $("#fileComment").value = curData().comment;
  $("#fileCap").innerHTML = (m.caption || S.cur.meta.media.length > 1) ? `<b>${S.fi + 1}枚目</b> ${esc(m.caption || m.file)}` : "";
  const tb = $(`#mediatabs button[data-i="${i}"]`); if (tb) tb.scrollIntoView({ block: "nearest", inline: "nearest" });
  renderMediaTabs(); renderPins(); redraw();
}

// ---- 拡大表示：Z.zoom は「全体表示」に対する倍率、Z.px / Z.py は中央からのずれ（画面のpx）
const Z = { zoom: 1, px: 0, py: 0, fit: 1 };
const ZMAX = 16;   // 原寸の16倍まで
function layout() {
  const st = $("#stage").getBoundingClientRect(); const [w, h] = natSize();
  if (!w || !h) return;
  const pad = 16;
  Z.fit = Math.min((st.width - pad * 2) / w, (st.height - pad * 2) / h);
  const sc = Z.fit * Z.zoom;
  const dw = Math.round(w * sc), dh = Math.round(h * sc);
  // はみ出す向きだけ動かせる。収まる向きは真ん中に戻す
  const lim = (d, s) => (d + pad * 2 > s ? (d - s) / 2 + pad : 0);
  const lx = lim(dw, st.width), ly = lim(dh, st.height);
  Z.px = Math.max(-lx, Math.min(lx, Z.px)); Z.py = Math.max(-ly, Math.min(ly, Z.py));
  const fr = $("#frame");
  Object.assign(fr.style, { width: dw + "px", height: dh + "px", left: Math.round((st.width - dw) / 2 + Z.px) + "px", top: Math.round((st.height - dh) / 2 + Z.py) + "px" });
  const dpr = window.devicePixelRatio || 1;
  const cap = Math.min(1, 4096 / Math.max(dw * dpr, dh * dpr));   // 大きく拡大しても描画用の画像は4096pxまで
  const cw = Math.round(dw * dpr * cap), ch = Math.round(dh * dpr * cap);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  const zl = $("#zoomLabel"); if (zl) zl.textContent = Math.round(sc * 100) + "%";
  redraw(); drawOverlay();
}
// 画面上の点 (cx, cy) を動かさずに拡大率を変える
function zoomTo(z, cx, cy) {
  if (!S.cur) return;
  commitText();
  const [w] = natSize(); if (!w) return;
  z = Math.max(0.5, Math.min(ZMAX / Z.fit, z));
  const st = $("#stage").getBoundingClientRect(), fr = $("#frame").getBoundingClientRect();
  if (cx == null) { cx = st.left + st.width / 2; cy = st.top + st.height / 2; }
  const u = (cx - fr.left) / fr.width, v = (cy - fr.top) / fr.height;
  const k = z / Z.zoom, nw = fr.width * k, nh = fr.height * k;
  Z.zoom = z;
  Z.px = cx - u * nw - st.left - (st.width - nw) / 2;
  Z.py = cy - v * nh - st.top - (st.height - nh) / 2;
  layout();
}
const zoomFit = () => { Z.zoom = 1; Z.px = 0; Z.py = 0; layout(); };
// 縦に長い画像（HTML の縦長1枚など）は、全体表示だと細い帯になるので、幅に合わせて上端から見せる
function tallStart() {
  layout();
  const [w, h] = natSize(); if (!w || h < w * 3) return;
  const st = $("#stage").getBoundingClientRect();
  Z.zoom = Math.max(1, (st.width - 32) / w / Z.fit); Z.px = 0; Z.py = 1e9;   // py は layout が上端に合わせて丸める
  layout();
}
const zoomActual = () => zoomTo(1 / Z.fit);
const zoomStep = (dir, cx, cy) => zoomTo(Z.zoom * (dir > 0 ? 1.25 : 0.8), cx, cy);
$("#stage").addEventListener("wheel", (e) => {   // ホイールでカーソルの所を拡大縮小
  if (!S.cur) return;
  e.preventDefault();
  zoomTo(Z.zoom * Math.pow(1.0015, -e.deltaY), e.clientX, e.clientY);
}, { passive: false });
// 手のひら：Spaceを押しながら／中ボタン／手のひらツールでドラッグ
let spaceDown = false, spaceUsed = false, panning = null;
$("#stage").addEventListener("pointerdown", (e) => {
  if (!S.cur) return;
  const zoomTool = S.tool === "zoom" && e.button === 0 && !spaceDown;
  if (zoomTool) { e.stopPropagation(); e.preventDefault(); zoomStep(e.altKey ? -1 : 1, e.clientX, e.clientY); return; }
  if (!(e.button === 1 || spaceDown || (S.tool === "hand" && e.button === 0))) return;
  e.stopPropagation(); e.preventDefault(); spaceUsed = true;
  panning = { x: e.clientX, y: e.clientY, px: Z.px, py: Z.py, id: e.pointerId };
  $("#stage").setPointerCapture(e.pointerId); $("#stage").classList.add("panning");
}, true);
$("#stage").addEventListener("pointermove", (e) => {
  if (!panning) return;
  Z.px = panning.px + (e.clientX - panning.x); Z.py = panning.py + (e.clientY - panning.y); layout();
});
const endPan = () => { if (panning) { panning = null; $("#stage").classList.remove("panning"); } };
$("#stage").addEventListener("pointerup", endPan);
$("#stage").addEventListener("pointercancel", endPan);
$("#zoomIn").onclick = () => zoomStep(1);
$("#zoomOut").onclick = () => zoomStep(-1);
$("#zoomFit").onclick = zoomFit;
$("#zoomLabel").onclick = zoomActual;
window.addEventListener("resize", layout);

// ------------------------------------------------------------ 定規・ガイド線・グリッド
// 表示だけの道具なので、書き出し（赤ペン入り画像・PDF）には入らない。ガイド線は画像ごとにこのPCに覚える
const VIEW = Object.assign({ rulers: false, grid: false, gridPx: 50, snap: true }, (() => { try { return JSON.parse(localStorage.getItem("redpenView")) || {}; } catch (e) { return {}; } })());
let GUIDES = (() => { try { return JSON.parse(localStorage.getItem("redpenGuides")) || {}; } catch (e) { return {}; } })();
const RULER = 18;   // 定規の太さ（px）
const saveView = () => localStorage.setItem("redpenView", JSON.stringify(VIEW));
const saveGuides = () => { try { localStorage.setItem("redpenGuides", JSON.stringify(GUIDES)); } catch (e) {} };
const guideKey = () => (S.cur && curMedia() ? S.cur.meta.id + "/" + curMedia().file : "");
const curGuides = () => { const k = guideKey(); return k ? (GUIDES[k] ||= []) : []; };
let guideDrag = null;   // {g, isNew}
function frameGeo() {   // 画像の表示位置（ステージ内のpx）と、画像1pxあたりの画面px
  const fr = $("#frame"), [w, h] = natSize();
  if (!S.cur || fr.style.display === "none" || !w || !h) return null;
  const dw = parseFloat(fr.style.width), dh = parseFloat(fr.style.height);
  return { l: parseFloat(fr.style.left), t: parseFloat(fr.style.top), dw, dh, w, h, sc: dw / w };
}
function applyViewUI() {
  $("#stage").classList.toggle("rulers", VIEW.rulers);
  $("#btnRuler").classList.toggle("on", VIEW.rulers);
  $("#btnGrid").classList.toggle("on", VIEW.grid);
  $("#btnSnap").classList.toggle("on", VIEW.snap);
  $("#gridSize").value = VIEW.gridPx;
  drawOverlay();
}
function toggleView(k) {
  VIEW[k] = !VIEW[k]; saveView(); applyViewUI();
  toast({ rulers: VIEW.rulers ? "定規を表示。定規からドラッグでガイド線" : "定規とガイド線を隠した", grid: VIEW.grid ? `グリッド ${VIEW.gridPx}px` : "グリッドを隠した", snap: VIEW.snap ? "吸着オン" : "吸着オフ" }[k], 1400);
}
$("#btnRuler").onclick = () => toggleView("rulers");
$("#btnGrid").onclick = () => toggleView("grid");
$("#btnSnap").onclick = () => toggleView("snap");
$("#gridSize").addEventListener("change", (e) => {
  const v = Math.round(+e.target.value); VIEW.gridPx = Math.max(2, Math.min(4000, v || 50)); saveView();
  if (!VIEW.grid) VIEW.grid = true; applyViewUI(); e.target.blur();
});
$("#gridSize").addEventListener("keydown", (e) => { if (e.key === "Enter") e.target.dispatchEvent(new Event("change")); });
$("#btnClearGuides").onclick = () => {
  const n = curGuides().length; if (!n) { toast("この画像にガイド線は無いよ"); return; }
  GUIDES[guideKey()] = []; saveGuides(); drawOverlay(); toast(`ガイド線を ${n} 本消した`);
};
function niceStep(sc, minPx) {
  for (const s of [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000]) if (s * sc >= minPx) return s;
  return 50000;
}
function drawRuler(cv, horiz, g) {
  const dpr = window.devicePixelRatio || 1, r = cv.getBoundingClientRect();
  const cw = Math.round(r.width * dpr), ch = Math.round(r.height * dpr);
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  const c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, r.width, r.height);
  if (!g) return;
  const len = horiz ? r.width : r.height, off = (horiz ? g.l : g.t) - RULER, size = horiz ? g.w : g.h;
  c.fillStyle = "#3a3a40"; c.fillRect(horiz ? Math.max(0, off) : 0, horiz ? 0 : Math.max(0, off), horiz ? Math.min(len, off + size * g.sc) - Math.max(0, off) : RULER, horiz ? RULER : Math.min(len, off + size * g.sc) - Math.max(0, off));   // 画像のある範囲を明るく
  const major = niceStep(g.sc, 56), minor = major % 5 === 0 ? major / 5 : major / 2;
  const a = Math.floor(-off / g.sc / minor) * minor, b = (len - off) / g.sc;
  c.strokeStyle = "#999"; c.fillStyle = "#ccc"; c.font = "10px Consolas,monospace"; c.lineWidth = 1;
  for (let v = a; v <= b; v += minor) {
    const q = Math.round(off + v * g.sc) + 0.5, isMaj = Math.abs(v / major - Math.round(v / major)) < 1e-6, tl = isMaj ? RULER : 5;
    c.beginPath(); if (horiz) { c.moveTo(q, RULER); c.lineTo(q, RULER - tl); } else { c.moveTo(RULER, q); c.lineTo(RULER - tl, q); } c.stroke();
    if (isMaj) {
      if (horiz) c.fillText(String(Math.round(v)), q + 2, 9);
      else { c.save(); c.translate(9, q + 2); c.rotate(-Math.PI / 2); c.textAlign = "right"; c.fillText(String(Math.round(v)), 0, 0); c.restore(); }
    }
  }
  c.strokeStyle = "#555"; c.beginPath(); if (horiz) { c.moveTo(0, RULER - 0.5); c.lineTo(len, RULER - 0.5); } else { c.moveTo(RULER - 0.5, 0); c.lineTo(RULER - 0.5, len); } c.stroke();
}
function drawOverlay() {
  const cv = $("#overlay"), st = $("#stage").getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  const cw = Math.round(st.width * dpr), ch = Math.round(st.height * dpr);
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  const c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, st.width, st.height);
  const g = frameGeo();
  if (VIEW.rulers) { drawRuler($("#rulerH"), true, g); drawRuler($("#rulerV"), false, g); }
  if (!g) return;
  if (VIEW.grid) {   // グリッド：画像の上だけ
    const stepPx = VIEW.gridPx * g.sc;
    if (stepPx >= 4) {
      c.save(); c.beginPath(); c.rect(g.l, g.t, g.dw, g.dh); c.clip();
      c.strokeStyle = "rgba(0,200,255,.45)"; c.lineWidth = 1; c.beginPath();
      for (let x = 0; x <= g.w + 1e-6; x += VIEW.gridPx) { const q = Math.round(g.l + x * g.sc) + 0.5; c.moveTo(q, g.t); c.lineTo(q, g.t + g.dh); }
      for (let y = 0; y <= g.h + 1e-6; y += VIEW.gridPx) { const q = Math.round(g.t + y * g.sc) + 0.5; c.moveTo(g.l, q); c.lineTo(g.l + g.dw, q); }
      c.stroke(); c.restore();
    }
  }
  if (VIEW.rulers) {   // ガイド線：ステージの端から端まで
    c.lineWidth = 1;
    for (const gd of curGuides()) {
      c.strokeStyle = guideDrag && guideDrag.g === gd ? "#ff3df0" : "#00e5ff";
      c.beginPath();
      if (gd.o === "h") { const q = Math.round(g.t + gd.p * g.dh) + 0.5; c.moveTo(RULER, q); c.lineTo(st.width, q); }
      else { const q = Math.round(g.l + gd.p * g.dw) + 0.5; c.moveTo(q, RULER); c.lineTo(q, st.height); }
      c.stroke();
    }
    if (guideDrag) {   // 位置（画像のpx）を添える
      const gd = guideDrag.g, v = Math.round(gd.p * (gd.o === "h" ? g.h : g.w));
      const x = gd.o === "h" ? RULER + 6 : g.l + gd.p * g.dw + 6, y = gd.o === "h" ? g.t + gd.p * g.dh - 6 : RULER + 16;
      c.font = "12px Consolas,monospace"; const tw = c.measureText(v + "px").width;
      c.fillStyle = "rgba(0,0,0,.7)"; c.fillRect(x - 3, y - 12, tw + 6, 16); c.fillStyle = "#fff"; c.fillText(v + "px", x, y);
    }
  }
}
// ガイド線の位置（画像に対する割合）を、画面の点から求める。整数ピクセルに丸める
function guideAt(o, cx, cy) {
  const g = frameGeo(), st = $("#stage").getBoundingClientRect(); if (!g) return 0;
  return o === "h" ? Math.round((cy - st.top - g.t) / g.sc) / g.h : Math.round((cx - st.left - g.l) / g.sc) / g.w;
}
function nearGuide(cx, cy) {
  if (!VIEW.rulers) return null;
  const g = frameGeo(), st = $("#stage").getBoundingClientRect(); if (!g) return null;
  let best = null, bd = 5;
  for (const gd of curGuides()) {
    const d = gd.o === "h" ? Math.abs(cy - st.top - (g.t + gd.p * g.dh)) : Math.abs(cx - st.left - (g.l + gd.p * g.dw));
    if (d <= bd) { bd = d; best = gd; }
  }
  return best;
}
function startGuideDrag(gd, isNew, el, e) {
  guideDrag = { g: gd, isNew }; el.setPointerCapture(e.pointerId); drawOverlay();
}
function moveGuideDrag(e) {
  if (!guideDrag) return false;
  guideDrag.g.p = guideAt(guideDrag.g.o, e.clientX, e.clientY); drawOverlay(); return true;
}
function endGuideDrag(e) {
  if (!guideDrag) return false;
  const gd = guideDrag.g, st = $("#stage").getBoundingClientRect(); guideDrag = null;
  const onRuler = gd.o === "h" ? e.clientY - st.top < RULER : e.clientX - st.left < RULER;
  const arr = curGuides();
  if (onRuler) { const i = arr.indexOf(gd); if (i >= 0) arr.splice(i, 1); }   // 定規へ戻したら消す
  saveGuides(); drawOverlay(); return true;
}
for (const [id, o] of [["#rulerH", "h"], ["#rulerV", "v"]]) {
  const el = $(id);
  el.addEventListener("pointerdown", (e) => {
    if (!S.cur || e.button !== 0) return;
    e.preventDefault(); const gd = { o, p: guideAt(o, e.clientX, e.clientY) }; curGuides().push(gd); startGuideDrag(gd, true, el, e);
  });
  el.addEventListener("pointermove", moveGuideDrag);
  el.addEventListener("pointerup", endGuideDrag);
  el.addEventListener("pointercancel", endGuideDrag);
}
// 移動ツールで、ガイド線をつかんで動かす（書き込みをつかんだときは書き込みを優先）
$("#stage").addEventListener("pointerdown", (e) => {
  if (!S.cur || e.button !== 0 || S.tool !== "move" || spaceDown) return;
  const gd = nearGuide(e.clientX, e.clientY); if (!gd) return;
  if (e.target === canvas) { const [x, y] = pos(e); if (hitItem(x, y)) return; }
  e.stopPropagation(); e.preventDefault(); startGuideDrag(gd, false, $("#stage"), e);
}, true);
$("#stage").addEventListener("pointermove", (e) => {
  if (moveGuideDrag(e)) return;
  const gd = S.tool === "move" && !e.buttons ? nearGuide(e.clientX, e.clientY) : null;
  $("#stage").classList.toggle("guidehover-h", !!gd && gd.o === "h");
  $("#stage").classList.toggle("guidehover-v", !!gd && gd.o === "v");
});
$("#stage").addEventListener("pointerup", endGuideDrag);
$("#stage").addEventListener("pointercancel", endGuideDrag);
// 吸着：近く（画面で6px以内）のガイド線・グリッド・画像の端に点をくっつける
function snapPt(p) {
  if (!VIEW.snap) return p;
  const g = frameGeo(); if (!g) return p;
  const tx = 6 / g.dw, ty = 6 / g.dh;
  const xs = [0, 1], ys = [0, 1];
  if (VIEW.rulers) for (const gd of curGuides()) (gd.o === "v" ? xs : ys).push(gd.p);
  if (VIEW.grid) { xs.push(Math.round(p[0] * g.w / VIEW.gridPx) * VIEW.gridPx / g.w); ys.push(Math.round(p[1] * g.h / VIEW.gridPx) * VIEW.gridPx / g.h); }
  const pick = (v, arr, t) => { let b = v, bd = t; for (const a of arr) { const d = Math.abs(a - v); if (d <= bd) { bd = d; b = a; } } return b; };
  return [pick(p[0], xs, tx), pick(p[1], ys, ty)];
}
// Shift：直線・矢印は水平・垂直・45°、四角・丸は正方形・正円
function constrain(type, p0, p) {
  const [w, h] = natSize(); if (!w || !h) return p;
  const dx = (p[0] - p0[0]) * w, dy = (p[1] - p0[1]) * h;
  if (type === "line" || type === "arrow") {
    const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), L = Math.hypot(dx, dy);
    return [p0[0] + Math.cos(a) * L / w, p0[1] + Math.sin(a) * L / h];
  }
  if (type === "rect" || type === "ellipse") {
    const m = Math.max(Math.abs(dx), Math.abs(dy));
    return [p0[0] + Math.sign(dx || 1) * m / w, p0[1] + Math.sign(dy || 1) * m / h];
  }
  return snapPt(p);
}
applyViewUI();

// ------------------------------------------------------------ 描画
function visible(item) {
  if (!isVideo()) return true;
  if (item.t == null) return true;
  return Math.abs(item.t - video.currentTime) <= (video.paused ? SAME_FRAME : 0.35);
}
const layerOf = (x, d = curData()) => d.layers.find((l) => l.id === x.layer);
const shown = (x, d = curData()) => visible(x) && (layerOf(x, d) || { visible: true }).visible;
// レイヤーの下から順に描く（同じレイヤーの中では、線→ピンの順）
function drawItems(c, W, H, items, pins, forExport, layers) {
  const order = layers ? layers.map((l) => l.id) : [];
  const li = (x) => Math.max(0, order.indexOf(x.layer));
  const all = [...items.map((s) => ({ k: 0, s })), ...pins.map((s) => ({ k: 1, s }))];
  all.sort((a, b) => li(a.s) - li(b.s) || a.k - b.k);
  for (const o of all) o.k ? drawPin(c, o.s, W, H, forExport) : drawStroke(c, o.s, W, H);
}
function isLight(c) {
  const m = /^#?([0-9a-f]{6})$/i.exec(c || ""); if (!m) return false;
  const n = parseInt(m[1], 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 170;
}
function textLines(s) { return String(s.text || "").split("\n"); }
function drawText(c, s, W, H) {
  const fs = Math.max(8, s.size * W), [x, y] = [s.pts[0][0] * W, s.pts[0][1] * H];
  c.save(); c.font = `bold ${Math.round(fs)}px "BIZ UDPGothic","Yu Gothic UI",sans-serif`; c.textBaseline = "top";
  const light = isLight(s.color);
  c.lineJoin = "round"; c.lineWidth = Math.max(2, fs * 0.2); c.strokeStyle = light ? "rgba(0,0,0,.85)" : "rgba(255,255,255,.95)";
  c.fillStyle = s.color;
  textLines(s).forEach((l, i) => { c.strokeText(l, x, y + i * fs * 1.25); c.fillText(l, x, y + i * fs * 1.25); });
  c.restore();
}
function getImg(src) {
  let im = IMG_CACHE.get(src);
  if (!im) { im = new Image(); im.onload = () => redraw(); im.src = src; IMG_CACHE.set(src, im); }
  return im;
}
async function preloadImages(d) {
  for (const s of d.strokes) if (s.type === "image") { const im = getImg(s.src); if (!im.complete) await im.decode().catch(() => {}); }
}
function drawImageItem(c, s, W, H) {
  const im = getImg(s.src); if (!im.complete || !im.naturalWidth) return;
  const [[x0, y0], [x1, y1]] = s.pts;
  c.save(); c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = 8;
  c.drawImage(im, x0 * W, y0 * H, (x1 - x0) * W, (y1 - y0) * H); c.restore();
}
// 書き込みが占める範囲（0〜1の割合）
const MEASURE = document.createElement("canvas").getContext("2d");
function aspectHW() { const [w, h] = natSize(); return w && h ? h / w : 1; }
function itemBox(s, A = aspectHW()) {
  if (s.n != null && s.pts == null) { const r = 0.02; return { x: s.x - r, y: s.y - r / A, w: r * 2, h: r * 2 / A }; }
  if (s.type === "text") {
    const V = 1000, fs = s.size * V; MEASURE.font = `bold ${fs}px "BIZ UDPGothic","Yu Gothic UI",sans-serif`;
    const lines = textLines(s), w = Math.max(...lines.map((l) => MEASURE.measureText(l).width), fs * 0.5);
    return { x: s.pts[0][0], y: s.pts[0][1], w: w / V, h: (lines.length * fs * 1.25) / (V * A) };
  }
  const xs = s.pts.map((p) => p[0]), ys = s.pts.map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
// 反転・回転（書き込みの中心を軸にする。fx/fy=-1で反転、rotはラジアン）
const hasXf = (s) => !!(s && s.pts && (s.rot || s.fx === -1 || s.fy === -1));
function applyXf(c, s, W, H) {
  const b = itemBox(s, H / W), cx = (b.x + b.w / 2) * W, cy = (b.y + b.h / 2) * H;
  c.translate(cx, cy); c.rotate(s.rot || 0); c.scale(s.fx || 1, s.fy || 1); c.translate(-cx, -cy);
}
// 画面上の点 ⇄ 書き込み自身の（変形前の）座標
function toLocal(s, x, y) {
  if (!hasXf(s)) return [x, y];
  const A = aspectHW(), b = itemBox(s), cx = b.x + b.w / 2, cy = (b.y + b.h / 2) * A;
  const dx = x - cx, dy = y * A - cy, r = -(s.rot || 0), co = Math.cos(r), si = Math.sin(r);
  return [cx + (dx * co - dy * si) * (s.fx || 1), (cy + (dx * si + dy * co) * (s.fy || 1)) / A];
}
function fromLocal(s, x, y) {
  if (!hasXf(s)) return [x, y];
  const A = aspectHW(), b = itemBox(s), cx = b.x + b.w / 2, cy = (b.y + b.h / 2) * A;
  const dx = (x - cx) * (s.fx || 1), dy = (y * A - cy) * (s.fy || 1), r = s.rot || 0, co = Math.cos(r), si = Math.sin(r);
  return [cx + dx * co - dy * si, (cy + dx * si + dy * co) / A];
}
function drawStroke(c, s, W, H) {
  if (!hasXf(s)) return drawStroke0(c, s, W, H);
  c.save(); applyXf(c, s, W, H); drawStroke0(c, s, W, H); c.restore();
}
function drawStroke0(c, s, W, H) {
  if (s.type === "text") return drawText(c, s, W, H);
  if (s.type === "image") return drawImageItem(c, s, W, H);
  const lw = Math.max(1.5, s.w * W), pts = s.pts.map(([x, y]) => [x * W, y * H]);
  c.save(); c.strokeStyle = s.color; c.fillStyle = s.color; c.lineWidth = lw; c.lineCap = "round"; c.lineJoin = "round";
  c.shadowColor = "rgba(0,0,0,.35)"; c.shadowBlur = lw * 0.8;
  if (s.type === "pen") {
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    if (pts.length === 1) c.lineTo(pts[0][0] + 0.1, pts[0][1]);
    c.stroke();
  } else if (pts.length >= 2) {
    const [[x0, y0], [x1, y1]] = [pts[0], pts[pts.length - 1]];
    c.beginPath();
    if (s.type === "rect" || s.type === "ellipse") {
      if (s.type === "rect") c.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
      else c.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2);
      if (s.fill === "solid" || s.fill === "half") {
        c.save(); c.shadowBlur = 0; c.globalAlpha = s.fill === "half" ? 0.35 : 1; c.fill(); c.restore();
      }
      c.stroke();
    }
    else if (s.type === "line") { c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
    else if (s.type === "arrow") {
      c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      const ang = Math.atan2(y1 - y0, x1 - x0), hl = Math.max(12, lw * 4);
      c.beginPath(); c.moveTo(x1, y1);
      c.lineTo(x1 - hl * Math.cos(ang - 0.45), y1 - hl * Math.sin(ang - 0.45));
      c.lineTo(x1 - hl * Math.cos(ang + 0.45), y1 - hl * Math.sin(ang + 0.45)); c.closePath(); c.fill();
    }
  }
  c.restore();
}
function drawPin(c, p, W, H, forExport) {
  const r = Math.max(11, W * 0.016), x = p.x * W, y = p.y * H;
  c.save();
  c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = r * 0.5;
  c.fillStyle = p.color; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.shadowBlur = 0; c.lineWidth = Math.max(2, r * 0.15); c.strokeStyle = "#fff"; c.stroke();
  c.fillStyle = isLight(p.color) ? "#111" : "#fff";
  c.font = `bold ${Math.round(r * 1.1)}px sans-serif`; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(String(p.n), x, y + 1);
  const txt = (p.text || "").trim();
  if (txt) {   // 吹き出し（AIが画像だけ見ても分かるように）
    const fs = Math.max(12, r * 0.9); c.font = `bold ${Math.round(fs)}px "BIZ UDPGothic","Yu Gothic UI",sans-serif`;
    const maxW = W * 0.36, lines = wrap(c, txt, maxW, forExport ? 6 : 3);
    const lh = fs * 1.3, bw = Math.min(maxW, Math.max(...lines.map((l) => c.measureText(l).width))) + fs, bh = lines.length * lh + fs * 0.6;
    let bx = x + r * 1.3, by = y - bh / 2;
    if (bx + bw > W - 4) bx = x - r * 1.3 - bw;
    by = Math.max(4, Math.min(H - bh - 4, by));
    c.globalAlpha = forExport ? 0.92 : 0.85; c.fillStyle = "#fff"; roundRect(c, bx, by, bw, bh, fs * 0.4); c.fill();
    c.globalAlpha = 1; c.lineWidth = 2; c.strokeStyle = isLight(p.color) ? "#999" : p.color; c.stroke();
    c.fillStyle = "#222"; c.textAlign = "left"; c.textBaseline = "top";
    lines.forEach((l, i) => c.fillText(l, bx + fs / 2, by + fs * 0.3 + i * lh));
  }
  c.restore();
}
function wrap(c, text, maxW, maxLines) {
  const out = []; let line = "";
  for (const ch of text.replace(/\n/g, " ")) {
    if (c.measureText(line + ch).width > maxW && line) { out.push(line); line = ch; if (out.length === maxLines) break; }
    else line += ch;
  }
  if (out.length < maxLines && line) out.push(line);
  if (out.length === maxLines && out.join("").length < text.length) out[maxLines - 1] = out[maxLines - 1].slice(0, -1) + "…";
  return out;
}
function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

function redraw() {
  if (!S.cur) return;
  const dpr = window.devicePixelRatio || 1, W = canvas.width / dpr, H = canvas.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  const d = curData();
  drawItems(ctx, W, H, d.strokes.filter((s) => shown(s, d) && s !== S.editing), d.pins.filter((p) => shown(p, d)), false, d.layers);
  if (S.drawing) drawStroke(ctx, S.drawing, W, H);
  // 選択範囲（点線）
  for (const sel of [S.sel, S.selDraft]) if (sel) drawAnts(ctx, sel, W, H);
  // つかんでいる書き込みの枠と、拡大の取っ手
  if (S.selItem && (d.strokes.includes(S.selItem) || d.pins.includes(S.selItem)) && shown(S.selItem, d)) {
    const s = S.selItem, b = itemBox(s), pad = 4;
    ctx.save(); if (hasXf(s)) applyXf(ctx, s, W, H);
    ctx.strokeStyle = "#2f6fe4"; ctx.setLineDash([5, 3]); ctx.lineWidth = 1.5;
    ctx.strokeRect(b.x * W - pad, b.y * H - pad, b.w * W + pad * 2, b.h * H + pad * 2);
    ctx.setLineDash([]); ctx.fillStyle = "#fff";
    if (resizable(s)) { ctx.fillRect(b.x * W + b.w * W - 5 + pad, b.y * H + b.h * H - 5 + pad, 10, 10); ctx.strokeRect(b.x * W + b.w * W - 5 + pad, b.y * H + b.h * H - 5 + pad, 10, 10); }
    if (s.pts) {   // 回転の取っ手（上の丸）
      const hx = (b.x + b.w / 2) * W, top = b.y * H - pad;
      ctx.beginPath(); ctx.moveTo(hx, top); ctx.lineTo(hx, top - ROT_GAP); ctx.stroke();
      ctx.beginPath(); ctx.arc(hx, top - ROT_GAP, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  if (S.focusPin) {
    const p = d.pins.find((x) => x.n === S.focusPin);
    if (p && visible(p)) { ctx.save(); ctx.strokeStyle = "#fff"; ctx.setLineDash([4, 3]); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x * W, p.y * H, Math.max(11, W * 0.016) + 6, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
  }
}

// ------------------------------------------------------------ 入力（ペン）
function pos(e) { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
function stamp() { return isVideo() ? +video.currentTime.toFixed(3) : null; }
function pushUndo() {
  const k = curMedia().file; (S.undo[k] ||= []).push(JSON.stringify(curData())); S.redo[k] = [];
  if (S.undo[k].length > 40) S.undo[k].shift();
}
// 今の書き込み先レイヤー（隠れていたら表示に戻す）
function activeLayer() {
  const d = curData(); const l = d.layers.find((x) => x.id === d.active) || d.layers[d.layers.length - 1];
  if (!l.visible) { l.visible = true; renderLayers(); }
  return l.id;
}
const resizable = (s) => s && (s.type === "image" || s.type === "text");
const ROT_GAP = 22;   // 回転の取っ手と枠のすき間（px）
const insideShape = (s, x, y) => {   // 塗った四角・丸は中をクリックしてもつかめる
  const [[x0, y0], [x1, y1]] = [s.pts[0], s.pts[s.pts.length - 1]];
  const l = Math.min(x0, x1), r = Math.max(x0, x1), t = Math.min(y0, y1), b = Math.max(y0, y1);
  if (s.type === "rect") return x >= l && x <= r && y >= t && y <= b;
  const rx = (r - l) / 2, ry = (b - t) / 2; if (!rx || !ry) return false;
  return ((x - (l + rx)) / rx) ** 2 + ((y - (t + ry)) / ry) ** 2 <= 1;
};
const unpx = (px) => px / canvas.getBoundingClientRect().width;

// その場所にある書き込みを探す（今のレイヤーを優先）
function hitItem(x, y) {
  const d = curData(), rect = canvas.getBoundingClientRect(), tol = 10 / rect.width;
  const test = (s) => {
    if (s.pts == null) return Math.hypot(s.x - x, (s.y - y) * rect.height / rect.width) < tol * 2;   // ピン
    const [x0, y0] = [x, y]; { const l = toLocal(s, x0, y0); x = l[0]; y = l[1]; }
    try { return testLocal(s); } finally { x = x0; y = y0; }
  };
  const testLocal = (s) => {
    if (s.fill && s.fill !== "none" && (s.type === "rect" || s.type === "ellipse") && insideShape(s, x, y)) return true;
    if (s.type === "text" || s.type === "image") { const b = itemBox(s); return x >= b.x - tol && x <= b.x + b.w + tol && y >= b.y - tol && y <= b.y + b.h + tol; }
    const pts = s.type === "pen" ? s.pts : boxPts(s);
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[i + 1] || a; if (distSeg(x, y, a, b, rect) < tol + s.w) return true; }
    return false;
  };
  const cands = [...d.pins, ...d.strokes].filter((s) => shown(s, d) && s !== S.editing);
  const pick = (arr) => [...arr].reverse().find(test);
  return pick(cands.filter((s) => s.layer === d.active)) || pick(cands) || null;
}
function removeItem(s) {
  const d = curData();
  d.strokes = d.strokes.filter((x) => x !== s); d.pins = d.pins.filter((x) => x !== s);
  if (S.selItem === s) S.selItem = null;
}
function moveItem(s, orig, dx, dy) {
  if (s.pts == null) { s.x = orig.x + dx; s.y = orig.y + dy; return; }
  s.pts = orig.pts.map(([x, y]) => [+(x + dx).toFixed(4), +(y + dy).toFixed(4)]);
}

canvas.addEventListener("pointerdown", (e) => {
  if (!S.cur || e.button !== 0) return;
  if (isVideo() && !video.paused) { video.pause(); }
  commitText();
  if (S.tool !== "move") S.selItem = null;   // 描き始めたら、一覧で選んだピンの選択は外す（あとの Delete で消えないように）
  const [x, y] = pos(e), d = curData();
  if (S.tool === "picker" || (e.altKey && ["pen", "arrow", "line", "rect", "ellipse", "text", "pin"].includes(S.tool))) {
    e.preventDefault(); const c = sampleColor(x, y);
    if (c) { setColor(c); toast(`色を拾った：${c}`); if (S.tool === "picker" && S.prevTool) setTool(S.prevTool); }
    return;
  }
  if (S.tool === "eraser") { const h = hitItem(x, y); if (h) { pushUndo(); removeItem(h); changed(); renderPins(); redraw(); } return; }
  if (S.tool === "pin") {
    pushUndo();
    const n = d.pins.reduce((m, p) => Math.max(m, p.n), 0) + 1;
    d.pins.push({ n, x, y, t: stamp(), text: "", color: S.color, layer: activeLayer() });
    S.focusPin = n; changed(); renderPins();
    const ta = $(`#pin-${n}`); if (ta) { ta.focus(); if ($("#autoVoice").checked) startVoice(ta, $(`.mic[data-target="pin-${n}"]`)); }
    return;
  }
  if (S.tool === "text") {
    e.preventDefault();   // クリックで入力欄のフォーカスが外れないように
    const h = hitItem(x, y);
    if (h && h.type === "text") openTextEditor(h); else openTextEditor(null, x, y);
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  if (S.tool === "move") {
    // 拡大の取っ手
    if (S.selItem && S.selItem.pts && curData().strokes.includes(S.selItem)) {
      const s = S.selItem, b = itemBox(s), A = aspectHW(), [lx, ly] = toLocal(s, x, y);
      const near = (hx, hy) => Math.abs(lx - hx) < unpx(10) && Math.abs((ly - hy) * A) < unpx(10);
      if (near(b.x + b.w / 2, b.y - unpx(4 + ROT_GAP) / A)) {   // 回転
        const cx = b.x + b.w / 2, cy = (b.y + b.h / 2) * A;
        pushUndo(); S.drag = { mode: "rotate", s, cx, cy, a0: Math.atan2(y * A - cy, x - cx), r0: s.rot || 0 }; return;
      }
      if (resizable(s) && near(b.x + b.w + unpx(4), b.y + b.h + unpx(4) / A)) {
        pushUndo(); S.drag = { mode: "resize", s, x: lx, y: ly, b, orig: JSON.parse(JSON.stringify(s)) }; return;
      }
    }
    const h = hitItem(x, y);
    S.selItem = h;
    if (h) { d.active = h.layer; renderLayers(); pushUndo(); S.drag = { mode: "move", s: h, x, y, orig: JSON.parse(JSON.stringify(h)), moved: false }; }
    redraw(); return;
  }
  if (S.tool === "select" || S.tool === "lasso") {
    S.sel = null; S.selDraft = { type: S.tool === "select" ? "rect" : "lasso", pts: [[x, y], [x, y]] }; redraw(); return;
  }
  const p0 = S.tool === "pen" ? [x, y] : snapPt([x, y]);
  S.drawing = { type: S.tool, color: S.color, w: S.width, pts: [p0], t: stamp(), layer: activeLayer() };
  if ((S.tool === "rect" || S.tool === "ellipse") && S.fill !== "none") S.drawing.fill = S.fill;
  redraw();
});
canvas.addEventListener("pointermove", (e) => {
  const p = pos(e);
  if (S.drag) {
    const g = S.drag;
    if (g.mode === "rotate") {
      const A = aspectHW(); let r = g.r0 + Math.atan2(p[1] * A - g.cy, p[0] - g.cx) - g.a0;
      r = Math.atan2(Math.sin(r), Math.cos(r));
      if (e.shiftKey) r = Math.round(r / (Math.PI / 12)) * (Math.PI / 12);   // Shiftで15°きざみ
      g.s.rot = +r.toFixed(4); showAngle(g.s); redraw(); return;
    }
    const q = g.mode === "resize" ? toLocal(g.orig, p[0], p[1]) : p;
    const dx = q[0] - g.x, dy = q[1] - g.y;
    if (g.mode === "move") { moveItem(g.s, g.orig, dx, dy); g.moved = true; }
    else {   // 拡大縮小（縦横比はそのまま）
      const k = Math.max(0.1, (g.b.w + dx) / g.b.w);
      if (g.s.type === "image") { const [x0, y0] = g.orig.pts[0]; g.s.pts = [[x0, y0], [x0 + g.b.w * k, y0 + g.b.h * k]]; }
      else g.s.size = +(g.orig.size * k).toFixed(4);
      if (hasXf(g.s)) {   // 回転していても、左上の角は見た目の位置に留める
        const a = fromLocal(g.orig, g.b.x, g.b.y), nb = itemBox(g.s), n = fromLocal(g.s, nb.x, nb.y);
        g.s.pts = g.s.pts.map(([x, y]) => [+(x + a[0] - n[0]).toFixed(4), +(y + a[1] - n[1]).toFixed(4)]);
      }
    }
    redraw(); return;
  }
  if (S.selDraft) {
    if (S.selDraft.type === "rect") S.selDraft.pts[1] = p; else S.selDraft.pts.push(p);
    redraw(); return;
  }
  if (!S.drawing) return;
  if (S.drawing.type === "pen") S.drawing.pts.push(p); else S.drawing.pts[1] = e.shiftKey ? constrain(S.drawing.type, S.drawing.pts[0], p) : snapPt(p);
  redraw();
});
const endDraw = () => {
  if (S.drag) {
    const g = S.drag; S.drag = null;
    if (g.mode === "move" && !g.moved) S.undo[curMedia().file].pop();   // 動かしていなければ取り消し履歴を残さない
    else if (g.mode === "rotate" && (g.s.rot || 0) === g.r0) S.undo[curMedia().file].pop();
    else changed();
    redraw(); return;
  }
  if (S.selDraft) {
    const s = S.selDraft; S.selDraft = null;
    const b = boundsOf(s.pts);
    S.sel = b.w > 0.004 && b.h > 0.004 ? (s.type === "rect" ? { type: "rect", pts: [[b.x, b.y], [b.x + b.w, b.y + b.h]] } : s) : null;
    if (S.sel) toast("選択した。Ctrl+C でコピー → Ctrl+V で貼り付け／Delete で今のレイヤーの書き込みを消す", 3200);
    redraw(); return;
  }
  if (!S.drawing) return;
  const s = S.drawing; S.drawing = null;
  const tiny = s.type !== "pen" && (s.pts.length < 2 || Math.hypot(s.pts[1][0] - s.pts[0][0], s.pts[1][1] - s.pts[0][1]) < 0.005);
  if (!tiny) { pushUndo(); s.pts = s.pts.map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]); curData().strokes.push(s); changed(); }
  redraw();
};
canvas.addEventListener("pointerup", endDraw);
canvas.addEventListener("pointercancel", endDraw);
canvas.addEventListener("dblclick", (e) => {   // 文字はダブルクリックで書き直し
  const [x, y] = pos(e), h = hitItem(x, y);
  if (h && h.type === "text") openTextEditor(h);
});

// ------------------------------------------------------------ 選択範囲
function boundsOf(pts) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x = Math.max(0, Math.min(...xs)), y = Math.max(0, Math.min(...ys));
  return { x, y, w: Math.min(1, Math.max(...xs)) - x, h: Math.min(1, Math.max(...ys)) - y };
}
function selPath(c, sel, W, H, ox = 0, oy = 0) {
  c.beginPath();
  if (sel.type === "rect") { const b = boundsOf(sel.pts); c.rect(b.x * W - ox, b.y * H - oy, b.w * W, b.h * H); }
  else { sel.pts.forEach(([x, y], i) => (i ? c.lineTo(x * W - ox, y * H - oy) : c.moveTo(x * W - ox, y * H - oy))); c.closePath(); }
}
function drawAnts(c, sel, W, H) {
  c.save(); selPath(c, sel, W, H);
  c.fillStyle = "rgba(47,111,228,.08)"; c.fill();
  c.lineWidth = 1.5; c.strokeStyle = "#000"; c.setLineDash([6, 4]); c.lineDashOffset = -(performance.now() / 60) % 10; c.stroke();
  c.strokeStyle = "#fff"; c.lineDashOffset = c.lineDashOffset + 5; c.stroke();
  c.restore();
}
function inSel(sel, x, y) {
  if (sel.type === "rect") { const b = boundsOf(sel.pts); return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }
  let inside = false; const p = sel.pts;   // 投げ縄：点が多角形の内側か
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
  }
  return inside;
}
// 点線を動かし続ける
setInterval(() => { if (S.sel) redraw(); }, 120);
function deleteInSelection() {
  const d = curData(), sel = S.sel;
  const hit = (s) => { const b = itemBox(s); return s.layer === d.active && shown(s, d) && inSel(sel, b.x + b.w / 2, b.y + b.h / 2); };
  const n = d.strokes.filter(hit).length + d.pins.filter(hit).length;
  if (!n) { toast("選択範囲の中に、今のレイヤーの書き込みは無いよ"); return; }
  pushUndo(); d.strokes = d.strokes.filter((s) => !hit(s)); d.pins = d.pins.filter((s) => !hit(s));
  changed(); renderPins(); redraw(); toast(`${n} 件消した`);
}

// ------------------------------------------------------------ テキスト
function openTextEditor(item, x, y) {
  commitText();
  const fr = $("#frame"), W = canvas.getBoundingClientRect().width, H = canvas.getBoundingClientRect().height;
  const ta = document.createElement("textarea"); ta.className = "texted"; ta.id = "texted";
  const s = item || { type: "text", text: "", color: S.color, size: TEXT_SIZE[S.width] || 0.032, pts: [[x, y]], t: stamp(), layer: activeLayer(), w: 0 };
  S.editing = s; S.editingNew = !item;
  const fs = Math.max(8, s.size * W);
  Object.assign(ta.style, { left: s.pts[0][0] * W + "px", top: s.pts[0][1] * H + "px", fontSize: fs + "px", color: s.color, maxWidth: (1 - s.pts[0][0]) * W + "px" });
  ta.value = s.text; ta.rows = Math.max(1, textLines(s).length);
  ta.placeholder = "ここに文字（Enterで確定・Shift+Enterで改行）";
  fr.appendChild(ta);
  const fit = () => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + "px"; ta.style.width = "auto"; ta.style.width = Math.max(fs * 4, ta.scrollWidth + 4) + "px"; };
  ta.addEventListener("input", fit); fit();
  ta.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); commitText(); }
    if (e.key === "Escape") { e.stopPropagation(); S.editing = null; ta.remove(); redraw(); }
  });
  ta.addEventListener("blur", () => setTimeout(commitText, 0));
  ta.focus(); setTimeout(() => ta.focus(), 0); redraw();
}
function commitText() {
  const ta = $("#texted"); const s = S.editing;
  if (!ta || !s) { if (ta) ta.remove(); return; }
  S.editing = null; const val = ta.value.replace(/\s+$/, ""); ta.remove();
  const d = curData();
  if (S.editingNew) { if (val) { pushUndo(); s.text = val; d.strokes.push(s); S.selItem = s; changed(); } }
  else if (val !== s.text) { pushUndo(); if (val) s.text = val; else removeItem(s); changed(); }
  redraw();
}
function boxPts(s) {
  const [[x0, y0], [x1, y1]] = [s.pts[0], s.pts[s.pts.length - 1]];
  if (s.type === "arrow" || s.type === "line") return [[x0, y0], [x1, y1]];
  if (s.type === "rect") return [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.abs(x1 - x0) / 2, ry = Math.abs(y1 - y0) / 2;
  return Array.from({ length: 33 }, (_, i) => [cx + rx * Math.cos(i / 32 * Math.PI * 2), cy + ry * Math.sin(i / 32 * Math.PI * 2)]);
}
function distSeg(px, py, a, b, rect) {
  const k = rect.height / rect.width; // y を x と同じ尺度に
  const ax = a[0], ay = a[1] * k, bx = b[0], by = b[1] * k; py *= k;
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function undo(dir) {
  if (!S.cur) return;
  const k = curMedia().file, from = dir > 0 ? S.redo : S.undo, to = dir > 0 ? S.undo : S.redo;
  const st = (from[k] || []).pop(); if (!st) return;
  (to[k] ||= []).push(JSON.stringify(curData()));
  S.data[k] = JSON.parse(st); changed(); renderPins(); redraw();
}
$("#btnUndo").onclick = () => undo(-1);
$("#btnRedo").onclick = () => undo(1);
$("#btnClear").onclick = () => {
  if (!S.cur) return; const d = curData(); S.selItem = null;
  if (!d.strokes.length && !d.pins.length) return;
  if (!confirm(isVideo() ? "このコマの書き込みを全部消す？" : "このファイルの書き込みを全部消す？")) return;
  pushUndo();
  if (isVideo()) { d.strokes = d.strokes.filter((s) => !visible(s)); d.pins = d.pins.filter((p) => !visible(p)); }
  else { d.strokes = []; d.pins = []; }
  changed(); renderPins(); redraw();
};

// ------------------------------------------------------------ コピー・貼り付け
async function copySelection() {
  if (!S.cur) return;
  const d = curData(), [NW, NH] = natSize();
  const sel = S.sel || (S.selItem ? { type: "rect", pts: (() => { const b = itemBox(S.selItem); return [[b.x, b.y], [b.x + b.w, b.y + b.h]]; })() } : null);
  if (!sel) { toast("先に範囲を選んでね（M：四角選択／L：投げ縄）"); return; }
  const { out, b, src } = await regionImage(sel);
  S.clip = { src, w: b.w, h: b.h, from: { x: b.x, y: b.y, w: b.w, h: b.h, shape: sel.type }, file: curMedia().file, size: -1 };
  try {   // ほかのアプリにも貼れるように、パソコンのクリップボードにも入れる
    const blob = await new Promise((ok) => out.toBlob(ok, "image/png"));
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    S.clip.size = blob.size;
  } catch (e) { /* 書き込めなくてもアプリ内では貼れる */ }
  toast("コピーした。Ctrl+V で貼り付け（新しいレイヤーになる）");
}
// 今見えている絵（元画像＋表示中のレイヤー）を原寸で組み立てて、範囲を切り抜く
async function regionImage(sel) {
  const d = curData(), [NW, NH] = natSize();
  await preloadImages(d);
  const base = document.createElement("canvas"); base.width = NW; base.height = NH;
  const bx = base.getContext("2d"); bx.drawImage(mediaEl(), 0, 0, NW, NH);
  drawItems(bx, NW, NH, d.strokes.filter((s) => shown(s, d)), d.pins.filter((p) => shown(p, d)), false, d.layers);
  const b = boundsOf(sel.pts), px = Math.round(b.x * NW), py = Math.round(b.y * NH), pw = Math.max(1, Math.round(b.w * NW)), ph = Math.max(1, Math.round(b.h * NH));
  const out = document.createElement("canvas"); out.width = pw; out.height = ph;
  const ox = out.getContext("2d");
  ox.save(); selPath(ox, sel, NW, NH, px, py); ox.clip(); ox.drawImage(base, -px, -py); ox.restore();
  return { out, b, src: out.toDataURL("image/png") };
}
// 選択範囲を、その場に同じ位置で浮かせる（変形・切り抜きの対象にする）
async function liftSelection() {
  const sel = S.sel, { b, src } = await regionImage(sel);
  placeImage(src, b.w, b.h, b.x, b.y, { x: b.x, y: b.y, w: b.w, h: b.h, shape: sel.type, file: curMedia().file }, "選択範囲を浮かせた");
  return S.selItem;
}
// 変形の対象：つかんでいる書き込み → 無ければ選択範囲を浮かせる
async function xfTarget(needImage) {
  if (!S.cur) return null;
  const d = curData(), s = S.selItem;
  if (s && s.pts && d.strokes.includes(s) && (!needImage || s.type === "image")) return s;
  if (S.sel) return liftSelection();
  toast(needImage ? "切り抜く物を選んでね：貼った画像を移動ツール(V)でつかむか、範囲を選ぶ（M／L）" : "先に移動ツール(V)で書き込みをつかむか、範囲を選んでね（M／L）", 4000);
  return null;
}
const showAngle = (s) => { const r = Math.round((s.rot || 0) * 180 / Math.PI); toast(`回転 ${r > 0 ? "+" : ""}${r}°（Shiftで15°きざみ）`, 1200); };
async function flipTarget(axis) {   // 画面の向きで反転（回っていても見た目どおりに返る）
  const s = await xfTarget(); if (!s) return;
  pushUndo(); if (s.rot) s.rot = +(-s.rot).toFixed(4);
  if (axis === "h") s.fx = (s.fx || 1) * -1; else s.fy = (s.fy || 1) * -1;
  if (s.fx === 1) delete s.fx; if (s.fy === 1) delete s.fy;
  changed(); redraw(); toast(axis === "h" ? "左右を反転した" : "上下を反転した", 1400);
}
async function rotateTarget(deg) {
  const s = await xfTarget(); if (!s) return;
  pushUndo(); let r = (s.rot || 0) + deg * Math.PI / 180; r = Math.atan2(Math.sin(r), Math.cos(r));
  s.rot = Math.abs(r) < 1e-4 ? 0 : +r.toFixed(4); if (!s.rot) delete s.rot;
  changed(); redraw(); showAngle(s);
}
// 背景の切り抜き：AI（rembg＋BiRefNet）→ だめなら四隅の色で抜く
async function cutoutTarget() {
  const s = await xfTarget(true); if (!s) return;
  if (S.cutting) return; S.cutting = true; $("#btnCutout").classList.add("busy");
  toast(S.co ? "背景を切り抜き中…" : "背景を切り抜き中…（AIで数秒〜数十秒）", 120000);
  try {
    const blob = await (await fetch(s.src)).blob();
    let src = null, how = "ai";
    if (!S.co) try {   // デスクトップ版はAIの切り抜きを積まないので、はじめから色で抜く
      const r = await fetch("/api/cutout", { method: "POST", body: blob });
      if (r.ok) src = await blobToURL(await r.blob());
      else { const j = await r.json().catch(() => ({})); console.warn("切り抜きAI:", j.error); toast("AIが使えないので色で抜くよ：" + (j.error || r.statusText), 3000); }
    } catch (e) { console.warn(e); }
    if (!src) { src = await colorCutout(s.src); how = "color"; }
    getImg(src); await IMG_CACHE.get(src).decode().catch(() => {});
    pushUndo(); s.src = src; s.cut = how; S.selItem = s; changed(); redraw();
    toast(how === "ai" ? "背景を切り抜いた。ドラッグで動かせる（元の場所には元の絵が残っている）" : "四隅の色を目印に背景を抜いた", 3500);
  } catch (e) { toast("⚠ 切り抜けなかった：" + e.message, 4000); }
  finally { S.cutting = false; $("#btnCutout").classList.remove("busy"); }
}
const blobToURL = (b) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
// 予備：画像のふちから似た色をたどって透明にする（単色に近い背景向け）
async function colorCutout(src) {
  const im = new Image(); im.src = src; await im.decode();
  const w = im.naturalWidth, h = im.naturalHeight, c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const id = g.getImageData(0, 0, w, h), px = id.data, seen = new Uint8Array(w * h), st = [];
  const ref = [];
  for (const [x, y] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) { const i = (y * w + x) * 4; if (px[i + 3] > 0) ref.push([px[i], px[i + 1], px[i + 2]]); }
  const near = (i) => px[i + 3] === 0 || ref.some(([r, gg, b]) => Math.abs(px[i] - r) + Math.abs(px[i + 1] - gg) + Math.abs(px[i + 2] - b) < 60);
  for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
  while (st.length) {
    const k = st.pop(); if (seen[k]) continue; seen[k] = 1;
    if (!near(k * 4)) continue; px[k * 4 + 3] = 0;
    const x = k % w, y = (k / w) | 0;
    if (x > 0) st.push(k - 1); if (x < w - 1) st.push(k + 1); if (y > 0) st.push(k - w); if (y < h - 1) st.push(k + w);
  }
  g.putImageData(id, 0, 0); return c.toDataURL("image/png");
}
// スポイト：元の絵＋書き込みを重ねた見た目の色を拾う
function sampleColor(x, y) {
  const [NW, NH] = natSize(), c = document.createElement("canvas"); c.width = c.height = 1;
  const g = c.getContext("2d", { willReadFrequently: true });
  try {
    g.drawImage(mediaEl(), Math.min(NW - 1, Math.floor(x * NW)), Math.min(NH - 1, Math.floor(y * NH)), 1, 1, 0, 0, 1, 1);
    g.drawImage(canvas, Math.min(canvas.width - 1, Math.floor(x * canvas.width)), Math.min(canvas.height - 1, Math.floor(y * canvas.height)), 1, 1, 0, 0, 1, 1);
    const [R, G, B] = g.getImageData(0, 0, 1, 1).data;
    return "#" + [R, G, B].map((v) => v.toString(16).padStart(2, "0")).join("");
  } catch (e) { toast("⚠ 色を拾えなかった"); return null; }
}
function addLayer(name) {
  const d = curData(), id = d.layers.reduce((m, l) => Math.max(m, l.id), 0) + 1;
  d.layers.push({ id, name: name || `レイヤー${id}`, visible: true }); d.active = id;
  renderLayers(); return id;
}
function placeImage(src, nw, nh, x, y, from, msg) {
  pushUndo();
  const n = curData().strokes.filter((s) => s.type === "image").length + 1;
  const layer = addLayer(`貼り付け${n}`);
  x = Math.max(0, Math.min(1 - nw * 0.2, x)); y = Math.max(0, Math.min(1 - nh * 0.2, y));
  const item = { type: "image", src, pts: [[+x.toFixed(4), +y.toFixed(4)], [+(x + nw).toFixed(4), +(y + nh).toFixed(4)]], t: stamp(), layer, w: 0, color: "#000", from: from || null };
  curData().strokes.push(item);
  S.selItem = item; S.sel = null; setTool("move"); changed(); renderPins(); redraw();
  toast((msg || "貼り付けた") + "。ドラッグで動かす・右下の□で大きさ・上の○で回転");
}
function pasteClip() {
  const c = S.clip; if (!c) return false;
  const same = c.file === curMedia().file;
  placeImage(c.src, c.w, c.h, same ? c.from.x + 0.03 : 0.5 - c.w / 2, same ? c.from.y + 0.03 : 0.5 - c.h / 2, { ...c.from, file: c.file });
  return true;
}
async function pasteFile(file) {
  if (S.clip && file.size === S.clip.size) return pasteClip();   // 自分でコピーした物
  const url = URL.createObjectURL(file); const im = new Image(); im.src = url; await im.decode();
  const maxW = 1600, k = Math.min(1, maxW / im.naturalWidth);   // 大きすぎる画像は縮めて保存
  const cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
  cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
  const nw = Math.min(0.4, im.naturalWidth / natSize()[0]), nh = nw * (im.naturalHeight / im.naturalWidth) / aspectHW();
  placeImage(cv.toDataURL("image/png"), nw, nh, 0.5 - nw / 2, 0.5 - nh / 2, null);
}
// ------------------------------------------------------------ 文書（PDF・Office）の取り込み
const DOC_RE = /\.(pdf|pptx?|pptm|docx?|docm|rtf|xlsx?|xlsm|xlsb|csv|html?|mhtml?|psd|psb|ai)$/i;
const usable = (f) => /^(image|video)\//.test(f.type) || DOC_RE.test(f.name || "");
// 取り込み1件。ページが多い文書（409）は範囲を聞いて送り直す。やめたら null
async function sendImport(name, send) {
  const doc = DOC_RE.test(name || "");
  if (doc) toast(`${name} を変換中…（Office 文書は数秒〜数十秒）`, 180000);
  let pages = "";
  for (;;) {
    const r = await send(pages); const j = await r.json().catch(() => ({}));
    if (r.status === 409 && j.need_range) {
      const n = j.need_range;
      const ans = prompt(`${j.name || name} は ${n} ページあります。\n取り込むページを指定してください（例 1-10,15）。全部なら「全部」。`, `1-${Math.min(n, 30)}`);
      if (ans === null) { toast("取り込みをやめました", 2500); return null; }
      pages = ans.trim() || "全部"; continue;
    }
    if (!r.ok) { toast("⚠ 取り込めませんでした：" + (j.error || r.statusText), 6000); return null; }
    if (doc) toast(`${name} を ${(j.media || []).filter((m) => m.doc === (j.name || name.split(/[\\/]/).pop())).length || ""} ページ取り込みました`, 2500);
    if (j.skipped && j.skipped.length) toast("⚠ 取り込めなかった物：" + j.skipped.join(" / "), 8000);
    return j;
  }
}
const uploadFile = (f, params) => sendImport(f.name, (pages) => {
  const q = new URLSearchParams(params); if (pages) q.set("pages", pages);
  return fetch(`/api/upload?${q}`, { method: "POST", body: f });
});
const importPath = (path, body) => sendImport(path.split(/[\\/]/).pop(), (pages) =>
  fetch("/api/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, path, pages }) }));

// 今ひらいているタスクへ画像（スクショ等）を1枚として足す
async function addToCurrent(files, how = "スクショ") {
  files = files.filter(usable); if (!files.length || !S.cur) return;
  await flushDraft();
  const id = S.cur.meta.id;
  for (const f of files) {
    const t = new Date(), hh = [t.getHours(), t.getMinutes(), t.getSeconds()].map((x) => String(x).padStart(2, "0")).join("");
    const pasted = !f.name || /^image\.(png|jpe?g)$/i.test(f.name);
    const name = pasted ? `screenshot_${hh}.png` : f.name;
    const who = S.co ? "" : "利用者";
    const j = await uploadFile(f, { id, name, by: who || "手動", caption: pasted ? `${who}追加した${how}` : `${who}追加：${f.name}` });
    if (!j) return;
  }
  await openReview(id, 9999);   // 足した最後の1枚を開く
  loadList();
  toast(`このタスクに ${files.length} 枚足した。書き込んで「AIへ返す」でチェックバックできる`, 3500);
}
$("#btnAddShot").onclick = async () => {
  if (!S.cur) return $("#fileInput").click();
  try {
    for (const it of await navigator.clipboard.read()) {
      const t = it.types.find((x) => x.startsWith("image/"));
      if (t) { const blob = await it.getType(t); return addToCurrent([new File([blob], "", { type: t })]); }
    }
  } catch (e) {}
  toast("クリップボードに画像が無いよ（Win+Shift+S で撮ってから押してね）", 3500);
};
$("#btnCopy").onclick = copySelection;
$("#btnPaste").onclick = async () => {
  if (!S.cur) return;
  try {
    for (const it of await navigator.clipboard.read()) {
      const t = it.types.find((x) => x.startsWith("image/"));
      if (t) { const blob = await it.getType(t); return pasteFile(new File([blob], "clip.png", { type: t })); }
    }
  } catch (e) { /* 読めないときはアプリ内のコピーを使う */ }
  if (!pasteClip()) toast("貼り付ける画像が無いよ（先にコピーしてね）");
};

// ------------------------------------------------------------ レイヤー
function renderLayers() {
  if (!S.cur) return;
  const d = curData(), el = $("#layers");
  const count = (id) => d.strokes.filter((s) => s.layer === id).length + d.pins.filter((p) => p.layer === id).length;
  el.innerHTML = [...d.layers].reverse().map((l) => `<div class="layer ${l.id === d.active ? "on" : ""}" data-id="${l.id}">
    <button class="eye" title="${L("表示／非表示（非表示のレイヤーはAIへ返す画像に入らない）")}">${l.visible ? ICON.eye : ICON.eyeoff}</button>
    <span class="ln" title="ダブルクリックで名前を変える">${esc(l.name)}</span><span class="lc">${count(l.id)}</span></div>`).join("");
}
$("#layers").addEventListener("click", (e) => {
  const row = e.target.closest(".layer"); if (!row) return;
  const d = curData(), l = d.layers.find((x) => x.id === +row.dataset.id);
  if (e.target.closest(".eye")) { l.visible = !l.visible; if (S.selItem && S.selItem.layer === l.id) S.selItem = null; }
  else d.active = l.id;
  changed(); renderLayers(); redraw();
});
$("#layers").addEventListener("dblclick", (e) => {
  const row = e.target.closest(".layer"); if (!row) return;
  const l = curData().layers.find((x) => x.id === +row.dataset.id);
  const v = prompt("レイヤーの名前", l.name); if (v) { l.name = v.trim(); changed(); renderLayers(); }
});
$("#layAdd").onclick = () => { if (!S.cur) return; pushUndo(); addLayer(); changed(); };
$("#layDel").onclick = () => {
  if (!S.cur) return; const d = curData();
  if (d.layers.length < 2) { toast("最後の1枚は消せないよ"); return; }
  const l = d.layers.find((x) => x.id === d.active);
  const n = d.strokes.filter((s) => s.layer === l.id).length + d.pins.filter((p) => p.layer === l.id).length;
  if (n && !confirm(`「${l.name}」と中の書き込み ${n} 件を消す？`)) return;
  pushUndo();
  d.strokes = d.strokes.filter((s) => s.layer !== l.id); d.pins = d.pins.filter((p) => p.layer !== l.id);
  d.layers = d.layers.filter((x) => x !== l); d.active = d.layers[d.layers.length - 1].id; S.selItem = null;
  changed(); renderLayers(); renderPins(); redraw();
};
const moveLayer = (dir) => {
  if (!S.cur) return; const d = curData(), i = d.layers.findIndex((x) => x.id === d.active), j = i + dir;
  if (j < 0 || j >= d.layers.length) return;
  pushUndo(); [d.layers[i], d.layers[j]] = [d.layers[j], d.layers[i]]; changed(); renderLayers(); redraw();
};
$("#layUp").onclick = () => moveLayer(1);
$("#layDown").onclick = () => moveLayer(-1);

// ------------------------------------------------------------ 道具・色
$("#colors").innerHTML = COLORS.map((c, i) => `<button data-c="${c.c}" title="${c.name} (${i + 1})" style="background:${c.c}" class="${i ? "" : "on"}"></button>`).join("")
  + `<label class="custom" title="好きな色（スポイトで拾った色もここに入る）"><input type="color" id="customColor" value="#ff66cc"></label>`;
const setColor = (c) => {
  c = c.toLowerCase(); S.color = c; const preset = COLORS.some((x) => x.c === c);
  $$("#colors button").forEach((b) => b.classList.toggle("on", b.dataset.c === c));
  const cc = $("#customColor"); if (!preset) cc.value = c; cc.parentElement.classList.toggle("on", !preset); cc.parentElement.style.background = cc.value;
};
$("#customColor").addEventListener("input", (e) => setColor(e.target.value));
$("#customColor").parentElement.style.background = "#ff66cc";
const CURSOR = { eraser: "not-allowed", pin: "copy", move: "move", text: "text", zoom: "zoom-in", hand: "grab", picker: "cell" };
const setTool = (t) => {
  commitText();
  if (t === "picker" && S.tool !== "picker") S.prevTool = S.tool;
  S.tool = t; $$(".tools button").forEach((b) => b.classList.toggle("on", b.dataset.tool === t)); canvas.style.cursor = CURSOR[t] || "crosshair";
  if (t !== "move") { S.selItem = null; redraw(); }
};
$("#colors").onclick = (e) => { const b = e.target.closest("button"); if (b) setColor(b.dataset.c); };
$$(".tools button").forEach((b) => b.onclick = () => setTool(b.dataset.tool));
const setFill = (f) => { S.fill = f; $$(".fills button").forEach((x) => x.classList.toggle("on", x.dataset.fill === f)); };
$$(".fills button").forEach((b) => b.onclick = () => setFill(b.dataset.fill));
$("#btnFlipH").onclick = () => flipTarget("h");
$("#btnFlipV").onclick = () => flipTarget("v");
$("#btnRotL").onclick = () => rotateTarget(-15);
$("#btnRotR").onclick = () => rotateTarget(15);
$("#btnCutout").onclick = cutoutTarget;
$$(".widths button").forEach((b) => b.onclick = () => { S.width = +b.dataset.w; $$(".widths button").forEach((x) => x.classList.toggle("on", x === b)); });

// ------------------------------------------------------------ ピン一覧
function renderPins() {
  if (!S.cur) return;
  const d = curData(), el = $("#pins");
  const pins = [...d.pins].sort((a, b) => (a.t ?? 0) - (b.t ?? 0) || a.n - b.n);
  $("#pinsEmpty").style.display = pins.length ? "none" : "block";
  $("#pinScope").textContent = S.cur.meta.media.length > 1 ? `（${S.fi + 1}枚目）` : "";
  el.innerHTML = pins.map((p) => `<div class="pin ${S.focusPin === p.n ? "focus" : ""}" data-n="${p.n}">
    <div><div class="num" style="background:${p.color};${p.color === "#ffffff" || p.color === "#f5b700" ? "color:#111" : ""}" title="クリックで選ぶ → Delete で消す">${p.n}</div><button class="pindel" title="このピンを消す（Ctrl+Z で戻せる）">${ICON.trash}</button></div>
    <div>${p.t != null ? `<div class="tm">⏱ ${fmtT(p.t)}</div>` : ""}<div class="ta"><textarea id="pin-${p.n}" rows="2" placeholder="ここをどうしたい？">${esc(p.text)}</textarea><button class="mic" data-target="pin-${p.n}" title="音声入力">🎤</button></div></div></div>`).join("");
  renderMarks(); renderMediaTabs(); renderLayers();
}
$("#pins").addEventListener("input", (e) => {
  const m = e.target.id.match(/^pin-(\d+)$/); if (!m) return;
  const p = curData().pins.find((x) => x.n === +m[1]); if (p) { p.text = e.target.value; changed(); redraw(); }
});
$("#pins").addEventListener("focusin", (e) => { const m = (e.target.id || "").match(/^pin-(\d+)$/); if (m) { S.focusPin = +m[1]; redraw(); } });
function deletePin(p) {
  if (!p || !S.cur) return;
  if (recBtn && recBtn.dataset.target === `pin-${p.n}`) stopVoice();
  pushUndo(); removeItem(p); if (S.focusPin === p.n) S.focusPin = null;
  changed(); renderPins(); redraw(); toast(`ピン ${p.n} を消した（Ctrl+Z で戻せる）`, 1800);
}
// ピンを打った直後など、コメントが空のまま Delete を押したら、ピンごと消す
$("#pins").addEventListener("keydown", (e) => {
  const m = (e.target.id || "").match(/^pin-(\d+)$/);
  if (!m || e.key !== "Delete" || e.repeat || e.isComposing || e.target.value) return;
  e.preventDefault(); e.stopPropagation(); deletePin(curData().pins.find((x) => x.n === +m[1]));
});
$("#pins").addEventListener("click", (e) => {
  const del = e.target.closest(".pindel");
  if (del) { deletePin(curData().pins.find((x) => x.n === +del.closest(".pin").dataset.n)); return; }
  const num = e.target.closest(".num"); if (!num) return;
  const p = curData().pins.find((x) => x.n === +num.closest(".pin").dataset.n);
  if (p && p.t != null && isVideo()) { video.currentTime = p.t; }
  if (!p) return;
  S.focusPin = p.n; S.selItem = p;   // 選んだ状態にして、Delete で消せるようにする
  $$("#pins .pin").forEach((x) => x.classList.toggle("focus", +x.dataset.n === p.n));
  redraw();
});
$("#fileComment").addEventListener("input", (e) => { if (S.cur) { curData().comment = e.target.value; changed(); } });
$("#overall").addEventListener("input", (e) => { S.overall = e.target.value; changed(); });
$$(".vbtns button").forEach((b) => b.onclick = () => {
  S.verdict = S.verdict === b.dataset.v ? "" : b.dataset.v;
  $$(".vbtns button").forEach((x) => x.classList.toggle("on", x.dataset.v === S.verdict)); changed();
});

// ------------------------------------------------------------ 動画
function renderMarks() {
  if (!S.cur || !isVideo() || !video.duration) { $("#tlmarks").innerHTML = ""; return; }
  const d = curData(), ts = new Set([...d.strokes, ...d.pins].map((x) => x.t).filter((t) => t != null).map((t) => t.toFixed(2)));
  $("#tlmarks").innerHTML = [...ts].map((t) => `<i style="left:${(t / video.duration) * 100}%" title="${fmtT(+t)}"></i>`).join("");
}
function tick() {
  if (isVideo() && video.duration) {
    $("#vTime").textContent = `${fmtT(video.currentTime)} / ${fmtT(video.duration)}`;
    $("#tlfill").style.width = (video.currentTime / video.duration) * 100 + "%";
    $("#tlknob").style.left = (video.currentTime / video.duration) * 100 + "%";
    if (!video.paused) redraw();
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
const showPlay = () => { $("#vPlay").innerHTML = video.paused
  ? '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>'
  : '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M6 4.5h4.2v15H6zM13.8 4.5H18v15h-4.2z" fill="currentColor"/></svg>'; };
for (const ev of ["play", "pause", "emptied"]) video.addEventListener(ev, showPlay);
showPlay();
video.addEventListener("seeked", redraw);
video.addEventListener("pause", redraw);
$("#vPlay").onclick = () => (video.paused ? video.play() : video.pause());
const step = (n) => {
  video.pause();
  const f = Math.round(video.currentTime * FPS) + n;   // 今のコマ番号から数える（小数のずれをためない）
  video.currentTime = Math.max(0, Math.min(video.duration || 0, f / FPS + 0.0005));
};
// 実際のコマ間隔を測る（再生中に画面へ出たコマの時刻の差の最小）
(() => {
  if (!video.requestVideoFrameCallback) return;
  const STD = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60, 120];
  let last = null, best = 0, src = "";
  const cb = (now, md) => {
    if (video.currentSrc !== src) { src = video.currentSrc; last = null; best = 0; }
    if (last != null && !video.paused && !FPS_FIXED) {
      const d = md.mediaTime - last;
      if (d > 0.004 && d < 0.2 && (!best || d < best - 0.0005)) { best = d; const f = 1 / d; FPS = STD.reduce((a, b) => (Math.abs(b - f) < Math.abs(a - f) ? b : a)); }
    }
    last = md.mediaTime; video.requestVideoFrameCallback(cb);
  };
  video.requestVideoFrameCallback(cb);
})();
$("#vPrev").onclick = () => step(-1);
$("#vNext").onclick = () => step(1);
const jump = (sec) => { video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + sec)); };
// 秒送りの幅。−と＋は同じ秒数。右クリックで選び、次に開いたときも覚えておく
const JUMPS = [1, 3, 5, 10, 20, 30];
let jumpSec = JUMPS.includes(+localStorage.getItem("redpenJump")) ? +localStorage.getItem("redpenJump") : 10;
function setJump(n) {
  jumpSec = n; localStorage.setItem("redpenJump", String(n));
  $("#vBack10").textContent = `-${n}s`; $("#vFwd10").textContent = `+${n}s`;
  $("#vBack10").title = `${n}秒戻る (再生中は ←)　右クリックで秒数を変える`;
  $("#vFwd10").title = `${n}秒進む (再生中は →)　右クリックで秒数を変える`;
}
setJump(jumpSec);
const closeJumpMenu = () => { const m = $("#jumpMenu"); if (m) m.remove(); };
function openJumpMenu(btn) {
  closeJumpMenu();
  const m = document.createElement("div"); m.id = "jumpMenu"; m.className = "popmenu";
  m.innerHTML = `<div class="sub">送る秒数</div>` + JUMPS.map((n) => `<button data-n="${n}" class="${n === jumpSec ? "on" : ""}">${n}秒</button>`).join("");
  document.body.appendChild(m);
  const r = btn.getBoundingClientRect();
  m.style.left = Math.max(4, Math.min(innerWidth - m.offsetWidth - 4, r.left)) + "px"; m.style.top = Math.max(4, r.top - m.offsetHeight - 6) + "px";
  m.onclick = (e) => { const b = e.target.closest("button"); if (b) { setJump(+b.dataset.n); closeJumpMenu(); } };
}
for (const [id, dir] of [["#vBack10", -1], ["#vFwd10", 1]]) {
  $(id).onclick = () => jump(dir * jumpSec);
  $(id).addEventListener("contextmenu", (e) => { e.preventDefault(); openJumpMenu(e.currentTarget); });
}
document.addEventListener("pointerdown", (e) => { if (!e.target.closest("#jumpMenu")) closeJumpMenu(); }, true);
window.addEventListener("blur", closeJumpMenu);
// 再生速度（1倍→1.5倍→2倍）。ファイルを切り替えても、次に開いたときも同じ速度
const RATES = [1, 1.5, 2];
const setRate = (r) => {
  video.playbackRate = video.defaultPlaybackRate = r;
  const b = $("#vRate"); b.textContent = r + "x"; b.classList.toggle("on", r !== 1);
  localStorage.setItem("redpenRate", String(r));
};
const cycleRate = () => { const r = RATES[(RATES.indexOf(video.playbackRate) + 1) % RATES.length] || 1; setRate(r); toast(`再生速度 ${r}倍`, 800); };
$("#vRate").onclick = cycleRate;
video.addEventListener("loadedmetadata", () => { video.playbackRate = video.defaultPlaybackRate; });
setRate(RATES.includes(+localStorage.getItem("redpenRate")) ? +localStorage.getItem("redpenRate") : 1);
(() => {
  const tl = $("#timeline"); let drag = false;
  const seek = (e) => {
    const r = tl.getBoundingClientRect(); let t = ((e.clientX - r.left) / r.width) * (video.duration || 0);
    // 書き込みのあるコマの近くなら吸い付く
    const d = curData(); for (const x of [...d.strokes, ...d.pins]) if (x.t != null && Math.abs(x.t - t) / (video.duration || 1) * r.width < 6) { t = x.t; break; }
    video.currentTime = Math.max(0, t);
  };
  tl.addEventListener("pointerdown", (e) => { drag = true; video.pause(); tl.setPointerCapture(e.pointerId); seek(e); });
  tl.addEventListener("pointermove", (e) => drag && seek(e));
  tl.addEventListener("pointerup", () => (drag = false));
  tl.addEventListener("pointermove", (e) => {   // 指した位置の時刻を小さく出す（細かい合わせ用）
    const r = tl.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), s = f * (video.duration || 0);
    const tip = $("#tltip"); tip.style.left = f * 100 + "%";
    tip.textContent = fmtT(s);
  });
})();

// ------------------------------------------------------------ 音声入力（Web Speech API）
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, recBtn = null;
// マイクの固定。設定の mic は機器の名前の一部
async function micDevices() {
  try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((t) => t.stop()); } catch (e) {}   // 名前を読むのに一度許可が要る
  return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput" && d.label && d.deviceId !== "default" && d.deviceId !== "communications");
}
async function fillMics(cur) {
  const sel = $("#setMic"); sel.innerHTML = `<option value="">Windows の既定のマイク</option>`;
  let list = []; try { list = await micDevices(); } catch (e) {}
  for (const d of list) { const name = d.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, ""); sel.insertAdjacentHTML("beforeend", `<option value="${esc(name)}">${esc(name)}</option>`); }
  if (cur && ![...sel.options].some((o) => o.value === cur)) sel.insertAdjacentHTML("beforeend", `<option value="${esc(cur)}">${esc(cur)}（いまは見つからない）</option>`);
  sel.value = cur;
}
async function micTrack() {   // 設定のマイクの音の流れ。設定が空・見つからないときは null（＝既定のマイク）
  let want = ""; try { want = (await (await fetch("/api/config")).json()).mic || ""; } catch (e) {}
  if (!want || !navigator.mediaDevices) return null;
  const d = (await micDevices()).find((x) => x.label.includes(want));
  if (!d) { toast(`⚠ 設定のマイク「${want}」が見つからないので、既定のマイクで聞くよ`, 4000); return null; }
  const st = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: d.deviceId } } });
  return st.getAudioTracks()[0];
}
let micTr = null;
async function startVoice(ta, btn) {
  if (!SR) { toast("このブラウザは音声入力に未対応（Chromeで開いてね）"); return; }
  stopVoice();
  try { micTr = await micTrack(); } catch (e) { micTr = null; toast("⚠ 設定のマイクを開けないので、既定のマイクで聞くよ", 4000); }
  rec = new SR(); rec.lang = "ja-JP"; rec.continuous = true; rec.interimResults = true;
  const base = ta.value ? ta.value.replace(/\s*$/, "") + (/[。！？!?]$/.test(ta.value.trim()) ? "" : " ") : "";
  let finals = "";
  rec.onresult = (ev) => {
    let interim = "";
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const r = ev.results[i]; if (r.isFinal) finals += r[0].transcript; else interim += r[0].transcript;
    }
    ta.value = base + finals + interim; ta.dispatchEvent(new Event("input", { bubbles: true }));
  };
  rec.onerror = (ev) => { if (ev.error !== "no-speech" && ev.error !== "aborted") toast("音声入力エラー：" + ev.error); };
  rec.onend = () => { if (recBtn) recBtn.classList.remove("rec"); rec = null; recBtn = null; if (micTr) { micTr.stop(); micTr = null; } };
  recBtn = btn; if (btn) btn.classList.add("rec");
  try { micTr ? rec.start(micTr) : rec.start(); } catch (e) { toast("音声入力を開始できない"); }
}
function stopVoice() { if (rec) { try { rec.stop(); } catch (e) {} } }
document.addEventListener("click", (e) => {
  const b = e.target.closest(".mic"); if (!b) return;
  if (recBtn === b) { stopVoice(); return; }
  const ta = document.getElementById(b.dataset.target); ta.focus(); startVoice(ta, b);
});

// ------------------------------------------------------------ 保存（下書き・返却）
function collect() {
  const files = {};
  for (const [k, v] of Object.entries(S.data)) files[k] = v;
  return { overall: S.overall, verdict: S.verdict, files };
}
function changed() { S.dirty = true; clearTimeout(changed._t); changed._t = setTimeout(flushDraft, 800); $("#saved").textContent = "編集中…"; }
async function flushDraft() {
  if (!S.cur || !S.dirty) return;
  S.dirty = false;
  try { await post(`/api/reviews/${S.cur.meta.id}/draft`, collect()); $("#saved").textContent = "下書き保存 " + new Date().toLocaleTimeString(); }
  catch (e) { S.dirty = true; $("#saved").textContent = "⚠ 下書き保存に失敗：" + e.message; }
}

// all=true（書き出し用）：書き込みの無いページも、元の画像のまま入れる
async function snapshots(all = false) {
  const out = [];
  const media = S.cur.meta.media;
  for (let i = 0; i < media.length; i++) {
    const m = media[i], d0 = S.data[m.file];
    const d = { ...d0, strokes: d0.strokes.filter((s) => (layerOf(s, d0) || { visible: true }).visible), pins: d0.pins.filter((p) => (layerOf(p, d0) || { visible: true }).visible) };
    if (all && m.removed) continue;   // 書き出しでは✖で外したファイルを入れない
    if (!d.strokes.length && !d.pins.length && !(all && m.kind !== "video")) continue;
    await preloadImages(d);
    const base = `${String(i + 1).padStart(2, "0")}_${m.file.replace(/\.[^.]+$/, "")}`;
    const url = `/files/${S.cur.meta.id}/source/${encodeURIComponent(m.file)}`;
    if (m.kind === "video") {
      const v = document.createElement("video"); v.muted = true; v.preload = "auto"; v.src = url;
      await new Promise((ok, ng) => { v.onloadeddata = ok; v.onerror = () => ng(new Error("動画を読めない")); });
      const groups = [];
      for (const x of [...d.strokes, ...d.pins]) {
        const t = x.t ?? 0; let g = groups.find((g) => Math.abs(g.t - t) <= SAME_FRAME);
        if (!g) groups.push((g = { t, s: [], p: [] }));
        (x.pts ? g.s : g.p).push(x);
      }
      groups.sort((a, b) => a.t - b.t);
      for (const g of groups) {
        v.currentTime = g.t; await new Promise((ok) => (v.onseeked = ok));
        out.push({ name: `${base}_t${g.t.toFixed(2).replace(".", "s")}.png`, data: render(v, v.videoWidth, v.videoHeight, g.s, g.p, d.layers) });
      }
    } else {
      const im = new Image(); im.src = url; await im.decode();
      out.push({ name: `${base}.png`, data: render(im, im.naturalWidth, im.naturalHeight, d.strokes, d.pins, d.layers) });
    }
  }
  return out;
}
function render(src, W, H, strokes, pins, layers) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d"); x.drawImage(src, 0, 0, W, H);
  drawItems(x, W, H, strokes, pins, true, layers);
  return c.toDataURL("image/png");
}
async function submit() {
  if (!S.cur) return;
  const empty = !S.overall.trim() && !S.verdict && Object.values(S.data).every((d) => !d.strokes.length && !d.pins.length && !d.comment.trim());
  if (empty && !confirm("何も書き込みがないけど、このまま返す？")) return;
  stopVoice(); commitText();
  const btn = $("#btnSubmit"); btn.disabled = true; btn.textContent = "書き出し中…";
  try {
    const body = collect(); body.snapshots = await snapshots();
    const meta = await post(`/api/reviews/${S.cur.meta.id}/submit`, body);
    S.dirty = false; meta.dir = S.cur.meta.dir; S.cur.meta = meta;
    toast(L("AIへ返したよ ✅（履歴アーカイブから開き直せる）"), 3000);
    if (meta.reply_error) toast("⚠ 返信フォルダへ置けませんでした：" + meta.reply_error, 8000);
    else if (meta.source && meta.source.type === "inbox") toast("完了にして、返信フォルダへ置いたよ ✅", 3500);
    if (S.co && meta.link) openHandoff(meta.id);   // 戻り先があれば、そのまま「Copilot へ渡す」を出す
    // 返したら表示を閉じる：ほかに添削待ちがあればそれを開き、無ければ空の画面へ
    const p = (await api("/api/reviews?status=pending").catch(() => [])).filter((x) => x.id !== meta.id);
    const w = S.waiting.find((id) => p.some((x) => x.id === id));   // 後回しにした依頼を先に開く
    S.waiting = S.waiting.filter((id) => id !== w && p.some((x) => x.id === id));
    if (w || p.length) location.hash = `#/review/${w || p[0].id}`; else { closeReview(); renderWaiting(); }
    loadList();
  } catch (e) { toast("⚠ 返却に失敗：" + e.message, 5000); }
  finally { btn.disabled = false; if (S.cur) renderDone(); }
}
$("#btnSubmit").onclick = submit;

// ------------------------------------------------------------ 書き出し（PDF・画像・コメント一覧）
async function doExport() {
  if (!S.cur) return;
  stopVoice(); commitText();
  S.dirty = true; await flushDraft();   // いまの書き込みとコメントを先に保存する
  const id = S.cur.meta.id;
  let dest = "";
  const pk = await fetch("/api/pick_folder", { method: "POST", body: "{}" });
  if (pk.status !== 501) {   // アプリの窓：書き出す場所を選ぶ。ブラウザ：zip をダウンロード
    const j = await pk.json().catch(() => ({}));
    if (!j.path) return toast("書き出しをやめました", 2000);
    dest = j.path;
  }
  const btn = $("#btnExport"); btn.disabled = true;
  toast("書き出し中…（ページが多いと少しかかります）", 120000);
  try {
    const pages = await snapshots(true);
    const r = await fetch(`/api/reviews/${id}/export`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pages, verdict: S.verdict, dest }) });
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || r.statusText); }
    if (dest) {
      const j = await r.json();
      toast("書き出したよ ✅ " + j.folder, 4000);
      if (confirm(`書き出しました。\n${j.folder}\n\n${j.files.length} 個のファイル（PDF・画像・コメント一覧）\n\nフォルダを開きますか？`))
        post("/api/reveal", { path: j.folder }).catch(() => {});
    } else {
      const blob = await r.blob();
      const cd = r.headers.get("Content-Disposition") || "";
      const name = decodeURIComponent((cd.match(/filename\*=UTF-8''([^;]+)/) || [])[1] || "赤ペン.zip");
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      toast("書き出したよ ✅（ダウンロードの zip）", 3000);
    }
  } catch (e) { toast("⚠ 書き出しに失敗：" + e.message, 6000); }
  finally { btn.disabled = false; }
}
$("#btnExport").onclick = doExport;

// ------------------------------------------------------------ Copilot へ渡す（貼るだけで戻せるように用意する）
// Copilot には外から書き込む口が無いので、文章と画像をクリップボードに用意して、戻り先の会話を開く
let HO = null;
async function openHandoff(id, pages) {
  toast("渡す物を用意中…", 60000);
  try {
    HO = await post(`/api/reviews/${id}/handoff`, pages ? { pages, verdict: S.verdict } : {});
  } catch (e) { return toast("⚠ 用意できませんでした：" + e.message, 6000); }
  toast("用意できたよ", 1500);
  $("#hoTextArea").value = HO.text;
  $("#hoThumbs").innerHTML = HO.images.map((p) => `<img src="/files/${id}/${p.split(/[\\/]/).slice(-4).join("/")}" alt="">`).join("");
  $("#hoImg").disabled = !HO.images.length;
  $("#hoImg").textContent = HO.images.length ? `② 画像をコピー（${HO.images.length}枚）` : "② 画像なし（書き込みが無い）";
  $("#hoOpen").textContent = HO.link ? "③ 戻り先を開く" : "③ Copilot を開く";
  $("#hoInfo").textContent = HO.link ? `戻り先：${HO.link}` : "戻り先が未設定なので、Copilot のトップを開きます（右の「戻り先」欄に会話のアドレスを入れておけます）";
  $("#handoffModal").hidden = false;
}
$("#hoText").onclick = async () => {
  try { await navigator.clipboard.writeText(HO.text); toast("文章をコピーしたよ。Ctrl+V で貼れる", 2500); }
  catch (e) { $("#hoTextArea").select(); document.execCommand("copy"); toast("文章をコピーしたよ", 2500); }
};
$("#hoImg").onclick = async () => {
  try { const j = await post("/api/clipboard_files", { paths: HO.images }); toast(`画像 ${j.count} 枚をコピーしたよ。Ctrl+V で貼れる`, 2500); }
  catch (e) { toast("⚠ 画像をコピーできませんでした：" + e.message, 5000); }
};
$("#hoOpen").onclick = () => post("/api/open_url", { url: HO.url }).catch((e) => toast("⚠ " + e.message, 4000));
$("#hoFolder").onclick = () => post("/api/reveal", { path: HO.folder }).catch(() => {});
$("#hoClose").onclick = () => ($("#handoffModal").hidden = true);
$("#btnHandoff").onclick = async () => {
  if (!S.cur) return;
  stopVoice(); commitText(); S.dirty = true; await flushDraft();
  openHandoff(S.cur.meta.id, await snapshots());
};
$("#linkUrl").addEventListener("change", async () => {
  if (!S.cur) return;
  try { S.cur.meta.link = (await post(`/api/reviews/${S.cur.meta.id}/meta`, { link: $("#linkUrl").value.trim() })).link || ""; toast("戻り先を保存したよ", 1500); }
  catch (e) { toast("⚠ " + e.message, 4000); $("#linkUrl").value = S.cur.meta.link || ""; }
});
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.shiftKey && (e.key === "S" || e.key === "s")) { e.preventDefault(); doExport(); }
});
function closeReview() {   // 何も開いていない画面に戻す
  commitText(); stopVoice();
  S.cur = null; S.data = {}; S.fi = 0; S.sel = null; S.selItem = null;
  try { video.pause(); } catch (e) {}
  if (location.hash) history.replaceState(null, "", location.pathname);
  document.title = S.appName;
  $("#frame").style.display = "none"; $("#empty").style.display = "";
  $("#vbar").style.display = "none";
  for (const id of ["mediatabs", "fileCount", "taskinfo", "note", "fileCap", "layers", "pins", "doneBox", "saved", "pinScope"]) $("#" + id).innerHTML = "";
  $("#fileComment").value = ""; $("#overall").value = ""; S.overall = ""; S.verdict = ""; $("#linkUrl").value = "";
  $$(".vbtns button").forEach((b) => b.classList.remove("on"));
  $("#btnSubmit").textContent = L("AIへ返す");
  $("#pinsEmpty").style.display = "block";
  drawOverlay(); renderList();
}

// ------------------------------------------------------------ 持ち込み（ドロップ・貼り付け）
let pendingFiles = [];
function askNew(files) {
  const all = files; files = files.filter(usable);
  if (!files.length) { if (all.length) toast("この種類は開けません（画像・動画・PDF・PowerPoint・Excel・Word・HTML・Photoshop・Illustrator）", 4000); return; }
  // 毎回の入力をやめ、名前は自動で付ける（ファイル名、無ければ日付と時刻）。作成者は設定の名前
  pendingFiles = files;
  openNew(autoTask(files), S.co ? "" : "手動");
}
function autoTask(files) {
  const real = files.filter((f) => f.name && !/^image(\s*\(\d+\))?\.(png|jpe?g|gif|webp|bmp)$/i.test(f.name));   // 貼り付けた画像は名前が無い／image.png
  if (!real.length) {
    const d = new Date(), z = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`;
  }
  const stem = real[0].name.replace(/\.[^.]+$/, "");
  return files.length > 1 ? `${stem} ほか${files.length - 1}件` : stem;
}
$("#newCancel").onclick = () => ($("#newModal").hidden = true);
$("#newOk").onclick = () => { $("#newModal").hidden = true; openNew($("#newTask").value || autoTask(pendingFiles), $("#newAgent").value || (S.co ? "" : "手動")); };
async function openNew(task, agent) {
  let id = "";
  for (const f of pendingFiles) {
    const name = f.name || `paste_${Date.now()}.png`;
    const p = { name, task, agent }; if (id) p.id = id;
    const j = await uploadFile(f, p);
    if (j) id = j.id;
  }
  if (!id) return;
  if (location.hash === `#/review/${id}`) route(); else location.hash = `#/review/${id}`;
  loadList();
}
$("#btnNew").onclick = () => $("#fileInput").click();
$("#fileInput").onchange = (e) => { askNew([...e.target.files]); e.target.value = ""; };
document.addEventListener("dragover", (e) => { e.preventDefault(); document.body.classList.add("dragover"); });
document.addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("dragover"); });
document.addEventListener("drop", (e) => {
  e.preventDefault(); document.body.classList.remove("dragover");
  const files = [...e.dataTransfer.files];
  if (S.cur && $$(".modal").every((m) => m.hidden)) return addToCurrent(files, "画像");   // 開いているタスクへ足す
  askNew(files);
});
let shiftPaste = false;   // Ctrl+Shift+V＝今の画像の上に貼る
document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") shiftPaste = e.shiftKey; }, true);
document.addEventListener("paste", (e) => {
  if (/TEXTAREA|INPUT/.test(document.activeElement.tagName)) return;
  const files = [...e.clipboardData.items].filter((i) => i.kind === "file").map((i) => i.getAsFile());
  const txt = e.clipboardData.getData("text") || "";
  if (!files.length && looksPath(txt) && $$(".modal").every((m) => m.hidden)) { e.preventDefault(); return openPathModal(txt); }   // パスを貼ったら「パスで開く」へ
  if (S.cur && $$(".modal").every((m) => m.hidden)) {
    e.preventDefault();
    const im = files.find((f) => /^image\//.test(f.type));
    if (!im) { if (!pasteClip()) toast("貼り付ける画像が無いよ"); return; }
    if (S.clip && im.size === S.clip.size) return pasteClip();   // アプリ内でコピーした物は画像の上へ
    if (shiftPaste) return pasteFile(im);                         // Ctrl+Shift+V は画像の上へ
    return addToCurrent([im]);                                     // スクショは新しい1枚としてこのタスクへ
  }
  if (files.length) askNew(files);
});

// ------------------------------------------------------------ パスで開く
const looksPath = (t) => /^\s*"?([A-Za-z]:[\\/]|\\\\)/.test(t);
function openPathModal(text = "") {
  $("#pathList").value = text.trim(); $("#pathTask").value = "";
  $("#pathAdd").checked = false; $("#pathAdd").parentElement.style.display = S.cur ? "" : "none";
  $("#pathModal").hidden = false; $("#pathList").focus();
}
$("#btnPath").onclick = () => openPathModal();
$("#pathCancel").onclick = () => ($("#pathModal").hidden = true);
$("#pathOk").onclick = async () => {
  const paths = $("#pathList").value.split(/\r?\n/).map((s) => s.trim().replace(/^"|"$/g, "")).filter(Boolean);
  if (!paths.length) return toast("パスを入れてください", 2500);
  $("#pathModal").hidden = true;
  await flushDraft();
  let id = $("#pathAdd").checked && S.cur ? S.cur.meta.id : "";
  const task = $("#pathTask").value.trim(), agent = S.co ? "" : "手動";
  for (const path of paths) {
    const j = await importPath(path, { id, task: task || "", agent, by: id ? (S.co ? "手動" : "利用者") : "" });
    if (j) id = j.id;
  }
  if (!id) return;
  if (location.hash === `#/review/${id}`) await openReview(id, 9999); else location.hash = `#/review/${id}`;
  loadList();
};

// ------------------------------------------------------------ 設定
function setPane(id) {
  $$(".settabs button").forEach((b) => b.classList.toggle("on", b.dataset.pane === id));
  $$("#settings .pane").forEach((p) => (p.hidden = p.id !== id));
}
$$(".settabs button").forEach((b) => b.onclick = () => setPane(b.dataset.pane));
function showAgents(list) {
  $("#aiAgents").innerHTML = list.map((a) => `<div class="aiagent"><b>${esc(a.name)}</b><span class="st">${a.connected ? "✅ 登録済み" : a.found ? "未登録" : "このPCに見つからない"}</span>
    <button data-key="${a.key}" data-act="${a.connected ? "disconnect" : "connect"}" class="${a.connected || !a.found ? "" : "primary"}" title="${esc(a.path)}">${a.connected ? "外す" : "登録する"}</button></div>`).join("");
}
async function loadAi() {
  const c = await api("/api/ai");
  showAgents(c.agents); $("#aiText").value = c.text;
  $("#aiEnabled").checked = c.ai_enabled; $("#aiFront").checked = c.ai_front; $("#aiExtra").value = c.ai_extra || "";
  const w = $("#aiWait"); if (![...w.options].some((o) => +o.value === c.ai_wait)) w.insertAdjacentHTML("beforeend", `<option value="${+c.ai_wait}">${+c.ai_wait}秒</option>`);
  w.value = String(c.ai_wait); $("#aiFrontRow").hidden = !S.co;
  return c;
}
$("#aiAgents").onclick = async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  try { const r = await post("/api/ai", { action: b.dataset.act, key: b.dataset.key }); showAgents(r.agents); toast(b.dataset.act === "connect" ? "登録しました。AI の新しい会話から使えます" : "登録を外しました", 3000); }
  catch (err) { toast("⚠ " + err.message, 6000); }
};
$("#aiCopy").onclick = async () => {
  const t = $("#aiText"); try { await navigator.clipboard.writeText(t.value); } catch (e) { t.select(); document.execCommand("copy"); }
  toast("コピーしました。AI の会話に貼ってください", 3000);
};
$("#btnSettings").onclick = async () => {
  setPane("paneBase");
  S.aiOk = await loadAi().then(() => true, () => false);   // 裏のサーバーが古い版のまま動いているときは、連携の欄を出さない
  $(".settabs").hidden = !S.aiOk;
  const c = await api("/api/config");
  $("#setRoot").value = c.archive_root; $("#setOpen").value = c.open_mode || "app";
  $("#setAuthor").value = c.author || ""; fillMics(c.mic || ""); $("#setWatch").value = c.watch_dir || ""; $("#setReply").value = c.reply_dir || "";
  $("#setInfo").textContent = `ポート ${c.port} ／ 設定ファイル：${c.config_path || "アプリのフォルダの config.json"}`;
  $("#settings").hidden = false;
};
$("#setCancel").onclick = () => ($("#settings").hidden = true);
$("#setSave").onclick = async () => {
  try { if (S.aiOk) await post("/api/ai", { ai_enabled: $("#aiEnabled").checked, ai_front: $("#aiFront").checked, ai_wait: +$("#aiWait").value, ai_extra: $("#aiExtra").value });
    await post("/api/config", { archive_root: $("#setRoot").value.trim(), open_mode: $("#setOpen").value, author: $("#setAuthor").value.trim(), mic: $("#setMic").value, watch_dir: $("#setWatch").value.trim(), reply_dir: $("#setReply").value.trim() }); toast(S.co ? "設定を保存しました" : "設定を保存したよ"); $("#settings").hidden = true; loadList(); }
  catch (e) { toast("⚠ " + e.message, 4000); }
};

// ------------------------------------------------------------ キーボード
document.addEventListener("keydown", (e) => {
  const typing = /TEXTAREA|INPUT|SELECT/.test(document.activeElement.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); submit(); return; }
  if (e.key === "Escape") { stopVoice(); closeJumpMenu(); if (typing) document.activeElement.blur(); $$(".modal").forEach((m) => (m.hidden = true)); if (!typing) { S.sel = null; S.selItem = null; redraw(); } return; }
  if (typing) return;
  const mod = e.ctrlKey || e.metaKey;
  // タブを選んでいるときは ←→ で隣のタブへ（画像の上などをクリックすると、いつもの ←→ に戻る）
  if (!mod && !e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
    const tab = document.activeElement.closest("#mediatabs button[data-i], .tabs button");
    if (tab) {
      e.preventDefault(); const dir = e.key === "ArrowRight" ? 1 : -1;
      if (tab.dataset.i != null) { const n = S.fi + dir; if (n >= 0 && n < S.cur.meta.media.length) showFile(n); }
      else { const all = [...$$(".tabs button")], t = all[all.indexOf(tab) + dir]; if (t) { t.focus(); t.click(); } }
      return;
    }
  }
  if (mod && e.key.toLowerCase() === "c") { e.preventDefault(); copySelection(); return; }
  if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); S.sel = null; redraw(); return; }
  if (mod && e.key.toLowerCase() === "a") { e.preventDefault(); if (S.cur) { S.sel = { type: "rect", pts: [[0, 0], [1, 1]] }; redraw(); } return; }
  if (S.cur && (e.key === "Delete" || e.key === "Backspace")) {
    e.preventDefault();
    if (S.selItem && S.selItem.pts == null) deletePin(S.selItem);
    else if (S.selItem) { pushUndo(); removeItem(S.selItem); changed(); renderPins(); redraw(); }
    else if (S.sel) deleteInSelection();
    return;
  }
  if (S.cur && S.selItem && S.tool === "move" && e.key.startsWith("Arrow")) {   // 矢印キーで少しずつ動かす
    e.preventDefault(); const st = unpx(e.shiftKey ? 10 : 1), o = JSON.parse(JSON.stringify(S.selItem));
    pushUndo(); moveItem(S.selItem, o, e.key === "ArrowLeft" ? -st : e.key === "ArrowRight" ? st : 0, (e.key === "ArrowUp" ? -st : e.key === "ArrowDown" ? st : 0) / aspectHW());
    changed(); redraw(); return;
  }
  if (mod && S.cur && (e.key === "0" || e.key === "1" || e.key === "=" || e.key === "+" || e.key === ";" || e.key === "-")) {   // 拡大表示
    e.preventDefault();
    if (e.key === "0") zoomFit(); else if (e.key === "1") zoomActual(); else zoomStep(e.key === "-" ? -1 : 1);
    return;
  }
  if (e.key === " " && !mod) {   // Space：押している間は手のひら（動画はドラッグしなければ再生／停止）
    e.preventDefault();
    if (!spaceDown) { spaceDown = true; spaceUsed = false; $("#stage").classList.add("spacehand"); }
    return;
  }
  if (mod && e.key.toLowerCase() === "r") { e.preventDefault(); toggleView("rulers"); return; }
  if (mod && (e.key === "@" || e.key === "'" || e.key === "`")) { e.preventDefault(); toggleView("grid"); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); undo(e.shiftKey ? 1 : -1); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); undo(1); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tools = { v: "move", m: "select", l: "lasso", p: "pen", a: "arrow", u: "line", r: "rect", e: "ellipse", t: "text", n: "pin", x: "eraser", z: "zoom", h: "hand", i: "picker" };
  if (e.key.toLowerCase() === "f") { const o = ["none", "solid", "half"]; setFill(o[(o.indexOf(S.fill) + 1) % 3]); toast({ none: "線だけ", solid: "塗りつぶし", half: "半透明で塗る" }[S.fill], 1000); return; }
  if (tools[e.key.toLowerCase()]) { setTool(tools[e.key.toLowerCase()]); return; }
  if (/^[1-6]$/.test(e.key)) { setColor(COLORS[+e.key - 1].c); return; }
  if (S.cur && (e.key === "PageDown" || e.key === "]")) { e.preventDefault(); showFile(Math.min(S.cur.meta.media.length - 1, S.fi + 1)); return; }
  if (S.cur && (e.key === "PageUp" || e.key === "[")) { e.preventDefault(); showFile(Math.max(0, S.fi - 1)); return; }
  if (isVideo()) {
    // 一時停止中は ←→ で1コマ（Shiftで10コマ）。再生中は秒送り（Shiftで止めて1コマ）
    if (e.key === "ArrowLeft") { e.preventDefault(); video.paused ? step(e.shiftKey ? -10 : -1) : (e.shiftKey ? step(-1) : jump(-jumpSec)); }
    if (e.key === "ArrowRight") { e.preventDefault(); video.paused ? step(e.shiftKey ? 10 : 1) : (e.shiftKey ? step(1) : jump(jumpSec)); }
    if (e.key === ",") { e.preventDefault(); step(-1); }
    if (e.key === ".") { e.preventDefault(); step(1); }
    if (e.key.toLowerCase() === "s") { e.preventDefault(); cycleRate(); }
  }
});

document.addEventListener("keyup", (e) => {
  if (e.key !== " " || !spaceDown) return;
  spaceDown = false; $("#stage").classList.remove("spacehand");
  if (!spaceUsed && isVideo() && !/TEXTAREA|INPUT|SELECT/.test(document.activeElement.tagName)) video.paused ? video.play() : video.pause();
});
window.addEventListener("blur", () => { spaceDown = false; $("#stage").classList.remove("spacehand"); endPan(); });

// ------------------------------------------------------------ 版（AI連携版／デスクトップ版）
function applyEdition(c) {
  S.co = c.edition === "company";
  document.body.classList.toggle("company", S.co);
  if (!S.co) return;
  $("#empty").innerHTML = `<div class="big">✎</div><p>画像・動画をここへドラッグ＆ドロップ、または Ctrl+V で貼り付けて始めます。</p><p class="sub">書き込んだら「完了にする」で保存します。保存先は右上の ⚙ 設定で変えられます。</p>`;
  $("#search").placeholder = "検索（タスク・作成者・メモ）";
  $("#btnCutout").title = "背景切り抜き　貼った画像か選択範囲の背景を透明にする（四隅の色を目印に抜く）";
  const ag = $("#newAgent"); ag.value = ""; ag.removeAttribute("list"); ag.placeholder = "（任意）";
  ag.parentElement.firstChild.textContent = "作成者";
  $("#newModal h2").textContent = "新しいレビュー";
  $("#setOpen").parentElement.style.display = "none";
  $("#setRoot").placeholder = "C:\\Users\\…\\Documents\\赤ペンバック";
  $("#settings .sub").textContent = "変更すると、以後のレビューはこのフォルダへ保存されます。今までの履歴は元のフォルダに残ります（一覧は新しい保存先のものだけ）。";
  if (S.cur) renderDone(); else $("#btnSubmit").textContent = L("AIへ返す");
  if (!c.ai_seen) {   // はじめての起動だけ、AIとの連携の案内を出す
    post("/api/ai", { ai_seen: true }).then((r) => {   // もうつないであるなら出さない（届いた依頼にかぶせない）
      if (!r.agents.some((a) => a.connected)) $("#btnSettings").onclick().then(() => setPane("paneAi"));
    }).catch(() => {});
  }
}
S.co = false; S.appName = "赤ペンバック";
api("/api/config").then(applyEdition).catch(() => {});

// ------------------------------------------------------------ 起動・AIからの呼び出し
async function route() {
  const m = location.hash.match(/^#\/review\/(.+)$/);
  if (m) openReview(decodeURIComponent(m[1]));
}
window.addEventListener("hashchange", route);
window.addEventListener("beforeunload", () => { if (S.dirty) navigator.sendBeacon && flushDraft(); });
// 添削の途中か？（途中なら、新しい依頼が来ても画面を切り替えない）
function isBusy() {
  if (!S.cur || S.cur.meta.status !== "pending") return false;
  if (rec || S.drawing || S.drag) return true;                        // 音声入力中・描いている最中
  const a = document.activeElement;
  if (a && /TEXTAREA|INPUT/.test(a.tagName) && a.id !== "search") return true;   // 文字を打っている
  if (S.dirty || (S.overall || "").trim() || S.verdict) return true;
  return Object.values(S.data).some((d) => d.strokes.length || d.pins.length || (d.comment || "").trim());
}
S.waiting = [];   // 後回しにした新しい依頼
function renderWaiting() {
  S.waiting = S.waiting.filter((id) => !S.cur || id !== S.cur.meta.id);
  let el = $("#waitBar");
  if (!S.waiting.length) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement("div"); el.id = "waitBar"; el.className = "waitbar";
    document.body.appendChild(el);
    el.addEventListener("click", (e) => {
      if (e.target.closest(".go")) { const id = S.waiting.shift(); renderWaiting(); location.hash = `#/review/${id}`; }
      else if (e.target.closest(".x")) { S.waiting = []; renderWaiting(); }
    });
  }
  el.innerHTML = `📩 新しい確認依頼が ${S.waiting.length} 件 届いた（今の添削はそのまま。返したら開くよ）<button class="go">今すぐ開く</button><button class="x" title="閉じる（左の一覧の「添削待ち」から開ける）">✖</button>`;
}
function openFocus(id) {
  if (location.hash !== `#/review/${id}`) location.hash = `#/review/${id}`; else route();
}
async function heartbeat() {
  try {
    const r = await api("/api/heartbeat");
    if (r.focus) {
      const same = S.cur && S.cur.meta.id === r.focus;
      if (!same && isBusy()) {
        if (!S.waiting.includes(r.focus)) S.waiting.push(r.focus);
        renderWaiting();
      } else {
        openFocus(r.focus);
        toast("新しい確認依頼が来たよ ✎", 3500);
      }
      loadList();
      try { if (Notification.permission === "granted") new Notification(S.appName, { body: "新しい確認依頼が来たよ" }); } catch (e) {}
    }
  } catch (e) {}
}
setInterval(heartbeat, 1500); heartbeat();
// 裏に回ると時計が止まりがちなので、前に出た瞬間にすぐ確認する（届いていた依頼をすぐ開く）
document.addEventListener("visibilitychange", () => { if (!document.hidden) { heartbeat(); loadList(); } });
window.addEventListener("focus", () => { heartbeat(); loadList(); });
setInterval(loadList, 5000);
loadList().then(async () => {
  if (location.hash) return route();
  const p = await api("/api/reviews?status=pending").catch(() => []);
  if (p.length) location.hash = `#/review/${p[0].id}`;
});
try { if (window.Notification && Notification.permission === "default") Notification.requestPermission(); } catch (e) {}

// タスク名をあとから変える（自動の名前で開くので、変えたいときだけ。クリック→入力）
$("#taskinfo").addEventListener("click", async (e) => {
  if (!e.target.classList.contains("rename") || !S.cur) return;
  const v = prompt("タスク名", S.cur.meta.task || "");
  if (v === null || !v.trim() || v.trim() === S.cur.meta.task) return;
  try { S.cur.meta = await post(`/api/reviews/${S.cur.meta.id}/meta`, { task: v.trim() }); e.target.textContent = S.cur.meta.task; document.title = `${S.appName} - ${S.cur.meta.task}`; loadList(); }
  catch (err) { toast("⚠ " + err.message, 4000); }
});

// 動画の音。音量と消音は次に開いたときも覚えておく
(() => {
  const vol = $("#vVol"), mute = $("#vMute");
  const saved = JSON.parse(localStorage.getItem("redpenSound") || '{"v":0.8,"m":false}');
  video.volume = saved.v; video.muted = saved.m; vol.value = saved.v;
  const show = () => {
    const off = video.muted || video.volume === 0;
    mute.textContent = off ? "🔇" : video.volume < 0.4 ? "🔉" : "🔊";
    mute.classList.toggle("off", off);
    localStorage.setItem("redpenSound", JSON.stringify({ v: video.volume, m: video.muted }));
  };
  vol.oninput = () => { video.volume = +vol.value; if (video.volume > 0) video.muted = false; show(); };
  mute.onclick = () => { video.muted = !video.muted; if (!video.muted && video.volume === 0) { video.volume = 0.8; vol.value = 0.8; } show(); };
  video.addEventListener("volumechange", show);
  show();
})();
