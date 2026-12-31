/* Pannello visitatore (effetti e animazioni). Testi tradotti lato server (locale Flarum). */
export function createPanel(c) {
  if (c.__panel) { return c.__panel; }
  var d = c.i18n || {};
  function t(key) { return d[key] || key; }
  var LANG = (document.documentElement.getAttribute('lang') || '').split(/[-_]/)[0];
var KEY_EMOJI = 'dfest_stop_emoji', KEY_LOGO = 'dfest_stop_logo';
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
function clampInt(v, min, max) {
  var n = parseInt(v, 10);
  if (isNaN(n)) { n = min; }
  return Math.max(min, Math.min(max, n));
}
function getCountPref(key, base, max) {
  var raw = lsGet(key);
  if (raw === null || raw === '') { return base; }
  var n = parseInt(raw, 10);
  return isNaN(n) ? base : Math.max(1, Math.min(max, n));
}
function getEdgePref(key, fallback) {
  var raw = lsGet(key);
  if (raw === '1') { return true; }
  if (raw === '0') { return false; }
  return !!fallback;
}
function edgeBandPx(w, ratio) {
  return Math.max(24, Math.min(w / 2, w * ratio));
}
function pickEdgeSide() { return Math.random() < 0.5 ? 'left' : 'right'; }
function pickXInBand(w, ratio, side) {
  var b = edgeBandPx(w, ratio);
  return side === 'right' ? (w - Math.random() * b) : (Math.random() * b);
}
function setBodyClass(cls, on) { if (document.body) { document.body.classList.toggle(cls, !!on); } }
function applyAnimPrefs() {
  setBodyClass('dfest-stop-emoji', lsGet(KEY_EMOJI) === '1');
  setBodyClass('dfest-stop-logo', lsGet(KEY_LOGO) === '1');
}

/* Tema scuro: scelta esplicita del sito (attributo/classe) → sfondo scuro della pagina → preferenza del sistema operativo */
function isDarkPage() {
  var de = document.documentElement, bd = document.body, i, v;
  var attrs = ['data-theme', 'data-bs-theme', 'data-color-scheme', 'data-color-mode', 'data-mode'];
  for (i = 0; i < attrs.length; i++) {
    v = String(de.getAttribute(attrs[i]) || (bd && bd.getAttribute(attrs[i])) || '').toLowerCase();
    if (/dark|night/.test(v)) { return true; }
    if (/light|day/.test(v)) { return false; }
  }
  var cls = ((de.className || '') + ' ' + ((bd && bd.className) || '')).toLowerCase();
  if (/(^|\s)(dark|dark-mode|dark-theme|theme-dark|night|night-mode|is-dark)(\s|$)/.test(cls)) { return true; }
  if (/(^|\s)(light|light-mode|light-theme|theme-light)(\s|$)/.test(cls)) { return false; }
  var els = [bd, de];
  for (i = 0; i < els.length; i++) {
    if (!els[i]) { continue; }
    var m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+%?))?/.exec(getComputedStyle(els[i]).backgroundColor || '');
    if (m && (m[4] === undefined || parseFloat(m[4]) > 0.5)) {
      if ((0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) < 128) { return true; }
      break;
    }
  }
  return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}

var fx = {}, panel = null, panelBtn = null;
function closePanel() {
  if (panel && panel.parentNode) { panel.parentNode.removeChild(panel); }
  panel = null;
  if (panelBtn) { panelBtn.setAttribute('aria-expanded', 'false'); panelBtn = null; }
  document.removeEventListener('click', onDocClick, true);
  document.removeEventListener('keydown', onKey, true);
}
function onDocClick(e) {
  if (!panel || panel.contains(e.target) || (panelBtn && panelBtn.contains(e.target))) { return; }
  closePanel();
}
function onKey(e) {
  if (e.key === 'Escape' || e.keyCode === 27) { var b = panelBtn; closePanel(); if (b && b.focus) { b.focus(); } }
}
function row(text, checked, onChange) {
  var l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span');
  i.type = 'checkbox'; i.checked = !!checked;
  i.addEventListener('change', function(){ onChange(i.checked); });
  s.textContent = text;
  l.appendChild(i); l.appendChild(s);
  return l;
}
/* Quante opzioni avrebbe il pannello? Neve e lucciole includono intensità e solo ai bordi.
   Le animazioni (emoji/logo) contano solo se c'è una decorazione attiva. */
