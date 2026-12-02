/* Pannello visitatore (effetti e animazioni). Testi tradotti lato server (locale Flarum). */
export function createPanel(c) {
  if (c.__panel) { return c.__panel; }
  var d = c.i18n || {};
  function t(key) { return d[key] || key; }
  var LANG = (document.documentElement.getAttribute('lang') || '').split(/[-_]/)[0];
var KEY_EMOJI = 'dfest_stop_emoji', KEY_LOGO = 'dfest_stop_logo';
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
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
/* Quante opzioni avrebbe il pannello? Le animazioni (emoji/logo) contano solo se c'è una decorazione attiva. */
function optionCount() {
  var n = 0;
  if (c.snow) { n++; }
  if (c.ff) { n++; }
  if (c.theme && c.animEmoji && (c.heading || c.headingH2 || c.menu || c.footer)) { n++; }
  if (c.theme && c.animLogo && c.logo) { n++; }
  return n;
}
/* Il pop up serve solo se è abilitato nelle impostazioni e c'è più di una scelta:
   con un solo effetto e nessuna decorazione il pulsante commuta direttamente ON/OFF. */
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

  if (fx.snow) { panel.appendChild(row(t('stopSnow'), !fx.snow.isOn(), function(stop){ fx.snow.set(!stop); })); }
  if (fx.ff) { panel.appendChild(row(t('stopFf'), !fx.ff.isOn(), function(stop){ fx.ff.set(!stop); })); }
  if (c.theme && c.animEmoji && (c.heading || c.headingH2 || c.menu || c.footer)) {
    panel.appendChild(row(t('stopEmoji'), lsGet(KEY_EMOJI) === '1', function(stop){ lsSet(KEY_EMOJI, stop ? '1' : '0'); applyAnimPrefs(); }));
  }
  if (c.theme && c.animLogo && c.logo) {
    panel.appendChild(row(t('stopLogo'), lsGet(KEY_LOGO) === '1', function(stop){ lsSet(KEY_LOGO, stop ? '1' : '0'); applyAnimPrefs(); }));
  }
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
  c.__panel = { fx: fx, t: t, prep: prep, openPanel: openPanel, activate: activate, applyAnimPrefs: applyAnimPrefs };
  applyAnimPrefs();
  return c.__panel;
}