function optionCount() {
  var n = 0;
  if (c.snow) { n += 2; }
  if (c.ff) { n += 2; }
  if (c.theme && c.animEmoji && (c.heading || c.headingH2 || c.menu || c.footer)) { n++; }
  if (c.theme && c.animLogo && c.logo) { n++; }
  return n;
}
function panelEffectSection(ctrl, labels) {
  var sec = document.createElement('div');
  sec.className = 'dfest-fxp-section';

  var base = ctrl.getBaseCount();
  var max = ctrl.getMaxCount();
  var cur = ctrl.getCount();
  var step = Math.max(1, Math.round(base * 0.1));

  var wrap = document.createElement('div');
  wrap.className = 'dfest-fxp-ctrl';

  var head = document.createElement('div');
  head.className = 'dfest-fxp-ctrl-head';
  var lbl = document.createElement('span');
  lbl.textContent = labels.amount;
  var valBtn = document.createElement('button');
  valBtn.type = 'button';
  valBtn.className = 'dfest-fxp-val';
  valBtn.title = t('resetAmountTitle');
  head.appendChild(lbl); head.appendChild(valBtn);

  var srow = document.createElement('div');
  srow.className = 'dfest-fxp-slider-row';
  var bMinus = document.createElement('button');
  bMinus.type = 'button'; bMinus.className = 'dfest-fxp-step'; bMinus.textContent = '−';
  bMinus.setAttribute('aria-label', labels.lessAria);
  var rWrap = document.createElement('div');
  rWrap.className = 'dfest-fxp-range-wrap';
  var tick = document.createElement('span');
  tick.className = 'dfest-fxp-tick';
  tick.setAttribute('aria-hidden', 'true');
  var tickPct = max > 1 ? ((base - 1) / (max - 1)) * 100 : 0;
  tick.style.left = Math.max(0, Math.min(100, tickPct)) + '%';
  var range = document.createElement('input');
  range.type = 'range'; range.className = 'dfest-fxp-range';
  range.min = '1'; range.max = String(max); range.step = '1';
  range.value = String(cur);
  range.setAttribute('aria-label', labels.amount);
  rWrap.appendChild(tick); rWrap.appendChild(range);
  var bPlus = document.createElement('button');
  bPlus.type = 'button'; bPlus.className = 'dfest-fxp-step'; bPlus.textContent = '+';
  bPlus.setAttribute('aria-label', labels.moreAria);
  srow.appendChild(bMinus); srow.appendChild(rWrap); srow.appendChild(bPlus);

  var edgesRow = row(t('edgesOnly'), ctrl.isEdges(), function(on){ ctrl.setEdges(on); });
  edgesRow.className = 'dfest-fxp-sub';
  var edgesCb = edgesRow.querySelector('input');

  function updateVal(v) {
    var pct = Math.round((v / base) * 100);
    var isCustom = (v !== base);
    valBtn.textContent = pct + '% (' + v + '/' + max + ')' + (isCustom ? ' ↺' : '');
    valBtn.classList.toggle('is-custom', isCustom);
  }
  function setEnabledState(on) {
    wrap.classList.toggle('is-disabled', !on);
    range.disabled = !on;
    bMinus.disabled = !on;
    bPlus.disabled = !on;
    valBtn.disabled = !on;
    if (edgesCb) { edgesCb.disabled = !on; }
  }
  function applyVal(v) {
    v = clampInt(v, 1, max);
    range.value = String(v);
    ctrl.setCount(v);
    updateVal(v);
  }

  range.addEventListener('input', function(){ applyVal(range.value); });
  bMinus.addEventListener('click', function(){ applyVal(parseInt(range.value, 10) - step); });
  bPlus.addEventListener('click', function(){ applyVal(parseInt(range.value, 10) + step); });
  valBtn.addEventListener('click', function(){ applyVal(base); });

  updateVal(cur);
  setEnabledState(ctrl.isOn());

  var stopRow = row(labels.stop, !ctrl.isOn(), function(stop){
    ctrl.set(!stop);
    setEnabledState(!stop);
  });

  wrap.appendChild(head);
  wrap.appendChild(srow);
  wrap.appendChild(edgesRow);
  sec.appendChild(stopRow);
  sec.appendChild(wrap);
  return sec;
}
/* Il pop up serve solo se è abilitato nelle impostazioni e c'è più di una scelta */
function usePanel() { return c.fxPanel !== false && optionCount() >= 2; }
function activate(btn, key) {
  if (usePanel()) { openPanel(btn); return; }
  if (key && fx[key]) { fx[key].set(!fx[key].isOn()); }
}
function openPanel(btn) {
  if (panel && panelBtn === btn) { closePanel(); return; }
  closePanel();
  panel = document.createElement('div');
  panel.id = 'dfestFxPanel';
  panel.className = isDarkPage() ? 'dfest-dark' : '';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('lang', LANG);
  panel.setAttribute('aria-label', t('panelTitle'));
  var head = document.createElement('div'), ht = document.createElement('span'), x = document.createElement('button');
  head.className = 'dfest-fxp-title';
  ht.textContent = t('panelTitle');
  x.type = 'button'; x.className = 'dfest-fxp-close';
  x.setAttribute('aria-label', t('close')); x.textContent = '×';
  x.addEventListener('click', closePanel);
  head.appendChild(ht); head.appendChild(x); panel.appendChild(head);

  if (fx.snow) {
    panel.appendChild(panelEffectSection(fx.snow, {
      stop: t('stopSnow'),
      amount: t('snowAmount'),
      lessAria: t('lessSnowAria'),
      moreAria: t('moreSnowAria')
    }));
  }
  if (fx.ff) {
    panel.appendChild(panelEffectSection(fx.ff, {
      stop: t('stopFf'),
      amount: t('ffAmount'),
      lessAria: t('lessFfAria'),
      moreAria: t('moreFfAria')
    }));
  }
  if (c.theme && c.animEmoji && (c.heading || c.headingH2 || c.menu || c.footer)) {
    panel.appendChild(row(t('stopEmoji'), lsGet(KEY_EMOJI) === '1', function(stop){ lsSet(KEY_EMOJI, stop ? '1' : '0'); applyAnimPrefs(); }));
  }
  if (c.theme && c.animLogo && c.logo) {
    panel.appendChild(row(t('stopLogo'), lsGet(KEY_LOGO) === '1', function(stop){ lsSet(KEY_LOGO, stop ? '1' : '0'); applyAnimPrefs(); }));
  }
  var resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'dfest-fxp-reset';
  resetBtn.textContent = t('resetAll');
  resetBtn.addEventListener('click', function(){
    var b = panelBtn;
    lsDel(KEY_EMOJI); lsDel(KEY_LOGO); applyAnimPrefs();
    if (fx.snow && fx.snow.reset) { fx.snow.reset(); }
    if (fx.ff && fx.ff.reset) { fx.ff.reset(); }
    closePanel();
    if (b) { openPanel(b); }
  });
  panel.appendChild(resetBtn);
  document.body.appendChild(panel);

  var r = btn.getBoundingClientRect(), pw = panel.offsetWidth;
  panel.style.bottom = Math.max(8, window.innerHeight - r.top + 6) + 'px';
  if (c.togglePos === 'right') {
    var right = Math.max(8, window.innerWidth - r.right);
    if (right + pw > window.innerWidth - 8) { right = Math.max(8, window.innerWidth - pw - 8); }
    panel.style.right = right + 'px';
  } else {
    var left = Math.max(8, r.left);
    if (left + pw > window.innerWidth - 8) { left = Math.max(8, window.innerWidth - pw - 8); }
    panel.style.left = left + 'px';
  }
  panelBtn = btn;
  btn.setAttribute('aria-expanded', 'true');
  document.addEventListener('click', onDocClick, true);
  document.addEventListener('keydown', onKey, true);
}
function prep(btn, noClick, key) {
  if (usePanel()) {
    btn.title = t('toggleTitle');
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');
  } else {
    btn.title = t(key === 'snow' ? 'snowAria' : 'ffAria');
  }
  if (!noClick) { btn.addEventListener('click', function(){ activate(btn, key); }); }
}
  c.__panel = {
    fx: fx, t: t, prep: prep, openPanel: openPanel, activate: activate, applyAnimPrefs: applyAnimPrefs,
    lsGet: lsGet, lsSet: lsSet, lsDel: lsDel,
    clampInt: clampInt, getCountPref: getCountPref, getEdgePref: getEdgePref,
    edgeBandPx: edgeBandPx, pickEdgeSide: pickEdgeSide, pickXInBand: pickXInBand
  };
  applyAnimPrefs();
  return c.__panel;
}
