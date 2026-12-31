;(function(){
	'use strict';
	var src = window.DFEST;
	if (!src || !src.enabled) { return; }
	var th = !!src.theme;
	var c = Object.assign({}, src, {
		heading: th && src.heading, logo: th && src.logo, menu: th && src.menu,
		toggle: src.fxToggle,
		snow: src.snow ? Object.assign({ on: true, count: src.snow.initial, size: 5, speed: 3 }, src.snow) : null,
		ff: src.ff ? Object.assign({ on: true, size: 4 }, src.ff) : null,
		i18n: { it: src.i18n || {} }, siteLang: 'it'
	});

	var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	function all(sel) {
		if (!sel) { return []; }
		try { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
		catch (e) { return []; }
	}
	function one(sel) {
		if (!sel) { return null; }
		try { return document.querySelector(sel); }
		catch (e) { return null; }
	}
	function debounce(fn, wait) {
		var t;
		return function(){
			var ctx = this, args = arguments;
			clearTimeout(t);
			t = setTimeout(function(){ fn.apply(ctx, args); }, wait);
		};
	}
	function lsGet(k) { try { return localStorage.getItem(k); } catch(e){ return null; } }
	function lsSet(k,v){ try { localStorage.setItem(k, v); } catch(e){} }
	function lsDel(k)  { try { localStorage.removeItem(k); } catch(e){} }
	function rnd(min, max) { return Math.random() * (max - min) + min; }

	/* ------------------------------------------------------------------
	 * Preferenze visitatore + menù effetti/animazioni
	 * ---------------------------------------------------------------- */
	/* Lingua dell'interfaccia: lingua della pagina (html lang, impostata dai
	 * plugin di traduzione), poi prefisso URL (/en/), poi lingua del sito. */
	function pageLang() {
		var dict = c.i18n || {};
		var l = ((document.documentElement && document.documentElement.getAttribute('lang')) || '').toLowerCase().split(/[-_]/)[0];
		if (l && dict[l]) { return l; }
		var m = (window.location.pathname || '').match(/^\/([a-z]{2})(?:[-_][a-z]{2})?(?:\/|$)/i);
		if (m && dict[m[1].toLowerCase()]) { return m[1].toLowerCase(); }
		if (l) { return dict[c.siteLang] ? c.siteLang : 'en'; }
		return dict[c.siteLang] ? c.siteLang : 'it';
	}
	var LANG = pageLang();
	function t(key) {
		var d = c.i18n || {};
		return (d[LANG] && d[LANG][key]) || (d.it && d.it[key]) || key;
	}

	var KEY_EMOJI        = 'dfest_stop_emoji';
	var KEY_LOGO         = 'dfest_stop_logo';
	var KEY_SNOW_COUNT   = 'dfest_snow_count';
	var KEY_FF_COUNT     = 'dfest_ff_count';
	var KEY_SNOW_EDGES   = 'dfest_snow_edges';
	var KEY_FF_EDGES     = 'dfest_ff_edges';
	var KEY_AVOID_VIDEOS = 'dfest_avoid_videos';
	var KEY_MOUSE_FX     = 'dfest_mouse_fx';
	var fx = {};          // controlli registrati da neve / lucciole
	var panel = null, panelBtn = null;
	var adminAvoidVideos = (c.avoidVideos !== false);
	var canToggleAvoidVideos = (c.avoidVideosUser !== false);
	var adminMouseFx = (c.mouseFx !== false);
	var mouseClickFx = adminMouseFx && (c.mouseClickFx !== false);
	var snowMouseMode = (c.snow && c.snow.mouseMode) ? String(c.snow.mouseMode) : 'repel';
	var ffMouseMode = (c.ff && c.ff.mouseMode) ? String(c.ff.mouseMode) : 'flee';
	var avoidVideos = canToggleAvoidVideos ? getBoolPref(KEY_AVOID_VIDEOS, adminAvoidVideos) : adminAvoidVideos;
	var mouseFx = adminMouseFx ? getBoolPref(KEY_MOUSE_FX, true) : false;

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

	function clampInt(val, min, max) {
		var n = parseInt(val, 10);
		if (isNaN(n)) { return min; }
		return Math.max(min, Math.min(max, n));
	}
	function getCountPref(key, baseCount, maxLimit) {
		var raw = lsGet(key);
		if (raw === null) { return clampInt(baseCount, 1, maxLimit); }
		var n = parseInt(raw, 10);
		if (isNaN(n)) { return clampInt(baseCount, 1, maxLimit); }
		return Math.max(1, Math.min(maxLimit, n));
	}
	function getBoolPref(key, fallback) {
		var raw = lsGet(key);
		if (raw === '1') { return true; }
		if (raw === '0') { return false; }
		return !!fallback;
	}
	function getEdgePref(key, fallback) {
		return getBoolPref(key, fallback);
	}
	function setAvoidVideos(on) {
		if (!canToggleAvoidVideos) { return; }
		var next = !!on;
		if (next) { videoTracker.refresh(true); }
		avoidVideos = next;
		lsSet(KEY_AVOID_VIDEOS, avoidVideos ? '1' : '0');
		if (fx.snow && fx.snow.onAvoidVideosChange) { fx.snow.onAvoidVideosChange(avoidVideos); }
		if (fx.ff && fx.ff.onAvoidVideosChange) { fx.ff.onAvoidVideosChange(avoidVideos); }
	}
	function setMouseFx(on) {
		if (!adminMouseFx) { return; }
		mouseFx = !!on;
		lsSet(KEY_MOUSE_FX, mouseFx ? '1' : '0');
		if (fx.snow && fx.snow.onMouseFxChange) { fx.snow.onMouseFxChange(mouseFx); }
		if (fx.ff && fx.ff.onMouseFxChange) { fx.ff.onMouseFxChange(mouseFx); }
	}
	function mouseFxLabel() {
		var hasS = !!(fx.snow && snowMouseMode !== 'none');
		var hasF = !!(fx.ff && ffMouseMode !== 'none');
		if (hasS && hasF) { return t('mouseFxBoth'); }
		if (hasS) {
			var sm = { repel: 'mouseFxSnowRepel', shatter: 'mouseFxSnowShatter', attract: 'mouseFxSnowAttract', burst: 'mouseFxSnowBurst', sparkle: 'mouseFxSnowSparkle' };
			return t(sm[snowMouseMode] || 'mouseFxSnow');
		}
		if (hasF) {
			var fm = { flee: 'mouseFxFfFlee', attract: 'mouseFxFfAttract', orbit: 'mouseFxFfOrbit', curious_click: 'mouseFxFfCurious', trail: 'mouseFxFfTrail' };
			return t(fm[ffMouseMode] || 'mouseFxFf');
		}
		return t('mouseFx');
	}

	/* ------------------------------------------------------------------
	 * Rilevamento video visibili (HTML5 <video> e embed iframe/blocchi WP)
	 * Nota: niente domini di terze parti in chiaro nello script inline, così
	 * i sistemi automatici di blocco cookie non scambiano il plugin per un embed.
	 * ---------------------------------------------------------------- */
	var VIDEO_QUERY = [
		'video',
		'iframe',
		'object[type^="video"]',
		'embed[type^="video"]',
		'lite-' + 'you' + 'tube',
		'.wp-block-video > video',
		'.wp-block-embed__wrapper > div',
		'.wp-embed-aspect-16-9',
		'.wp-embed-aspect-4-3',
		'.wp-embed-aspect-9-16',
		'.fluid-width-video-wrapper',
		'.elementor-video',
		'.et_pb_video_box',
		'.video-js',
		'.plyr',
		'.fv-player',
		'.mejs-container'
	].join(',');

	var VIDEO_HOST_RE = new RegExp([
		'you' + 'tu' + 'be',
		'you' + 'tu\\.be',
		'vi' + 'meo',
		'daily' + 'motion',
		'tw' + 'itch',
		'tik' + 'tok',
		'video' + 'press',
		'face' + 'book.*video',
		'wis' + 'tia',
		'vid' + 'yard',
		'lo' + 'om\\.com\\/em' + 'bed',
		'rum' + 'ble\\.com\\/em' + 'bed',
		'stream' + 'able',
		'media' + 'delivery',
		'cloudflare' + 'stream',
		'ody' + 'see',
		'bit' + 'chute',
		'peer' + 'tube',
		'bright' + 'cove',
		'dri' + 've\\.goo' + 'gle\\.com\\/(?:(?:u\\/\\d+|a\\/[^\\/]+)\\/)?(?:file\\/|uc\\b|open\\b)',
		'dri' + 've\\.user' + 'content\\.goo' + 'gle\\.com',
		'do' + 'cs\\.goo' + 'gle\\.com\\/(?:(?:u\\/\\d+|a\\/[^\\/]+)\\/)?file\\/'
	].join('|'), 'i');

	var VIDEO_CLASS_RE = new RegExp([
		'video',
		'player',
		'embed-you' + 'tube',
		'embed-vi' + 'meo',
		'embed-daily' + 'motion',
		'embed-tik' + 'tok',
		'embed-video' + 'press',
		'rll-yt',
		'lyte',
		'yt-lite'
	].join('|'), 'i');

	function isVideoIframe(el) {
		var attrs = ['src', 'data-src', 'data-lazy-src', 'data-litespeed-src', 'data-cookieblock-src', 'data-orig-src'];
		for (var i = 0; i < attrs.length; i++) {
			var v = el.getAttribute && el.getAttribute(attrs[i]);
			if (v && VIDEO_HOST_RE.test(v)) { return true; }
		}
		var cls = (typeof el.className === 'string') ? el.className : '';
		if (cls && VIDEO_CLASS_RE.test(cls)) { return true; }
		var title = el.getAttribute && el.getAttribute('title');
		if (title && /\b(?:video|player|trailer)\b/i.test(title)) { return true; }
		var allow = el.getAttribute && el.getAttribute('allow');
		if (allow && /picture-in-picture|encrypted-media/i.test(allow)) { return true; }
		var p = el.parentElement;
		for (var d = 0; p && d < 3; d++) {
			var pc = (typeof p.className === 'string') ? p.className : '';
			if (pc && (pc.indexOf('wp-block-embed') !== -1 || pc.indexOf('wp-embed-aspect') !== -1 || pc.indexOf('video-wrapper') !== -1 || pc.indexOf('video-container') !== -1 || pc.indexOf('fluid-width-video-wrapper') !== -1 || pc.indexOf('elementor-video') !== -1 || pc.indexOf('et_pb_video') !== -1)) {
				return true;
			}
			p = p.parentElement;
		}
		return false;
	}

	var videoTracker = (function(){
		var elements = [];
		var rects = [];
		var lastScan = 0;
		var lastRectUpdate = 0;
		var listeners = [];
		var rafQueued = false;
		var moTimer = null;
		var started = false;
		var notifying = false;

		function isFullscreenActive() {
			return !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
		}
		function isOwnNode(node) {
			if (!node || node.nodeType !== 1) { return false; }
			if (node.id === 'magicContainer' || node.id === 'snow' || node.id === 'dfestFxPanel' || node.id === 'magicToggle' || node.id === 'toggleSnow') {
				return true;
			}
			if (node.classList && (node.classList.contains('firefly') || node.classList.contains('dfest-canvas'))) {
				return true;
			}
			if (node.closest && node.closest('#magicContainer, #dfestFxPanel')) {
				return true;
			}
			return false;
		}
		function isVisibleStyle(el) {
			if (!el || el.nodeType !== 1) { return false; }
			try {
				var cs = window.getComputedStyle(el);
				if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) {
					return false;
				}
				return true;
			} catch (e) {
				return true;
			}
		}
		function readRadius(el) {
			try {
				var cs = window.getComputedStyle(el);
				var maxR = Math.max(parseFloat(cs.borderTopLeftRadius) || 0, parseFloat(cs.borderTopRightRadius) || 0);
				var er = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
				var p = el.parentElement;
				for (var d = 0; p && d < 3; d++) {
					var pcs = window.getComputedStyle(p);
					var ov = (pcs.overflow || '') + ' ' + (pcs.overflowX || '') + ' ' + (pcs.overflowY || '');
					if (ov.indexOf('hidden') !== -1 || ov.indexOf('clip') !== -1) {
						var pr = p.getBoundingClientRect ? p.getBoundingClientRect() : null;
						if (!er || !pr || (Math.abs(pr.left - er.left) <= 8 && Math.abs(pr.right - er.right) <= 8 && Math.abs(pr.top - er.top) <= 8)) {
							var ptl = parseFloat(pcs.borderTopLeftRadius) || 0;
							var ptr = parseFloat(pcs.borderTopRightRadius) || 0;
							if (ptl > maxR) { maxR = ptl; }
							if (ptr > maxR) { maxR = ptr; }
						}
					}
					p = p.parentElement;
				}
				return Math.max(0, Math.min(24, maxR));
			} catch (e) {
				return 0;
			}
		}
		function scanDom() {
			var found = all(VIDEO_QUERY);
			var unique = [];
			var seen = [];
			for (var i = 0; i < found.length; i++) {
				var el = found[i];
				if (seen.indexOf(el) !== -1) { continue; }
				if (el.tagName === 'IFRAME' && !isVideoIframe(el)) { continue; }
				// Evita il wrapper esterno se contiene già un <video> o <iframe>
				if (el.tagName !== 'VIDEO' && el.tagName !== 'IFRAME' && el.querySelector && el.querySelector('video, iframe')) {
					continue;
				}
				seen.push(el);
				unique.push(el);
			}
			elements = unique;
			lastScan = Date.now();
		}
		function updateRects(forceScan) {
			var now = Date.now();
			if (forceScan || now - lastScan > 1500) {
				scanDom();
			}
			var fsEl = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement;
			var vw = window.innerWidth;
			var vh = window.innerHeight;
			var margin = 90;
			var list = [];

			for (var i = 0; i < elements.length; i++) {
				var el = elements[i];
				if (el.isConnected === false) { continue; }
				if (fsEl && (el === fsEl || fsEl.contains(el))) { continue; }
				var r = el.getBoundingClientRect();
				if (r.width < 80 || r.height < 60) { continue; }
				if (r.bottom < -margin || r.top > vh + margin || r.right < -margin || r.left > vw + margin) { continue; }
				if (!isVisibleStyle(el)) { continue; }
				list.push({
					el: el,
					left: r.left,
					top: r.top,
					right: r.right,
					bottom: r.bottom,
					width: r.width,
					height: r.height,
					area: r.width * r.height,
					radius: readRadius(el)
				});
			}

			// Ordina per area crescente così in caso di elementi annidati vince il player interno più preciso
			list.sort(function(a, b) { return a.area - b.area; });

			var deduped = [];
			for (var a = 0; a < list.length; a++) {
				var ra = list[a];
				var covered = false;
				for (var b = 0; b < deduped.length; b++) {
					var rb = deduped[b];
					var ox = Math.max(0, Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left));
					var oy = Math.max(0, Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top));
					var overlap = ox * oy;
					var minArea = Math.min(ra.area, rb.area);
					if (minArea > 0 && overlap / minArea > 0.85) {
						covered = true;
						break;
					}
				}
				if (!covered) { deduped.push(ra); }
			}

			rects = deduped;
			lastRectUpdate = now;
			if (!notifying) {
				notifying = true;
				for (var k = 0; k < listeners.length; k++) {
					try { listeners[k](rects); } catch (e) {}
				}
				notifying = false;
			}
		}
		function scheduleUpdate() {
			if (rafQueued) { return; }
			rafQueued = true;
			requestAnimationFrame(function(){
				rafQueued = false;
				updateRects(false);
			});
		}
		function scheduleDomRescan() {
			if (moTimer) { return; }
			moTimer = setTimeout(function(){
				moTimer = null;
				updateRects(true);
			}, 300);
		}
		function ensureStarted() {
			if (started) { return; }
			started = true;
			window.addEventListener('scroll', scheduleUpdate, { passive: true });
			window.addEventListener('resize', debounce(function(){ updateRects(true); }, 120), { passive: true });
			document.addEventListener('fullscreenchange', function(){ updateRects(true); });
			document.addEventListener('webkitfullscreenchange', function(){ updateRects(true); });
			document.addEventListener('play', function(){ updateRects(true); }, true);
			window.addEventListener('load', function(){ updateRects(true); });
			if (window.MutationObserver && document.body) {
				var mo = new MutationObserver(function(mutations){
					for (var i = 0; i < mutations.length; i++) {
						var mut = mutations[i];
						if (isOwnNode(mut.target)) { continue; }
						var relevant = false;
						var added = mut.addedNodes || [];
						for (var a = 0; a < added.length; a++) {
							var n = added[a];
							if (n.nodeType === 1 && !isOwnNode(n)) { relevant = true; break; }
						}
						if (!relevant) {
							var removed = mut.removedNodes || [];
							for (var d = 0; d < removed.length; d++) {
								var rn = removed[d];
								if (rn.nodeType === 1 && !isOwnNode(rn)) { relevant = true; break; }
							}
						}
						if (relevant) {
							scheduleDomRescan();
							break;
						}
					}
				});
				mo.observe(document.body, { childList: true, subtree: true });
			}
			updateRects(true);
		}
		return {
			start: ensureStarted,
			refresh: function(forceScan) {
				ensureStarted();
				updateRects(!!forceScan);
			},
			getRects: function() {
				ensureStarted();
				if (Date.now() - lastRectUpdate > 260) {
					updateRects(false);
				}
				return rects;
			},
			isFullscreen: isFullscreenActive,
			onChange: function(fn) {
				if (typeof fn === 'function') { listeners.push(fn); }
			},
			rectForElement: function(el) {
				for (var i = 0; i < rects.length; i++) {
					if (rects[i].el === el) { return rects[i]; }
				}
				return null;
			}
		};
	})();

	/* ------------------------------------------------------------------
	 * Rilevamento bottoni visibili e widget live chat (superfici delicate)
	 * ---------------------------------------------------------------- */
	var surfaceTracker = (function(){
		var BUTTON_QUERY = 'button, input[type="submit"], input[type="button"], [role="button"], a.wp-block-button__link, a.button, a.btn, .elementor-button, .woocommerce a.button';
		var CHAT_QUERY = '[id*="tawk"], [class*="tawk"], [class*="crisp-client"], [class*="intercom-launcher"], [class*="intercom-lightweight"], [id*="intercom-container"], [id*="tidio-chat"], [class*="tidio"], [id*="livechat"], [class*="livechat"], [class*="zopim"], [class*="drift-widget"], [class*="joinchat"], [id*="whatsapp"], [class*="whatsapp"], [class*="smartsupp"], [id*="hubspot-messages"], [id*="chat-widget"], [class*="chat-widget"], [class*="chat-button"], [class*="chat-launcher"]';
		var elements = [];
		var rects = [];
		var lastScan = 0;
		var lastRectUpdate = 0;
		var listeners = [];
		var rafQueued = false;
		var moTimer = null;
		var started = false;

		function isExcludedNode(el) {
			if (!el || el.nodeType !== 1) { return true; }
			if (el.disabled) { return true; }
			if (el.id === 'magicContainer' || el.id === 'snow' || el.id === 'dfestFxPanel' || el.id === 'magicToggle' || el.id === 'toggleSnow' || el.id === 'wpadminbar') {
				return true;
			}
			if (el.classList && (el.classList.contains('firefly') || el.classList.contains('dfest-canvas'))) {
				return true;
			}
			if (el.closest && el.closest('#magicContainer, #dfestFxPanel, #wpadminbar, .dfest-fxp')) {
				return true;
			}
			return false;
		}
		function readSurfaceRadius(el, h) {
			try {
				var cs = window.getComputedStyle(el);
				var maxR = Math.max(parseFloat(cs.borderTopLeftRadius) || 0, parseFloat(cs.borderTopRightRadius) || 0);
				return Math.max(0, Math.min(maxR, h * 0.5));
			} catch (e) {
				return 0;
			}
		}
		function isSurfaceVisible(el) {
			try {
				var cs = window.getComputedStyle(el);
				if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) {
					return false;
				}
				return { isFixed: (cs.position === 'fixed' || cs.position === 'sticky') };
			} catch (e) {
				return { isFixed: false };
			}
		}
		function scanDom() {
			var found = [];
			var seen = [];
			function collect(query, kind) {
				var list;
				try { list = all(query); } catch (e) { list = []; }
				for (var i = 0; i < list.length; i++) {
					var el = list[i];
					if (isExcludedNode(el)) { continue; }
					if (seen.indexOf(el) !== -1) { continue; }
					seen.push(el);
					found.push({ el: el, kind: kind });
				}
			}
			collect(CHAT_QUERY, 'chat');
			collect(BUTTON_QUERY, 'button');
			elements = found;
			lastScan = Date.now();
		}
		function updateRects(forceScan) {
			var now = Date.now();
			if (forceScan || now - lastScan > 2500) {
				scanDom();
			}
			var vw = document.documentElement.clientWidth || window.innerWidth;
			var vh = document.documentElement.clientHeight || window.innerHeight;
			var vRects = avoidVideos ? videoTracker.getRects() : [];
			var list = [];

			for (var i = 0; i < elements.length; i++) {
				var item = elements[i];
				var el = item.el;
				if (el.isConnected === false || isExcludedNode(el)) { continue; }
				var r = el.getBoundingClientRect();
				if (r.width < 36 || r.height < 24 || r.width > 460 || r.height > 180) { continue; }
				if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) { continue; }
				var vis = isSurfaceVisible(el);
				if (!vis) { continue; }

				// Se "non coprire i video" è attivo, salta eventuali controlli sopra un video
				if (vRects.length) {
					var onVideo = false;
					for (var v = 0; v < vRects.length; v++) {
						var vr = vRects[v];
						var ox = Math.max(0, Math.min(r.right, vr.right) - Math.max(r.left, vr.left));
						var oy = Math.max(0, Math.min(r.bottom, vr.bottom) - Math.max(r.top, vr.top));
						if (ox * oy > (r.width * r.height) * 0.45) {
							onVideo = true;
							break;
						}
					}
					if (onVideo) { continue; }
				}

				list.push({
					el: el,
					kind: item.kind,
					isFixed: vis.isFixed,
					left: r.left,
					top: r.top,
					right: r.right,
					bottom: r.bottom,
					width: r.width,
					height: r.height,
					area: r.width * r.height,
					radius: readSurfaceRadius(el, r.height)
				});
			}

			// Priorità: widget live chat / fixed prima, poi elementi più piccoli/interni
			list.sort(function(a, b) {
				var pa = (a.kind === 'chat' ? 2 : 0) + (a.isFixed ? 1 : 0);
				var pb = (b.kind === 'chat' ? 2 : 0) + (b.isFixed ? 1 : 0);
				if (pa !== pb) { return pb - pa; }
				return a.area - b.area;
			});

			var deduped = [];
			for (var a = 0; a < list.length && deduped.length < 14; a++) {
				var ra = list[a];
				var covered = false;
				for (var b = 0; b < deduped.length; b++) {
					var rb = deduped[b];
					var ovx = Math.max(0, Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left));
					var ovy = Math.max(0, Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top));
					var ov = ovx * ovy;
					var minA = Math.min(ra.area, rb.area);
					if (minA > 0 && ov / minA > 0.72) {
						covered = true;
						break;
					}
				}
				if (!covered) { deduped.push(ra); }
			}

			rects = deduped;
			lastRectUpdate = now;
			for (var l = 0; l < listeners.length; l++) {
				try { listeners[l](rects); } catch (e) {}
			}
		}
		function scheduleUpdate() {
			if (rafQueued) { return; }
			rafQueued = true;
			requestAnimationFrame(function() {
				rafQueued = false;
				updateRects(false);
			});
		}
		function scheduleDomRescan() {
			if (moTimer) { clearTimeout(moTimer); }
			moTimer = setTimeout(function() {
				moTimer = null;
				updateRects(true);
			}, 450);
		}
		function ensureStarted() {
			if (started) { return; }
			started = true;
			window.addEventListener('scroll', scheduleUpdate, { passive: true });
			window.addEventListener('resize', scheduleUpdate, { passive: true });
			if (typeof MutationObserver !== 'undefined' && document.body) {
				var mo = new MutationObserver(function(mutations) {
					for (var i = 0; i < mutations.length; i++) {
						var added = mutations[i].addedNodes;
						if (added && added.length) {
							for (var a = 0; a < added.length; a++) {
								if (added[a].nodeType === 1 && !isExcludedNode(added[a])) {
									scheduleDomRescan();
									return;
								}
							}
						}
					}
				});
				mo.observe(document.body, { childList: true, subtree: true });
			}
			updateRects(true);
		}
		return {
			getRects: function() {
				ensureStarted();
				if (Date.now() - lastRectUpdate > 260) {
					updateRects(false);
				}
				return rects;
			},
			onChange: function(fn) {
				if (typeof fn === 'function') { listeners.push(fn); }
			},
			rectForElement: function(el) {
				for (var i = 0; i < rects.length; i++) {
					if (rects[i].el === el) { return rects[i]; }
				}
				return null;
			}
		};
	})();
	function edgeBandPx(w, ratio) {
		return Math.max(24, Math.min(w * 0.45, w * ratio));
	}
	function pickEdgeSide() {
		return Math.random() < 0.5 ? 'left' : 'right';
	}
	function pickXInBand(w, ratio, side) {
		var band = edgeBandPx(w, ratio);
		if (side === 'left') { return Math.random() * band; }
		return w - Math.random() * band;
	}

	function setBodyClass(cls, on) {
		if (!document.body) { return; }
		if (on) { document.body.classList.add(cls); } else { document.body.classList.remove(cls); }
	}
	function applyAnimPrefs() {
		setBodyClass('dfest-stop-emoji', lsGet(KEY_EMOJI) === '1');
		setBodyClass('dfest-stop-logo', lsGet(KEY_LOGO) === '1');
	}

	function closePanel() {
		if (panel && panel.parentNode) { panel.parentNode.removeChild(panel); }
		panel = null;
		if (panelBtn) { panelBtn.setAttribute('aria-expanded', 'false'); panelBtn = null; }
		document.removeEventListener('click', onDocClick, true);
		document.removeEventListener('keydown', onPanelKey, true);
	}
	function onDocClick(e) {
		if (!panel) { return; }
		if (panel.contains(e.target)) { return; }
		if (panelBtn && panelBtn.contains(e.target)) { return; }
		closePanel();
	}
	function onPanelKey(e) {
		if (e.key === 'Escape' || e.keyCode === 27) {
			var b = panelBtn;
			closePanel();
			if (b && b.focus) { b.focus(); }
		}
	}

	// Il pannello è utile appena c'è neve o lucciole (con quantità e modalità bordi)
	// oppure almeno due scelte tra animazioni emoji/logo.
	function optionCount() {
		var n = 0;
		if (c.snow && c.snow.on) { n += 2; }
		if (c.ff && c.ff.on) { n += 2; }
		if (c.animEmoji && (c.heading || c.headingH2 || c.menu || c.footer)) { n++; }
		if (c.animLogo && c.logo) { n++; }
		return n;
	}
	function usePanel() { return c.fxPanel !== false && optionCount() >= 2; }

	function panelRow(text, checked, onChange, extraCls) {
		var l = document.createElement('label');
		if (extraCls) { l.className = extraCls; }
		var i = document.createElement('input');
		i.type = 'checkbox';
		i.checked = !!checked;
		i.addEventListener('change', function(){ onChange(i.checked); });
		var s = document.createElement('span');
		s.textContent = text;
		l.appendChild(i);
		l.appendChild(s);
		return { el: l, input: i };
	}

	function panelEffectSection(ctrl, labels) {
		var sec = document.createElement('div');
		sec.className = 'dfest-fxp-section';

		var baseCount = Math.max(1, ctrl.getBaseCount());
		var maxCount  = Math.max(baseCount, ctrl.getMaxCount());
		var stepSize  = Math.max(1, Math.round(baseCount * 0.1));

		var ctrlRow = document.createElement('div');
		ctrlRow.className = 'dfest-fxp-ctrl';

		var ctrlHead = document.createElement('div');
		ctrlHead.className = 'dfest-fxp-ctrl-head';
		var lbl = document.createElement('span');
		lbl.textContent = labels.amount;

		var valBtn = document.createElement('button');
		valBtn.type = 'button';
		valBtn.className = 'dfest-fxp-val';
		valBtn.title = t('resetAmountTitle');
		valBtn.setAttribute('aria-label', t('resetAmountTitle'));

		ctrlHead.appendChild(lbl);
		ctrlHead.appendChild(valBtn);

		var step = document.createElement('div');
		step.className = 'dfest-fxp-step';

		var minus = document.createElement('button');
		minus.type = 'button';
		minus.textContent = '−';
		minus.title = labels.lessAria;
		minus.setAttribute('aria-label', labels.lessAria);

		var rangeWrap = document.createElement('div');
		rangeWrap.className = 'dfest-fxp-range-wrap';

		var tick = document.createElement('span');
		tick.className = 'dfest-fxp-tick';
		tick.setAttribute('aria-hidden', 'true');
		var tickPct = maxCount > 1 ? ((baseCount - 1) / (maxCount - 1)) * 100 : 100;
		tick.style.left = Math.max(0, Math.min(100, tickPct)) + '%';

		var range = document.createElement('input');
		range.type = 'range';
		range.className = 'dfest-fxp-range';
		range.min = '1';
		range.max = String(maxCount);
		range.step = '1';
		range.setAttribute('aria-label', labels.amount);

		rangeWrap.appendChild(tick);
		rangeWrap.appendChild(range);

		var plus = document.createElement('button');
		plus.type = 'button';
		plus.textContent = '+';
		plus.title = labels.moreAria;
		plus.setAttribute('aria-label', labels.moreAria);

		step.appendChild(minus);
		step.appendChild(rangeWrap);
		step.appendChild(plus);
		ctrlRow.appendChild(ctrlHead);
		ctrlRow.appendChild(step);

		var edgeRow = panelRow(labels.edges, ctrl.isEdges(), function(on){
			ctrl.setEdges(on);
		}, 'dfest-fxp-sub');

		function sync() {
			var on = ctrl.isOn();
			var cur = ctrl.getCount();
			var pct = Math.round((cur / baseCount) * 100);
			valBtn.textContent = pct + '% (' + cur + '/' + maxCount + ')' + (cur !== baseCount ? ' ↺' : '');
			if (cur !== baseCount) {
				valBtn.classList.add('is-custom');
			} else {
				valBtn.classList.remove('is-custom');
			}
			range.value = String(cur);
			range.disabled = !on;
			valBtn.disabled = !on || cur === baseCount;
			minus.disabled = !on || cur <= 1;
			plus.disabled = !on || cur >= maxCount;
			edgeRow.input.disabled = !on;
			edgeRow.input.checked = ctrl.isEdges();
			if (on) {
				ctrlRow.classList.remove('is-disabled');
				edgeRow.el.classList.remove('is-disabled');
			} else {
				ctrlRow.classList.add('is-disabled');
				edgeRow.el.classList.add('is-disabled');
			}
		}

		valBtn.addEventListener('click', function(){
			ctrl.setCount(baseCount);
			sync();
		});
		range.addEventListener('input', function(){
			ctrl.setCount(parseInt(range.value, 10));
			sync();
		});
		minus.addEventListener('click', function(){
			ctrl.setCount(Math.max(1, ctrl.getCount() - stepSize));
			sync();
		});
		plus.addEventListener('click', function(){
			ctrl.setCount(Math.min(maxCount, ctrl.getCount() + stepSize));
			sync();
		});

		var stopRow = panelRow(labels.stop, !ctrl.isOn(), function(stop){
			ctrl.set(!stop);
			sync();
			if (panel && panel._syncAvoid) { panel._syncAvoid(); }
		});

		sec.appendChild(stopRow.el);
		sec.appendChild(ctrlRow);
		sec.appendChild(edgeRow.el);
		sync();
		return sec;
	}

	function openPanel(btn) {
		if (panel && panelBtn === btn) { closePanel(); return; }
		closePanel();

		panel = document.createElement('div');
		panel.id = 'dfestFxPanel';
		panel.setAttribute('role', 'dialog');
		panel.setAttribute('aria-label', t('panelTitle'));

		var head = document.createElement('div');
		head.className = 'dfest-fxp-title';
		var ht = document.createElement('span');
		ht.textContent = t('panelTitle');
		var x = document.createElement('button');
		x.type = 'button';
		x.className = 'dfest-fxp-close';
		x.setAttribute('aria-label', t('close'));
		x.textContent = '×';
		x.addEventListener('click', closePanel);
		head.appendChild(ht);
		head.appendChild(x);
		panel.appendChild(head);

		if (fx.snow) {
			panel.appendChild(panelEffectSection(fx.snow, {
				stop: t('stopSnow'),
				amount: t('snowAmount'),
				lessAria: t('lessSnowAria'),
				moreAria: t('moreSnowAria'),
				edges: t('edgesOnly')
			}));
		}
		if (fx.ff) {
			panel.appendChild(panelEffectSection(fx.ff, {
				stop: t('stopFf'),
				amount: t('ffAmount'),
				lessAria: t('lessFfAria'),
				moreAria: t('moreFfAria'),
				edges: t('edgesOnly')
			}));
		}

		var showAvoidOpt = (fx.snow || fx.ff) && canToggleAvoidVideos;
		var showMouseOpt = (fx.snow || fx.ff) && adminMouseFx && ((fx.snow && snowMouseMode !== 'none') || (fx.ff && ffMouseMode !== 'none'));
		if (showAvoidOpt || showMouseOpt) {
			var avLabel = (fx.snow && fx.ff) ? t('avoidVideosBoth') : (fx.snow ? t('avoidVideosSnow') : t('avoidVideosFf'));
			var mxLabel = mouseFxLabel();
			var avSec = document.createElement('div');
			avSec.className = 'dfest-fxp-section';
			var avRow = showAvoidOpt ? panelRow(avLabel, avoidVideos, function(on){ setAvoidVideos(on); }) : null;
			var mxRow = showMouseOpt ? panelRow(mxLabel, mouseFx, function(on){ setMouseFx(on); }) : null;
			var syncAvoidRow = function() {
				var anyOn = (fx.snow && fx.snow.isOn()) || (fx.ff && fx.ff.isOn());
				if (avRow) {
					avRow.input.disabled = !anyOn;
					avRow.input.checked = avoidVideos;
					avRow.el.classList.toggle('is-disabled', !anyOn);
				}
				if (mxRow) {
					mxRow.input.disabled = !anyOn;
					mxRow.input.checked = mouseFx;
					mxRow.el.classList.toggle('is-disabled', !anyOn);
				}
			};
			panel._syncAvoid = syncAvoidRow;
			if (avRow) { avSec.appendChild(avRow.el); }
			if (mxRow) { avSec.appendChild(mxRow.el); }
			syncAvoidRow();
			panel.appendChild(avSec);
		}

		var hasEmojiOpt = c.animEmoji && (c.heading || c.headingH2 || c.menu || c.footer);
		var hasLogoOpt  = c.animLogo && c.logo;
		if (hasEmojiOpt || hasLogoOpt) {
			var animSec = document.createElement('div');
			animSec.className = 'dfest-fxp-section';
			if (hasEmojiOpt) {
				animSec.appendChild(panelRow(t('stopEmoji'), lsGet(KEY_EMOJI) === '1', function(stop){
					lsSet(KEY_EMOJI, stop ? '1' : '0');
					applyAnimPrefs();
				}).el);
			}
			if (hasLogoOpt) {
				animSec.appendChild(panelRow(t('stopLogo'), lsGet(KEY_LOGO) === '1', function(stop){
					lsSet(KEY_LOGO, stop ? '1' : '0');
					applyAnimPrefs();
				}).el);
			}
			panel.appendChild(animSec);
		}

		var resetSec = document.createElement('div');
		resetSec.className = 'dfest-fxp-section';
		var resetBtn = document.createElement('button');
		resetBtn.type = 'button';
		resetBtn.className = 'dfest-fxp-reset';
		resetBtn.textContent = '↺ ' + t('resetAll');
		resetBtn.addEventListener('click', function(){
			lsDel(KEY_EMOJI);
			lsDel(KEY_LOGO);
			if (canToggleAvoidVideos) { lsDel(KEY_AVOID_VIDEOS); }
			if (adminMouseFx) { lsDel(KEY_MOUSE_FX); }
			var defAvoid = adminAvoidVideos;
			var defMouseFx = adminMouseFx;
			var avoidChanged = (defAvoid !== avoidVideos);
			var mouseChanged = (defMouseFx !== mouseFx);
			if (defAvoid && avoidChanged) { videoTracker.refresh(true); }
			avoidVideos = defAvoid;
			mouseFx = defMouseFx;
			applyAnimPrefs();
			if (avoidChanged) {
				if (fx.snow && fx.snow.onAvoidVideosChange) { fx.snow.onAvoidVideosChange(avoidVideos); }
				if (fx.ff && fx.ff.onAvoidVideosChange) { fx.ff.onAvoidVideosChange(avoidVideos); }
			}
			if (mouseChanged) {
				if (fx.snow && fx.snow.onMouseFxChange) { fx.snow.onMouseFxChange(mouseFx); }
				if (fx.ff && fx.ff.onMouseFxChange) { fx.ff.onMouseFxChange(mouseFx); }
			}
			if (fx.snow && fx.snow.reset) { fx.snow.reset(); }
			if (fx.ff && fx.ff.reset) { fx.ff.reset(); }
			var b = panelBtn;
			closePanel();
			if (b) { openPanel(b); }
		});
		resetSec.appendChild(resetBtn);
		panel.appendChild(resetSec);

		if (isDarkPage()) { panel.classList.add('dfest-dark'); }
		document.body.appendChild(panel);

		// Posizionamento sopra il pulsante cliccato
		var r = btn.getBoundingClientRect();
		var pw = panel.offsetWidth;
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
		document.addEventListener('keydown', onPanelKey, true);
	}

	function prepToggleButton(btn, key) {
		if (usePanel()) {
			btn.title = t('toggleTitle');
			btn.setAttribute('aria-haspopup', 'dialog');
			btn.setAttribute('aria-expanded', 'false');
			btn.addEventListener('click', function(){ openPanel(btn); });
			return;
		}
		// Nessun pop up: il pulsante attiva/disattiva direttamente l'effetto
		btn.title = t(key === 'snow' ? 'snowAria' : 'ffAria');
		btn.addEventListener('click', function(){
			if (fx[key]) { fx[key].set(!fx[key].isOn()); }
		});
	}

	function headings() {
		var h1s = all(c.headingSel);
		var match = (c.headingText || '').trim().toLowerCase();
		h1s.forEach(function(h){
			if (match && (h.textContent || '').toLowerCase().indexOf(match) === -1) { return; }
			h.classList.add('dfest-h1');
		});
		if (c.headingH2) {
			all('h2').forEach(function(h){ h.classList.add('dfest-h2'); });
		}
	}

	function logos() {
		all(c.logoSel).forEach(function(el){
			if (el.parentElement && el.parentElement.closest('.dfest-logo')) { return; }
			el.classList.add('dfest-logo');
			var b = document.createElement('span');
			b.className = 'dfest-badge dfest-badge--' + c.logoPos;
			b.setAttribute('aria-hidden', 'true');
			b.textContent = c.logoEmoji;
			el.appendChild(b);
			var img = el.querySelector('img');
			function size() {
				var h = (img ? img.getBoundingClientRect().height : 0) || el.getBoundingClientRect().height || 32;
				b.style.fontSize = Math.max(16, Math.min(44, h * 0.5)) + 'px';
			}
			size();
			if (img && !img.complete) { img.addEventListener('load', size); }
			window.addEventListener('resize', debounce(size, 200));
		});
	}

	function makeGarland(host, cls, before) {
		var wrap = document.createElement('div');
		wrap.className = 'dfest-garland ' + cls;
		wrap.setAttribute('aria-hidden', 'true');
		if (before) { host.insertBefore(wrap, host.firstChild); } else { host.appendChild(wrap); }
		return wrap;
	}
	function fillGarland(wrap) {
		var w = wrap.clientWidth || window.innerWidth;
		var n = Math.max(4, Math.floor(w / 54));
		if (wrap._n === n) { return; }
		wrap._n = n;
		wrap.textContent = '';
		for (var i = 0; i < n; i++) {
			var s = document.createElement('span');
			s.textContent = c.emojis[i % c.emojis.length];
			s.style.fontSize = (i % 2 ? '1rem' : '1.25rem');
			s.style.animationDelay = (-(i % 5) * 0.6) + 's';
			wrap.appendChild(s);
		}
	}

	function placeMenuOnly(host, wrap) {
		var left = Infinity, right = -Infinity;
		all(c.menuItemsSel).forEach(function(a){
			var el = (a.parentElement && a.parentElement.tagName === 'LI') ? a.parentElement : a;
			var r = el.getBoundingClientRect();
			if (r.width > 0 && r.height > 0) {
				if (r.left < left) { left = r.left; }
				if (r.right > right) { right = r.right; }
			}
		});
		if (left === Infinity) { wrap.style.display = 'none'; return; }
		var h = host.getBoundingClientRect(), pad = c.garlandPad || 0;
		wrap.style.display = '';
		wrap.style.left = Math.round(left - h.left - host.clientLeft - pad) + 'px';
		wrap.style.width = Math.round(right - left + pad * 2) + 'px';
	}

	function menu() {
		var host = one(c.menuSel);
		if (host) {
			if (window.getComputedStyle(host).position === 'static') { host.style.position = 'relative'; }
			var only = (c.garlandMode === 'menu');
			var wrap = makeGarland(host, 'dfest-garland--menu' + (only ? ' dfest-garland--only' : ''), false);
			var layout = function(){
				if (only) { placeMenuOnly(host, wrap); }
				fillGarland(wrap);
			};
			layout();
			var later = debounce(layout, 120);
			window.addEventListener('resize', later);
			window.addEventListener('load', layout);
			if (document.fonts && document.fonts.ready) { document.fonts.ready.then(layout); }
			if (window.ResizeObserver) { new ResizeObserver(later).observe(host); }
		}
		var cur = ['current-menu-item', 'current_page_item', 'current-menu-ancestor', 'current-menu-parent', 'current_page_ancestor'];
		all(c.menuItemsSel).forEach(function(a){
			a.classList.add('dfest-item');
			var p = a.parentElement;
			if (p && cur.some(function(k){ return p.classList.contains(k); })) {
				a.classList.add('dfest-current');
			}
			var m = document.createElement('span');
			m.className = 'dfest-mark';
			m.setAttribute('aria-hidden', 'true');
			m.textContent = c.mark;
			a.appendChild(m);
		});
	}

	function footer() {
		var f = one(c.footerSel);
		if (!f) { return; }
		var wrap = makeGarland(f, 'dfest-garland--footer', true);
		fillGarland(wrap);
		window.addEventListener('resize', debounce(function(){ fillGarland(wrap); }, 200));
	}

	/* ------------------------------------------------------------------
	 * Effetto Lucciole (Javascript esatto con container, toggle ed animazioni)
	 * ---------------------------------------------------------------- */
	function fireflies() {
		var container = document.getElementById("magicContainer");
		if (!container) {
			container = document.createElement('div');
			container.id = 'magicContainer';
			document.body.appendChild(container);
		}

		var toggle = document.getElementById("magicToggle");
		if (!toggle && c.toggle) {
			toggle = document.createElement('button');
			toggle.id = 'magicToggle';
			toggle.type = 'button';
			toggle.setAttribute('aria-label', t('ffAria'));
			document.body.appendChild(toggle);
		}

		var firefliesList = [];
		var fireflyColors = (c.ff && c.ff.colors && c.ff.colors.length) ? c.ff.colors : [
			'rgba(255, 182, 193, 1)',
			'rgba(255, 105, 180, 1)',
			'rgba(255, 20, 147, 1)',
			'rgba(255, 99, 71, 1)',
			'rgba(255, 69, 0, 1)',
			'rgba(255, 240, 245, 1)'
		];

		var maxFfLimit       = (c.ff && c.ff.max) ? c.ff.max : 100;
		var baseMaxFireflies = clampInt((c.ff && c.ff.count) ? c.ff.count : 20, 1, maxFfLimit);
		var currentFfCount   = getCountPref(KEY_FF_COUNT, baseMaxFireflies, maxFfLimit);
		var edgeRatio        = ((c.ff && c.ff.edgesWidth) ? c.ff.edgesWidth : 18) / 100;
		var edgesOnly        = getEdgePref(KEY_FF_EDGES, c.ff && c.ff.edges);

		var settings = {
			maxFireflies: currentFfCount,
			speed: (c.ff && c.ff.speed) ? (c.ff.speed / 3) : 1,
			mode: (c.ff && c.ff.mode) ? c.ff.mode : 'always' // always | first
		};

		function pickFireflyX(w) {
			if (!edgesOnly) { return Math.random() * w; }
			var band = edgeBandPx(w, edgeRatio);
			if (Math.random() < 0.5) {
				return Math.random() * band;
			}
			// Compensa lo spostamento laterale dell'animazione float (-30px verso sinistra)
			var startMin = Math.min(w - 4, w - band + 30);
			return rnd(startMin, w);
		}

		var frameFireflies = [];
		var surfaceFireflies = [];

		function inEdgeBandX(x, w) {
			if (!edgesOnly) { return true; }
			var band = edgeBandPx(w, edgeRatio);
			return x <= band || x >= (w - band);
		}

		function rectIntersectsVideo(x1, y1, x2, y2, rects) {
			for (var i = 0; i < rects.length; i++) {
				var r = rects[i];
				if (x2 >= r.left - 3 && x1 <= r.right + 3 && y2 >= r.top - 3 && y1 <= r.bottom + 3) {
					return true;
				}
			}
			return false;
		}

		function computePerchPosition(r, edge, tPos, outOffset) {
			var x, y, dx = 0, dy = 0, ox = 0, oy = 0, hx = 1.5, hy = 1.5;
			var padEdge = 10;
			var driftIn = rnd(24, 44);
			var driftOut = rnd(28, 52);
			var along = rnd(-16, 16);
			if (edge === 'top') {
				x = r.left + padEdge + (Math.max(10, r.width - padEdge * 2) * tPos);
				y = r.top - outOffset;
				dx = along;
				dy = -driftIn;
				ox = -along * 0.8 + rnd(-12, 12);
				oy = -driftOut;
				hy = -1.5;
			} else if (edge === 'bottom') {
				x = r.left + padEdge + (Math.max(10, r.width - padEdge * 2) * tPos);
				y = r.bottom + outOffset;
				dx = along;
				dy = driftIn;
				ox = -along * 0.8 + rnd(-12, 12);
				oy = driftOut;
				hy = 1.5;
			} else if (edge === 'left') {
				x = r.left - outOffset;
				y = r.top + padEdge + (Math.max(10, r.height - padEdge * 2) * tPos);
				dx = -driftIn;
				dy = along;
				ox = -driftOut;
				oy = -along * 0.8 + rnd(-12, 12);
				hx = -1.5;
			} else {
				x = r.right + outOffset;
				y = r.top + padEdge + (Math.max(10, r.height - padEdge * 2) * tPos);
				dx = driftIn;
				dy = along;
				ox = driftOut;
				oy = -along * 0.8 + rnd(-12, 12);
				hx = 1.5;
			}
			return { x: x, y: y, dx: dx, dy: dy, hx: hx, hy: hy, ox: ox, oy: oy };
		}

		function pickFrameAnchor(rects, w, h) {
			var candidates = [];
			for (var i = 0; i < rects.length; i++) {
				var r = rects[i];
				if (r.bottom < 0 || r.top > h || r.right < 0 || r.left > w) { continue; }
				var edges = [];
				if (r.top > 18 && r.top < h - 10) {
					if (!edgesOnly || r.left < edgeBandPx(w, edgeRatio) || r.right > w - edgeBandPx(w, edgeRatio)) {
						edges.push('top', 'top');
					}
				}
				if (r.left > 16 && r.left < w - 10 && inEdgeBandX(r.left - 8, w)) {
					edges.push('left', 'left');
				}
				if (r.right > 10 && r.right < w - 16 && inEdgeBandX(r.right + 8, w)) {
					edges.push('right', 'right');
				}
				if (r.bottom > 10 && r.bottom < h - 18) {
					if (!edgesOnly || r.left < edgeBandPx(w, edgeRatio) || r.right > w - edgeBandPx(w, edgeRatio)) {
						edges.push('bottom');
					}
				}
				if (edges.length) {
					candidates.push({ rect: r, edges: edges });
				}
			}
			if (!candidates.length) { return null; }

			for (var tries = 0; tries < 10; tries++) {
				var pick = candidates[Math.floor(Math.random() * candidates.length)];
				var edge = pick.edges[Math.floor(Math.random() * pick.edges.length)];
				var tPos = Math.random();
				var outOffset = rnd(6, 13);
				var pos = computePerchPosition(pick.rect, edge, tPos, outOffset);
				if (edgesOnly && !inEdgeBandX(pos.x, w)) { continue; }
				if (pos.x < -10 || pos.x > w + 10 || pos.y < -10 || pos.y > h + 10) { continue; }
				// Evita che il punto scelto cada dentro un altro video vicino
				var insideOther = false;
				for (var j = 0; j < rects.length; j++) {
					var o = rects[j];
					if (o.el === pick.rect.el) { continue; }
					if (pos.x >= o.left - 2 && pos.x <= o.right + 2 && pos.y >= o.top - 2 && pos.y <= o.bottom + 2) {
						insideOther = true;
						break;
					}
				}
				if (!insideOther) {
					return {
						targetEl: pick.rect.el,
						edge: edge,
						tPos: tPos,
						outOffset: outOffset,
						pos: pos
					};
				}
			}
			return null;
		}

		function removeFireflyEl(f) {
			if (f.parentNode) { f.parentNode.removeChild(f); }
			var idx = firefliesList.indexOf(f);
			if (idx > -1) { firefliesList.splice(idx, 1); }
			for (var i = frameFireflies.length - 1; i >= 0; i--) {
				if (frameFireflies[i].el === f) { frameFireflies.splice(i, 1); }
			}
			for (var j = surfaceFireflies.length - 1; j >= 0; j--) {
				if (surfaceFireflies[j].el === f) { surfaceFireflies.splice(j, 1); }
			}
		}

		function fadeAndRemoveFirefly(f, ms) {
			if (f._dfFading) { return; }
			f._dfFading = true;
			f.style.transition = 'opacity ' + (ms / 1000) + 's ease';
			f.style.opacity = '0';
			setTimeout(function() { removeFireflyEl(f); }, ms + 40);
		}

		function pickSurfaceAnchor(rects, w, h) {
			var candidates = [];
			for (var i = 0; i < rects.length; i++) {
				var r = rects[i];
				if (r.bottom < 0 || r.top > h || r.right < 0 || r.left > w) { continue; }
				var edges = [];
				if (r.top > 10 && r.top < h - 8) {
					if (!edgesOnly || r.left < edgeBandPx(w, edgeRatio) || r.right > w - edgeBandPx(w, edgeRatio)) {
						edges.push('top', 'top');
					}
				}
				if (r.left > 10 && r.left < w - 8 && inEdgeBandX(r.left - 6, w)) { edges.push('left'); }
				if (r.right > 8 && r.right < w - 10 && inEdgeBandX(r.right + 6, w)) { edges.push('right'); }
				if (edges.length) {
					candidates.push({ rect: r, edges: edges });
					if (r.kind === 'chat') { candidates.push({ rect: r, edges: edges }); }
				}
			}
			if (!candidates.length) { return null; }
			for (var tries = 0; tries < 6; tries++) {
				var pick = candidates[Math.floor(Math.random() * candidates.length)];
				var edge = pick.edges[Math.floor(Math.random() * pick.edges.length)];
				var tPos = 0.15 + Math.random() * 0.7;
				var outOffset = rnd(3, 9);
				var pos = computePerchPosition(pick.rect, edge, tPos, outOffset);
				if (edgesOnly && !inEdgeBandX(pos.x, w)) { continue; }
				if (pos.x < -8 || pos.x > w + 8 || pos.y < -8 || pos.y > h + 8) { continue; }
				return {
					targetEl: pick.rect.el,
					edge: edge,
					tPos: tPos,
					outOffset: outOffset,
					pos: pos
				};
			}
			return null;
		}

		function updateFirefliesForSurfaces() {
			for (var i = surfaceFireflies.length - 1; i >= 0; i--) {
				var sf = surfaceFireflies[i];
				if (!sf.el.parentNode) {
					surfaceFireflies.splice(i, 1);
					continue;
				}
				var r = surfaceTracker.rectForElement(sf.targetEl);
				if (!r) {
					fadeAndRemoveFirefly(sf.el, 320);
					continue;
				}
				var pos = computePerchPosition(r, sf.edge, sf.tPos, sf.outOffset);
				sf.el.style.left = pos.x + 'px';
				sf.el.style.top = pos.y + 'px';
			}
		}

		function updateFirefliesForVideos(passedRects) {
			if (!avoidVideos) { return; }
			var rects = passedRects || videoTracker.getRects();
			for (var i = frameFireflies.length - 1; i >= 0; i--) {
				var pf = frameFireflies[i];
				if (!pf.el.parentNode) {
					frameFireflies.splice(i, 1);
					continue;
				}
				var r = videoTracker.rectForElement(pf.targetEl);
				if (!r) {
					fadeAndRemoveFirefly(pf.el, 320);
					continue;
				}
				var pos = computePerchPosition(r, pf.edge, pf.tPos, pf.outOffset);
				pf.el.style.left = pos.x + 'px';
				pf.el.style.top = pos.y + 'px';
			}
			if (rects.length) {
				for (var j = 0; j < firefliesList.length; j++) {
					var f = firefliesList[j];
					if (f._dfIsFrame || f._dfIsSurface || f._dfFading || f._dfAllowVideo) { continue; }
					var x = parseFloat(f.style.left) || 0;
					var y = parseFloat(f.style.top) || 0;
					if (rectIntersectsVideo(x - 16, y - 8, x + 8, y + 8, rects)) {
						fadeAndRemoveFirefly(f, 250);
					}
				}
			}
		}

		videoTracker.onChange(updateFirefliesForVideos);
		surfaceTracker.onChange(updateFirefliesForSurfaces);

		// Stato persistente
		var stored = lsGet('fireflies_enabled');
		var magicEnabled;

		if (stored === null) {
			magicEnabled = true;
			lsSet('fireflies_enabled', 'true');
		} else {
			magicEnabled = stored === 'true';
		}

		if (toggle) {
			toggle.textContent = magicEnabled ? '✨ ON' : '☆ OFF';
		}

		var firstSessionGlow = !sessionStorage.getItem('glow_shown');

		var ffInstant = !!(c.ff && c.ff.instant);

		function createFirefly(instant) {
			if (!magicEnabled || document.hidden || firefliesList.length >= settings.maxFireflies) { return; }
			if (avoidVideos && videoTracker.isFullscreen()) { return; }

			var w = window.innerWidth;
			var h = window.innerHeight;
			var rects = avoidVideos ? videoTracker.getRects() : [];
			var sRects = surfaceTracker.getRects();
			var anchor = null;
			var anchorKind = '';
			var fxX = 0, fxY = 0;

			if (avoidVideos && rects.length) {
				var targetFrameShare = Math.min(Math.ceil(settings.maxFireflies * 0.6), Math.max(4, rects.length * 6));
				var wantFrame = (frameFireflies.length < targetFrameShare) && (Math.random() < 0.62);
				if (wantFrame) {
					anchor = pickFrameAnchor(rects, w, h);
					if (anchor) { anchorKind = 'video'; }
				}
			}
			if (!anchor && sRects.length) {
				var targetSurfaceShare = Math.min(6, Math.max(2, Math.ceil(settings.maxFireflies * 0.3)));
				if (surfaceFireflies.length < targetSurfaceShare && Math.random() < 0.30) {
					anchor = pickSurfaceAnchor(sRects, w, h);
					if (anchor) { anchorKind = 'surface'; }
				}
			}
			if (!anchor) {
				if (avoidVideos && rects.length) {
					var placed = false;
					for (var attempt = 0; attempt < 16; attempt++) {
						var tx = pickFireflyX(w);
						var ty = Math.random() * h;
						// L'animazione float sposta fino a -30px in X e +/-10px in Y
						if (!rectIntersectsVideo(tx - 34, ty - 14, tx + 10, ty + 14, rects)) {
							fxX = tx;
							fxY = ty;
							placed = true;
							break;
						}
					}
					if (!placed) {
						anchor = pickFrameAnchor(rects, w, h);
						if (!anchor) { return; }
						anchorKind = 'video';
					}
				} else {
					fxX = pickFireflyX(w);
					fxY = Math.random() * h;
				}
			}

			var f = document.createElement('div');
			f.className = anchor ? 'firefly firefly--frame' : 'firefly';

			var baseSize = (c.ff && c.ff.size) ? c.ff.size : 4;
			var size = (baseSize * 0.75) + Math.random() * 2;
			f.style.width = f.style.height = size + 'px';
			f.style.background = f.style.color =
				fireflyColors[Math.floor(Math.random() * fireflyColors.length)];

			var durSec;
			if (anchor) {
				f._dfIsFrame = (anchorKind === 'video');
				f._dfIsSurface = (anchorKind === 'surface');
				f.style.left = anchor.pos.x + 'px';
				f.style.top = anchor.pos.y + 'px';
				f.style.setProperty('--df-dx', anchor.pos.dx.toFixed(1) + 'px');
				f.style.setProperty('--df-dy', anchor.pos.dy.toFixed(1) + 'px');
				f.style.setProperty('--df-hx', anchor.pos.hx.toFixed(1) + 'px');
				f.style.setProperty('--df-hy', anchor.pos.hy.toFixed(1) + 'px');
				f.style.setProperty('--df-ox', anchor.pos.ox.toFixed(1) + 'px');
				f.style.setProperty('--df-oy', anchor.pos.oy.toFixed(1) + 'px');
				durSec = (4.2 + Math.random() * 3.4) / settings.speed;
				var entry = {
					el: f,
					targetEl: anchor.targetEl,
					edge: anchor.edge,
					tPos: anchor.tPos,
					outOffset: anchor.outOffset
				};
				if (anchorKind === 'surface') {
					surfaceFireflies.push(entry);
				} else {
					frameFireflies.push(entry);
				}
			} else {
				f._dfIsFrame = false;
				f._dfIsSurface = false;
				f.style.left = fxX + 'px';
				f.style.top = fxY + 'px';
				durSec = (4 + Math.random() * 4) / settings.speed;
			}

			f.style.animationDuration = durSec + 's';
			var remMs = durSec * 1000;
			if (instant) {
				var phase = 0.15 + Math.random() * 0.6;
				f.style.animationDelay = (-durSec * phase).toFixed(2) + 's';
				remMs = durSec * (1 - phase) * 1000;
			}
			container.appendChild(f);
			firefliesList.push(f);

			setTimeout(function() { removeFireflyEl(f); }, remMs);
		}

		function repositionFireflies() {
			var w = window.innerWidth;
			var band = edgeBandPx(w, edgeRatio);
			var rects = avoidVideos ? videoTracker.getRects() : [];
			firefliesList.forEach(function(f) {
				if (f._dfIsFrame || f._dfIsSurface) { return; }
				var x = parseFloat(f.style.left) || 0;
				if (edgesOnly) {
					if (x > band && x < w - band + 30) {
						f.style.left = pickFireflyX(w) + 'px';
					}
				} else if (!rects.length) {
					f.style.left = Math.random() * w + 'px';
				}
			});
			if (avoidVideos) { updateFirefliesForVideos(); }
		}

		function fadeOutFireflies() {
			firefliesList.slice().forEach(function(f, i) {
				setTimeout(function() {
					fadeAndRemoveFirefly(f, 1000);
				}, i * 120);
			});
		}

		function attentionToToggleLong(duration, interval) {
			duration = duration || 30000;
			interval = interval || 500;
			if (!toggle) { return; }
			var elapsed = 0;
			var blink = setInterval(function() {
				toggle.classList.remove('attention');
				void toggle.offsetWidth;
				toggle.classList.add('attention');
				elapsed += interval;
				if (elapsed >= duration) {
					toggle.classList.remove('attention');
					clearInterval(blink);
				}
			}, interval);
		}

		function runIdleGlowOnce() {
			if (!toggle) { return; }
			toggle.classList.add('idle');
			setTimeout(function() { toggle.classList.add('fadeout'); }, 500);
			setTimeout(function() { toggle.classList.remove('idle', 'fadeout'); }, 1000);
		}

		// ⏱️ Auto-spegnimento SOLO in modalità "first"
		if (
			settings.mode === 'first' &&
			magicEnabled &&
			!sessionStorage.getItem('firstSessionTimeout')
		) {
			sessionStorage.setItem('firstSessionTimeout', '1');

			setTimeout(function() {
				magicEnabled = false;
				localStorage.setItem('fireflies_enabled', 'false');
				if (toggle) { toggle.textContent = '☆ OFF'; }

				fadeOutFireflies();
				attentionToToggleLong(30000, 500);

				if (firstSessionGlow) {
					sessionStorage.setItem('glow_shown', '1');
					runIdleGlowOnce();
				}
			}, 60000);
		}

		function setMagic(on) {
			magicEnabled = !!on;
			lsSet('fireflies_enabled', magicEnabled ? 'true' : 'false');
			if (toggle) { toggle.textContent = magicEnabled ? '✨ ON' : '☆ OFF'; }
			if (!magicEnabled) { fadeOutFireflies(); }
		}
		function setCount(val) {
			currentFfCount = clampInt(val, 1, maxFfLimit);
			if (currentFfCount === baseMaxFireflies) {
				lsDel(KEY_FF_COUNT);
			} else {
				lsSet(KEY_FF_COUNT, String(currentFfCount));
			}
			// Lavora sul ciclo naturale: quelle esistenti terminano da sole,
			// le nuove vengono generate (o bloccate) al nuovo limite.
			settings.maxFireflies = currentFfCount;
		}
		function setEdges(on) {
			edgesOnly = !!on;
			lsSet(KEY_FF_EDGES, edgesOnly ? '1' : '0');
			repositionFireflies();
		}
		function onAvoidVideosChange(on) {
			if (on) {
				var rects = videoTracker.getRects();
				if (rects.length) {
					for (var j = 0; j < firefliesList.length; j++) {
						var f = firefliesList[j];
						if (f._dfIsFrame || f._dfFading) { continue; }
						var x = parseFloat(f.style.left) || 0;
						var y = parseFloat(f.style.top) || 0;
						if (rectIntersectsVideo(x - 34, y - 14, x + 10, y + 14, rects)) {
							f._dfAllowVideo = true;
						}
					}
				}
				updateFirefliesForVideos(rects);
			} else {
				for (var i = frameFireflies.length - 1; i >= 0; i--) {
					fadeAndRemoveFirefly(frameFireflies[i].el, 450);
				}
				for (var k = 0; k < firefliesList.length; k++) {
					firefliesList[k]._dfAllowVideo = false;
				}
			}
		}

		function resetFf() {
			lsDel(KEY_FF_COUNT);
			lsDel(KEY_FF_EDGES);
			lsDel('fireflies_enabled');
			currentFfCount = baseMaxFireflies;
			settings.maxFireflies = currentFfCount;
			edgesOnly = !!(c.ff && c.ff.edges);
			magicEnabled = true;
			lsSet('fireflies_enabled', 'true');
			if (toggle) { toggle.textContent = '✨ ON'; }
			repositionFireflies();
		}

		fx.ff = {
			isOn: function(){ return magicEnabled; },
			set: setMagic,
			getCount: function(){ return currentFfCount; },
			getBaseCount: function(){ return baseMaxFireflies; },
			getMaxCount: function(){ return maxFfLimit; },
			setCount: setCount,
			isEdges: function(){ return edgesOnly; },
			setEdges: setEdges,
			onAvoidVideosChange: onAvoidVideosChange,
			onMouseFxChange: function(on) {
				if (!on) { scatterCursorFireflies(0, 0); }
			},
			reset: resetFf
		};

		window.addEventListener('resize', debounce(function(){
			if (edgesOnly || avoidVideos) { repositionFireflies(); }
		}, 150));

		var lastFleeCheck = 0;
		var lastTrailTs = 0;
		var cursorFf = { x: -9999, y: -9999, active: false, moveTs: 0, perched: [], orbitAngle: 0 };

		function launchFireflyAway(f, vx, vy, w, h, rects, gentle) {
			if (!f || f._dfFading || f._dfFleeing || !f.parentNode) { return; }
			f._dfFleeing = true;
			for (var j = frameFireflies.length - 1; j >= 0; j--) {
				if (frameFireflies[j].el === f) { frameFireflies.splice(j, 1); }
			}
			for (var s = surfaceFireflies.length - 1; s >= 0; s--) {
				if (surfaceFireflies[s].el === f) { surfaceFireflies.splice(s, 1); }
			}
			var ci = cursorFf.perched.indexOf(f);
			if (ci > -1) { cursorFf.perched.splice(ci, 1); }

			var fx, fy;
			if (f.getBoundingClientRect) {
				var fr = f.getBoundingClientRect();
				fx = fr.left + (fr.width || 4) * 0.5;
				fy = fr.top + (fr.height || 4) * 0.5;
			} else {
				fx = parseFloat(f.style.left) || 0;
				fy = parseFloat(f.style.top) || 0;
			}
			var len = Math.sqrt(vx * vx + vy * vy) || 1;
			var ux = vx / len, uy = vy / len;
			var curL = parseFloat(f.style.left) || fx;
			var curT = parseFloat(f.style.top) || fy;
			var jump = gentle ? rnd(44, 82) : rnd(78, 138);
			var tx = curL + ux * jump;
			var ty = curT + uy * jump;

			// Se il salto porterebbe dentro un video, devia lateralmente
			if (avoidVideos && rects.length && rectIntersectsVideo(tx - 10, ty - 10, tx + 10, ty + 10, rects)) {
				tx = curL - uy * jump;
				ty = curT + ux * jump;
			}
			tx = Math.max(-20, Math.min(w + 20, tx));
			ty = Math.max(-20, Math.min(h + 20, ty));

			if (gentle) {
				f.style.transition = 'left 1.65s cubic-bezier(0.25,0.46,0.45,0.94), top 1.65s cubic-bezier(0.25,0.46,0.45,0.94), opacity 1.7s ease';
			} else {
				f.style.transition = 'left 0.65s cubic-bezier(0.22,1,0.36,1), top 0.65s cubic-bezier(0.22,1,0.36,1), opacity 0.68s ease';
			}
			f.style.left = tx.toFixed(1) + 'px';
			f.style.top = ty.toFixed(1) + 'px';
			f.style.opacity = '0';
			(function(el) {
				setTimeout(function() { removeFireflyEl(el); }, gentle ? 1780 : 720);
			})(f);
		}

		function scatterCursorFireflies(dx, dy) {
			if (!cursorFf.perched.length) { return; }
			var w = document.documentElement.clientWidth || window.innerWidth;
			var h = document.documentElement.clientHeight || window.innerHeight;
			var rects = avoidVideos ? videoTracker.getRects() : [];
			var list = cursorFf.perched.slice();
			for (var i = 0; i < list.length; i++) {
				var ang = Math.random() * Math.PI * 2;
				var ux = Math.cos(ang) * 0.8 + (dx * 0.04);
				var uy = Math.sin(ang) * 0.8 + (dy * 0.04);
				launchFireflyAway(list[i], ux, uy, w, h, rects);
			}
		}

		function fleeFirefliesFrom(mx, my, radius, forceAll, gentle) {
			if (!magicEnabled || !firefliesList.length) { return; }
			var w = document.documentElement.clientWidth || window.innerWidth;
			var h = document.documentElement.clientHeight || window.innerHeight;
			var rects = avoidVideos ? videoTracker.getRects() : [];
			var fleeRadius = radius || 78;

			for (var i = 0; i < firefliesList.length; i++) {
				var f = firefliesList[i];
				if (f._dfFading || f._dfFleeing || (!forceAll && f._dfCursor) || !f.parentNode) { continue; }
				var fx, fy;
				if (f.getBoundingClientRect) {
					var fr = f.getBoundingClientRect();
					fx = fr.left + (fr.width || 4) * 0.5;
					fy = fr.top + (fr.height || 4) * 0.5;
				} else {
					fx = parseFloat(f.style.left) || 0;
					fy = parseFloat(f.style.top) || 0;
				}
				var dx = fx - mx;
				var dy = fy - my;
				var distSq = dx * dx + dy * dy;
				if (distSq > fleeRadius * fleeRadius) { continue; }
				if (distSq < 2) {
					var ang = Math.random() * Math.PI * 2;
					dx = Math.cos(ang);
					dy = Math.sin(ang);
				}
				launchFireflyAway(f, dx, dy, w, h, rects, gentle);
			}
		}

		function attractFirefliesTo(mx, my, orbit) {
			if (!magicEnabled || !firefliesList.length) { return; }
			var w = document.documentElement.clientWidth || window.innerWidth;
			var h = document.documentElement.clientHeight || window.innerHeight;
			var rects = avoidVideos ? videoTracker.getRects() : [];
			var pullRadius = orbit ? 220 : 195;
			var nowSec = Date.now() / 1000;

			for (var i = 0; i < firefliesList.length; i++) {
				var f = firefliesList[i];
				if (f._dfFading || f._dfFleeing || f._dfIsFrame || f._dfIsSurface || f._dfCursor || !f.parentNode) { continue; }
				var curL = parseFloat(f.style.left) || 0;
				var curT = parseFloat(f.style.top) || 0;
				var dx = mx - curL;
				var dy = my - curT;
				var distSq = dx * dx + dy * dy;
				if (distSq > pullRadius * pullRadius) { continue; }
				var tx, ty;
				if (orbit) {
					if (typeof f._dfOrbitPhase !== 'number') {
						f._dfOrbitPhase = Math.atan2(curT - my, curL - mx);
						f._dfOrbitR = rnd(28, 66);
						f._dfOrbitSpd = (Math.random() < 0.5 ? 1 : -1) * rnd(0.9, 1.8);
					}
					var ang = f._dfOrbitPhase + nowSec * f._dfOrbitSpd;
					tx = mx + Math.cos(ang) * f._dfOrbitR;
					ty = my + Math.sin(ang) * f._dfOrbitR;
				} else {
					var dist = Math.sqrt(distSq) || 1;
					var targetDist = Math.max(20, Math.min(48, dist * 0.42));
					var jitterAng = Math.atan2(curT - my, curL - mx) + rnd(-0.25, 0.25);
					tx = mx + Math.cos(jitterAng) * targetDist;
					ty = my + Math.sin(jitterAng) * targetDist;
				}
				tx = Math.max(4, Math.min(w - 4, tx));
				ty = Math.max(4, Math.min(h - 4, ty));
				if (avoidVideos && rects.length && rectIntersectsVideo(tx - 10, ty - 10, tx + 10, ty + 10, rects)) {
					continue;
				}
				f.style.transition = 'left 0.55s cubic-bezier(0.22,1,0.36,1), top 0.55s cubic-bezier(0.22,1,0.36,1)';
				f.style.left = tx.toFixed(1) + 'px';
				f.style.top = ty.toFixed(1) + 'px';
			}
		}

		function spawnTrailFirefly(mx, my) {
			if (!mouseFx || !magicEnabled || document.hidden) { return; }
			if (firefliesList.length >= settings.maxFireflies + 14) { return; }
			if (avoidVideos && videoTracker.isFullscreen()) { return; }
			var rects = avoidVideos ? videoTracker.getRects() : [];
			if (avoidVideos && rects.length && rectIntersectsVideo(mx - 10, my - 10, mx + 10, my + 10, rects)) { return; }

			var f = document.createElement('div');
			f.className = 'firefly';
			f._dfCursor = true;
			var baseSize = (c.ff && c.ff.size) ? c.ff.size : 4;
			var size = Math.max(2.2, (baseSize * 0.6) + Math.random() * 1.4);
			var ox = rnd(-10, 10), oy = rnd(-10, 10);
			f.style.width = f.style.height = size + 'px';
			f.style.background = f.style.color = fireflyColors[Math.floor(Math.random() * fireflyColors.length)];
			f.style.left = (mx + ox).toFixed(1) + 'px';
			f.style.top = (my + oy).toFixed(1) + 'px';
			f.style.opacity = '0.95';
			f.style.animation = 'none';
			f.style.transition = 'left 1.1s ease-out, top 1.1s ease-out, opacity 1.1s ease-out, transform 1.1s ease-out';
			container.appendChild(f);
			firefliesList.push(f);

			setTimeout(function() {
				if (!f.parentNode) { return; }
				f.style.left = (mx + ox + rnd(-22, 22)).toFixed(1) + 'px';
				f.style.top = (my + oy - rnd(14, 34)).toFixed(1) + 'px';
				f.style.opacity = '0';
				f.style.transform = 'scale(0.35)';
			}, 20);
			setTimeout(function() { removeFireflyEl(f); }, 1180);
		}

		function spawnCursorFirefly() {
			if (ffMouseMode !== 'flee' && ffMouseMode !== 'attract' && ffMouseMode !== 'curious_click') { return; }
			if (!mouseFx || !magicEnabled || document.hidden || !cursorFf.active) { return; }
			if (Date.now() - cursorFf.moveTs < (ffMouseMode === 'flee' ? 850 : 350)) { return; }
			var maxPerch = (ffMouseMode === 'flee') ? 3 : 5;
			if (cursorFf.perched.length >= maxPerch || firefliesList.length >= settings.maxFireflies + maxPerch) { return; }
			if (avoidVideos && videoTracker.isFullscreen()) { return; }
			var mx = cursorFf.x, my = cursorFf.y;
			var rects = avoidVideos ? videoTracker.getRects() : [];
			if (avoidVideos && rects.length && rectIntersectsVideo(mx - 12, my - 12, mx + 12, my + 12, rects)) {
				return;
			}

			var f = document.createElement('div');
			f.className = 'firefly';
			f._dfCursor = true;
			var baseSize = (c.ff && c.ff.size) ? c.ff.size : 4;
			var size = (baseSize * 0.8) + Math.random() * 1.6;
			var ang = Math.random() * Math.PI * 2;
			var startR = rnd(34, 68);
			var restR = (ffMouseMode === 'flee') ? rnd(10, 22) : rnd(14, 38);
			var restX = mx + Math.cos(ang) * restR;
			var restY = my + Math.sin(ang) * restR - 4;
			f.style.width = f.style.height = size + 'px';
			f.style.background = f.style.color = fireflyColors[Math.floor(Math.random() * fireflyColors.length)];
			f.style.left = (mx + Math.cos(ang) * startR).toFixed(1) + 'px';
			f.style.top = (my + Math.sin(ang) * startR).toFixed(1) + 'px';
			f.style.opacity = '0';
			f.style.animation = 'none';
			f.style.transition = 'left 0.9s cubic-bezier(0.22,1,0.36,1), top 0.9s cubic-bezier(0.22,1,0.36,1), opacity 0.6s ease';
			container.appendChild(f);
			firefliesList.push(f);
			cursorFf.perched.push(f);

			setTimeout(function() {
				if (f._dfFleeing || f._dfFading || !f.parentNode) { return; }
				f.style.left = restX.toFixed(1) + 'px';
				f.style.top = restY.toFixed(1) + 'px';
				f.style.opacity = '0.95';
			}, 30);

			setTimeout(function() {
				if (!f._dfFleeing && f.parentNode) {
					var ci = cursorFf.perched.indexOf(f);
					if (ci > -1) { cursorFf.perched.splice(ci, 1); }
					fadeAndRemoveFirefly(f, 700);
				}
			}, 7500 + Math.random() * 2500);
		}

		window.addEventListener('pointermove', function(e) {
			if (!mouseFx || !magicEnabled || ffMouseMode === 'none' || typeof e.clientX !== 'number' || typeof e.clientY !== 'number') { return; }
			var cx = e.clientX, cy = e.clientY;
			var nowTs = Date.now();
			var dx = cursorFf.active ? (cx - cursorFf.x) : 0;
			var dy = cursorFf.active ? (cy - cursorFf.y) : 0;
			var moved = !cursorFf.active || (dx * dx + dy * dy >= 4);
			cursorFf.x = cx;
			cursorFf.y = cy;
			cursorFf.active = true;
			if (moved) {
				cursorFf.moveTs = nowTs;
				if (ffMouseMode === 'flee') { scatterCursorFireflies(dx, dy); }
				if (ffMouseMode === 'trail' && nowTs - lastTrailTs >= 65) {
					lastTrailTs = nowTs;
					spawnTrailFirefly(cx, cy);
				}
			}
			if (nowTs - lastFleeCheck < (ffMouseMode === 'orbit' ? 120 : 35)) { return; }
			lastFleeCheck = nowTs;
			if (ffMouseMode === 'flee') {
				fleeFirefliesFrom(cx, cy, 78, false);
			} else if (ffMouseMode === 'attract' || ffMouseMode === 'curious_click') {
				attractFirefliesTo(cx, cy, false);
			} else if (ffMouseMode === 'orbit') {
				attractFirefliesTo(cx, cy, true);
			}
		}, { passive: true });
		window.addEventListener('pointerdown', function(e) {
			if (!mouseFx || !mouseClickFx || !magicEnabled || ffMouseMode !== 'curious_click' || typeof e.clientX !== 'number' || typeof e.clientY !== 'number') { return; }
			if (e.target && e.target.closest && e.target.closest('a,button,input,select,textarea,label,[role="button"]')) { return; }
			fleeFirefliesFrom(e.clientX, e.clientY, 150, true, true);
		}, { passive: true });
		window.addEventListener('pointerleave', function() {
			cursorFf.active = false;
			if (ffMouseMode === 'flee') { scatterCursorFireflies(0, 0); }
		}, { passive: true });

		// Con il pop up attivo apre il menù, altrimenti commuta direttamente
		if (toggle) { prepToggleButton(toggle, 'ff'); }

		if (ffInstant && magicEnabled && !document.hidden) {
			for (var ii = 0; ii < settings.maxFireflies; ii++) { createFirefly(true); }
		}
		setInterval(createFirefly, 100);
		setInterval(spawnCursorFirefly, 600);
		setInterval(function() {
			if (mouseFx && magicEnabled && ffMouseMode === 'orbit' && cursorFf.active && !document.hidden) {
				attractFirefliesTo(cursorFf.x, cursorFf.y, true);
			}
		}, 140);
	}

	/* ------------------------------------------------------------------
	 * Effetto Neve (implementazione fedele allo script originale con supporto opzioni)
	 * ---------------------------------------------------------------- */
	function snow() {
		var disableKey = 'snowDisabledUntil';
		var now = Date.now();
		var disabledUntil = lsGet(disableKey);

		var snowActive = true;
		var flakes = [];

		if (disabledUntil && Number(disabledUntil) > now) {
			snowActive = false;
		}

		function random(min, max) { return min + Math.random() * (max - min); }
		function generateScale() {
			var r = Math.random();
			if (r < 0.6) return random(0.05, 0.3);
			if (r < 0.9) return random(0.3, 0.6);
			return random(0.6, 1);
		}

		function createCanvas() {
			var canvas = document.createElement('canvas');
			canvas.id = 'snow';
			canvas.className = 'dfest-canvas';
			canvas.style.position = 'fixed';
			canvas.style.top = '0';
			canvas.style.left = '0';
			canvas.style.width = '100%';
			canvas.style.height = '100%';
			canvas.style.pointerEvents = 'none';
			canvas.style.zIndex = '9999';
			document.body.appendChild(canvas);
			return canvas;
		}

		var canvas = document.getElementById('snow') || createCanvas();
		var ctx = canvas.getContext('2d');
		if (!ctx) { return; }

		var width = 0, height = 0, dpr = 1;
		function syncCanvasSize() {
			var rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
			var cw = (rect && rect.width > 0) ? rect.width : (canvas.clientWidth || document.documentElement.clientWidth || window.innerWidth);
			var ch = (rect && rect.height > 0) ? rect.height : (canvas.clientHeight || document.documentElement.clientHeight || window.innerHeight);
			var nextDpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
			width = cw;
			height = ch;
			dpr = nextDpr;
			canvas.width = Math.max(1, Math.round(cw * dpr));
			canvas.height = Math.max(1, Math.round(ch * dpr));
			if (ctx.setTransform) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
		}
		syncCanvasSize();

		var maxSnowLimit     = (c.snow && c.snow.max) ? c.snow.max : 500;
		var baseCount        = clampInt((c.snow && c.snow.count) ? c.snow.count : 200, 1, maxSnowLimit);
		var currentSnowCount = getCountPref(KEY_SNOW_COUNT, baseCount, maxSnowLimit);
		var edgeRatio        = ((c.snow && c.snow.edgesWidth) ? c.snow.edgesWidth : 18) / 100;
		var edgesOnly        = getEdgePref(KEY_SNOW_EDGES, c.snow && c.snow.edges);

		var fillCenterUntil = 0;

		function makeFlake(w, h, startY) {
			var maxRadius = (c.snow && c.snow.size) ? c.snow.size : 5;
			var scale = generateScale();
			var radius = Math.min(maxRadius, maxRadius * scale);
			var side = pickEdgeSide();
			var x = edgesOnly ? pickXInBand(w, edgeRatio, side) : random(0, w);
			return {
				x: x,
				y: startY,
				radius: radius,
				opacity: random(0.2, 0.5),
				speed: random(0.5, 1.0) * scale,
				angle: random(0, Math.PI * 2),
				swing: random(-10, 10),
				yoyo: random(0.3, 1),
				side: side,
				stopped: false,
				fastFall: false,
				centerExit: false,
				allowVideo: false,
				vx: 0,
				vy: 0
			};
		}

		var snowInstant = !!(c.snow && c.snow.instant);

		function addNewFlakes(count, spreadNow) {
			var w = width || document.documentElement.clientWidth || window.innerWidth;
			var h = height || document.documentElement.clientHeight || window.innerHeight;
			for (var i = 0; i < count; i++) {
				flakes.push(makeFlake(w, h, spreadNow ? random(-20, h) : random(-h, 0)));
			}
		}

		function repositionFlakes(animateTransition) {
			var w = width || document.documentElement.clientWidth || window.innerWidth;
			var band = edgeBandPx(w, edgeRatio);
			if (edgesOnly) {
				fillCenterUntil = 0;
			} else if (animateTransition) {
				// Breve finestra in cui i nuovi fiocchi nascono soprattutto al centro
				fillCenterUntil = Date.now() + 3500;
			}
			for (var i = 0; i < flakes.length; i++) {
				var fl = flakes[i];
				if (edgesOnly) {
					if (fl.x > band && fl.x < w - band) {
						if (animateTransition && fl.y >= 0) {
							// I fiocchi già visibili al centro finiscono di cadere dolcemente
							fl.centerExit = true;
							fl.fastFall = true;
						} else {
							fl.side = pickEdgeSide();
							fl.x = pickXInBand(w, edgeRatio, fl.side);
							fl.centerExit = false;
							fl.fastFall = false;
						}
					} else {
						fl.side = fl.x <= band ? 'left' : 'right';
						fl.centerExit = false;
					}
				} else {
					fl.centerExit = false;
					if (snowActive) { fl.fastFall = false; }
					if (!animateTransition || fl.y < 0) {
						fl.x = random(0, w);
					}
				}
			}
		}

		if (snowActive) {
			addNewFlakes(currentSnowCount, snowInstant);
		}

		window.addEventListener('resize', debounce(function() {
			syncCanvasSize();
			if (edgesOnly) { repositionFlakes(false); }
		}, 150));

		var speedMultiplier = (c.snow && c.snow.speed) ? (c.snow.speed / 3) : 1;
		var accumPct = (c.snow && typeof c.snow.accum === 'number') ? c.snow.accum : 100;
		var accumScale = Math.max(0, Math.min(3, accumPct / 100));
		var snowTintMode = (c.snow && c.snow.tint) ? String(c.snow.tint) : 'white';
		var dustParticles = [];
		var lastSparkleTs = 0;

		function getSnowPalette() {
			var useBlue = (snowTintMode === 'soft_blue') || (snowTintMode === 'auto_dark' && isDarkPage());
			if (useBlue) {
				return {
					flake: '196,222,250',
					flakeAlpha: 0.88,
					capTop: '206,230,252',
					capMid: '178,210,242',
					capBot: '148,186,226',
					capStroke: '126,166,210',
					puff: '198,224,250',
					dust: '210,234,255',
					dustAlt: '165,208,250',
					alphaMul: 0.86
				};
			}
			return {
				flake: '255,255,255',
				flakeAlpha: 1,
				capTop: '255,255,255',
				capMid: '240,247,255',
				capBot: '212,228,246',
				capStroke: '175,200,225',
				puff: '248,252,255',
				dust: '255,255,255',
				dustAlt: '214,238,255',
				alphaMul: 1
			};
		}

		function spawnDustBurst(x, y, count, power, isSparkle, gentle) {
			var p = Math.max(0.3, power || 1);
			for (var i = 0; i < count; i++) {
				if (dustParticles.length >= 180) { dustParticles.shift(); }
				var ang = Math.random() * Math.PI * 2;
				var spd = gentle ? (random(4, 16) * p) : (random(12, 48) * p);
				dustParticles.push({
					x: x + random(-3, 3),
					y: y + random(-3, 3),
					vx: Math.cos(ang) * spd,
					vy: Math.sin(ang) * spd + (gentle ? random(-3, 4) : -random(4, 14) * p),
					ay: gentle ? random(6, 18) : (isSparkle ? random(10, 28) : random(30, 72)),
					r: isSparkle ? random(0.65, 1.65) : random(0.6, 1.55),
					life: 0,
					maxLife: gentle ? random(1.25, 2.25) : (isSparkle ? random(0.55, 1.15) : random(0.5, 1.0)),
					opacity: gentle ? random(0.34, 0.7) : (isSparkle ? random(0.5, 0.88) : random(0.42, 0.8)),
					phase: random(0, Math.PI * 2),
					sparkle: !!isSparkle,
					gentle: !!gentle,
					alt: Math.random() < 0.42
				});
			}
		}

		function shatterFlakesAt(cx, cy, radius, dustCount, power, isSparkle, gentle) {
			if (!snowActive || !mouseFx || snowMouseMode === 'none') { return; }
			var r2 = radius * radius;
			var hit = 0;
			var maxHits = gentle ? 10 : (dustCount > 12 ? 18 : 5);
			for (var i = 0; i < flakes.length; i++) {
				var fl = flakes[i];
				if (fl.stopped || fl.fastFall || fl.y < 0) { continue; }
				var dx = fl.x - cx;
				var dy = fl.y - cy;
				var d2 = dx * dx + dy * dy;
				if (d2 > r2) { continue; }
				if (hit < maxHits) {
					hit++;
					spawnDustBurst(fl.x, fl.y, gentle ? 3 : (dustCount > 12 ? 4 : 3), power, isSparkle, gentle);
					fl.y = -fl.radius - random(0, 12);
					fl.allowVideo = false;
					fl.vx = 0;
					fl.vy = 0;
					fl.x = edgesOnly ? pickXInBand(width, edgeRatio, pickEdgeSide()) : Math.random() * width;
				}
			}
			if (hit > 0 && dustCount > 0) {
				spawnDustBurst(cx, cy, Math.max(1, Math.min(gentle ? 4 : 7, hit)), power * 0.85, isSparkle, gentle);
			}
		}

		var videoSnowMap = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
		var videoSnowList = []; // fallback se WeakMap non disponibile
		var surfaceSnowMap = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
		var surfaceSnowList = [];
		var videoSnowFadeUntil = 0;
		var bottomSnow = { bins: [], opacity: 0, maxH: Math.max(0, 9 * accumScale), brushes: [] };
		var lastFrameTs = 0;
		var ptrState = {
			x: -9999, y: -9999, ts: 0, moveTs: 0, active: false,
			vx: 0, vy: 0,
			capH: 0, capMax: 6, capGrains: [], capDrops: []
		};

		function getVideoSnowState(r, create) {
			var st = null;
			if (videoSnowMap) {
				st = videoSnowMap.get(r.el);
			} else {
				for (var i = 0; i < videoSnowList.length; i++) {
					if (videoSnowList[i].el === r.el) { st = videoSnowList[i]; break; }
				}
			}
			if (!st && create === false) { return null; }
			var targetBins = Math.max(12, Math.min(44, Math.round(r.width / 14)));
			var targetMaxH = Math.max(0, Math.max(5.5, Math.min(8.5, r.height * 0.04)) * accumScale);
			if (!st) {
				var bins = new Array(targetBins);
				for (var b = 0; b < targetBins; b++) { bins[b] = 0; }
				st = {
					el: r.el,
					bins: bins,
					slides: [],
					brushes: [],
					opacity: 0,
					shedTimer: random(0.35, 1.0),
					maxH: targetMaxH
				};
				if (videoSnowMap) { videoSnowMap.set(r.el, st); }
				else { videoSnowList.push(st); }
			} else if (st.bins.length !== targetBins) {
				var resized = new Array(targetBins);
				var oldLen = st.bins.length;
				for (var j = 0; j < targetBins; j++) {
					var oi = Math.min(oldLen - 1, Math.floor((j / targetBins) * oldLen));
					resized[j] = st.bins[oi];
				}
				st.bins = resized;
				st.maxH = targetMaxH;
			} else {
				st.maxH = targetMaxH;
			}
			return st;
		}

		function isFlakeOverVideo(x, y, pad, rects) {
			for (var i = 0; i < rects.length; i++) {
				var r = rects[i];
				if (x + pad >= r.left && x - pad <= r.right && y + pad >= r.top && y - pad <= r.bottom) {
					return true;
				}
			}
			return false;
		}

		function addSnowDeposit(st, r, x, amount) {
			var n = st.bins.length;
			var rel = (x - r.left) / Math.max(1, r.width);
			var idx = Math.max(0, Math.min(n - 1, Math.floor(rel * n)));
			st.bins[idx] = Math.min(st.maxH, st.bins[idx] + amount);
			if (idx > 0) { st.bins[idx - 1] = Math.min(st.maxH, st.bins[idx - 1] + amount * 0.5); }
			if (idx < n - 1) { st.bins[idx + 1] = Math.min(st.maxH, st.bins[idx + 1] + amount * 0.5); }
			if (idx > 1) { st.bins[idx - 2] = Math.min(st.maxH, st.bins[idx - 2] + amount * 0.16); }
			if (idx < n - 2) { st.bins[idx + 2] = Math.min(st.maxH, st.bins[idx + 2] + amount * 0.16); }
		}

		function spawnSideSlide(st, side, r, size, opacity, boostVy) {
			var sideCount = 0;
			for (var sc = 0; sc < st.slides.length; sc++) {
				if (st.slides[sc].side === side) { sideCount++; }
			}
			// Limite sobrio per lato: evita scie verticali troppo fitte
			if (sideCount >= 4 || st.slides.length >= 8) { return; }
			st.slides.push({
				side: side,
				relY: random(Math.min(8, r.radius || 0), Math.min(20, r.height * 0.12)),
				vy: (boostVy || random(22, 42)) * Math.max(0.55, speedMultiplier),
				size: size || random(1.4, 2.8),
				opacity: opacity || random(0.42, 0.72),
				offset: random(4.5, 11.5),
				phase: random(0, Math.PI * 2),
				swayAmp: random(1.2, 2.6)
			});
		}

		function spawnBrushPuff(st, relX, relY, vx, vy, size, opacity) {
			if (st.brushes.length >= 44) { return; }
			st.brushes.push({
				relX: relX,
				relY: relY,
				vx: vx,
				vy: vy,
				ay: random(130, 210),
				size: size || random(1.2, 2.8),
				life: 0,
				maxLife: random(0.45, 0.9),
				opacity: opacity || random(0.55, 0.82),
				phase: random(0, Math.PI * 2)
			});
		}

		function brushVideoSnow(x, y, dx, dy, speed) {
			if (!avoidVideos || !snowActive || videoTracker.isFullscreen()) { return; }
			var rects = videoTracker.getRects();
			if (!rects.length) { return; }
			var brushR = Math.max(18, Math.min(36, 16 + speed * 0.35));
			var dirX = dx === 0 ? (Math.random() < 0.5 ? -1 : 1) : (dx > 0 ? 1 : -1);

			for (var v = 0; v < rects.length; v++) {
				var r = rects[v];
				var st = getVideoSnowState(r, false);
				if (!st) { continue; }

				// Effetto paletta: spazza via la neve sotto il cursore e la spinge/ammucchia davanti
				if (x >= r.left - brushR && x <= r.right + brushR && y >= r.top - st.maxH - 16 && y <= r.top + 20) {
					var n = st.bins.length;
					var binW = r.width / n;
					var sweepFactor = Math.min(1, 0.55 + speed * 0.03);
					var spawned = 0;

					for (var b = 0; b < n; b++) {
						if (st.bins[b] <= 0.04) { continue; }
						var bx = r.left + (b + 0.5) * binW;
						var dist = Math.abs(bx - x);
						if (dist > brushR) { continue; }
						var falloff = 1 - (dist / brushR);
						falloff = falloff * falloff;
						var cut = Math.min(st.bins[b], st.bins[b] * sweepFactor * falloff + 1.1 * falloff);
						if (cut <= 0.02) { continue; }

						st.bins[b] -= cut;
						// Accumula davanti alla direzione del mouse come una piccola paletta da neve
						var push1 = b + dirX * 2;
						var push2 = b + dirX * 3;
						if (push1 >= 0 && push1 < n) {
							st.bins[push1] = Math.min(st.maxH * 1.12, st.bins[push1] + cut * 0.36);
						}
						if (push2 >= 0 && push2 < n) {
							st.bins[push2] = Math.min(st.maxH * 1.08, st.bins[push2] + cut * 0.18);
						} else {
							spawnSideSlide(st, dirX < 0 ? 'left' : 'right', r, random(1.8, 3.2), random(0.55, 0.82), random(38, 68));
						}

						if (spawned < 4 && (cut > 0.22 || Math.random() < falloff * 0.75)) {
							spawned++;
							var pvx = Math.max(-105, Math.min(105, dx * 2.6)) + dirX * random(24, 58) + random(-12, 12);
							var pvy = Math.max(-80, Math.min(35, dy * 1.3)) - random(22, 52);
							spawnBrushPuff(
								st,
								bx - r.left,
								-Math.min(st.maxH, st.bins[b] + cut * 0.5) - random(0, 2),
								pvx,
								pvy,
								random(1.3, 2.9),
								random(0.52, 0.82)
							);
						}
					}
				}

				// Se il mouse sfiora fiocchi che stanno già scivolando ai lati, li accelera verso l'esterno
				if (st.slides.length && y >= r.top - 10 && y <= r.bottom + 14) {
					var nearL = Math.abs(x - r.left) < 22;
					var nearR = Math.abs(x - r.right) < 22;
					if (nearL || nearR) {
						for (var k = 0; k < st.slides.length; k++) {
							var sl = st.slides[k];
							var sx = sl.side === 'left' ? (r.left - sl.offset) : (r.right + sl.offset);
							var sy = r.top + sl.relY;
							if (Math.abs(sx - x) < 22 && Math.abs(sy - y) < 22) {
								sl.vy = Math.max(sl.vy, random(48, 86));
								sl.offset += random(2, 6);
							}
						}
					}
				}
			}
		}

		function getSurfaceSnowState(r, create) {
			var st = null;
			if (surfaceSnowMap) {
				st = surfaceSnowMap.get(r.el);
			} else {
				for (var i = 0; i < surfaceSnowList.length; i++) {
					if (surfaceSnowList[i].el === r.el) { st = surfaceSnowList[i]; break; }
				}
			}
			if (!st && create === false) { return null; }
			var targetBins = Math.max(6, Math.min(20, Math.round(r.width / 12)));
			var targetMaxH = Math.max(0, (r.kind === 'chat'
				? Math.min(5.2, Math.max(3.2, r.height * 0.10))
				: Math.min(4.2, Math.max(2.6, r.height * 0.11))) * accumScale);
			if (!st) {
				var bins = new Array(targetBins);
				for (var b = 0; b < targetBins; b++) { bins[b] = 0; }
				st = { el: r.el, bins: bins, brushes: [], opacity: 0, maxH: targetMaxH, kind: r.kind };
				if (surfaceSnowMap) { surfaceSnowMap.set(r.el, st); }
				else { surfaceSnowList.push(st); }
			} else if (st.bins.length !== targetBins) {
				var resized = new Array(targetBins);
				var oldLen = st.bins.length;
				for (var j = 0; j < targetBins; j++) {
					var oi = Math.min(oldLen - 1, Math.floor((j / targetBins) * oldLen));
					resized[j] = st.bins[oi];
				}
				st.bins = resized;
			}
			st.maxH = targetMaxH;
			st.kind = r.kind;
			return st;
		}

		function brushSurfaceSnow(x, y, dx, dy, speed) {
			if (!snowActive || (avoidVideos && videoTracker.isFullscreen())) { return; }
			var sRects = surfaceTracker.getRects();
			if (!sRects.length) { return; }
			var brushR = Math.max(16, Math.min(30, 14 + speed * 0.3));
			for (var v = 0; v < sRects.length; v++) {
				var r = sRects[v];
				if (x < r.left - brushR || x > r.right + brushR || y < r.top - brushR || y > r.top + brushR * 0.7) { continue; }
				var st = getSurfaceSnowState(r, false);
				if (!st) { continue; }
				var n = st.bins.length;
				for (var i = 0; i < n; i++) {
					var bx = r.left + ((i + 0.5) / n) * r.width;
					var distX = Math.abs(bx - x);
					if (distX > brushR || st.bins[i] < 0.2) { continue; }
					var falloff = 1 - (distX / brushR);
					var removed = Math.min(st.bins[i], st.bins[i] * Math.max(0.28, Math.min(0.85, falloff * 0.85)));
					st.bins[i] -= removed;
					if (removed > 0.2 && Math.random() < 0.55) {
						spawnBrushPuff(
							st,
							bx - r.left,
							-random(1, 3),
							dx * 2.1 + random(-34, 34),
							-random(14, 42) + dy * 0.35,
							random(1.0, 2.1),
							random(0.5, 0.82)
						);
					}
				}
			}
		}

		function syncBottomSnowBins(w) {
			var target = Math.max(24, Math.min(84, Math.round(w / 22)));
			if (bottomSnow.bins.length === target) { return; }
			if (!bottomSnow.bins.length) {
				var arr = new Array(target);
				for (var i = 0; i < target; i++) { arr[i] = 0; }
				bottomSnow.bins = arr;
				return;
			}
			var resized = new Array(target);
			var oldLen = bottomSnow.bins.length;
			for (var j = 0; j < target; j++) {
				resized[j] = bottomSnow.bins[Math.min(oldLen - 1, Math.floor((j / target) * oldLen))];
			}
			bottomSnow.bins = resized;
		}

		function addBottomSnowDeposit(x, amount) {
			syncBottomSnowBins(width);
			var n = bottomSnow.bins.length;
			var idx = Math.max(0, Math.min(n - 1, Math.floor((x / Math.max(1, width)) * n)));
			bottomSnow.bins[idx] = Math.min(bottomSnow.maxH, bottomSnow.bins[idx] + amount);
			if (idx > 0) { bottomSnow.bins[idx - 1] = Math.min(bottomSnow.maxH, bottomSnow.bins[idx - 1] + amount * 0.52); }
			if (idx < n - 1) { bottomSnow.bins[idx + 1] = Math.min(bottomSnow.maxH, bottomSnow.bins[idx + 1] + amount * 0.52); }
			if (idx > 1) { bottomSnow.bins[idx - 2] = Math.min(bottomSnow.maxH, bottomSnow.bins[idx - 2] + amount * 0.18); }
			if (idx < n - 2) { bottomSnow.bins[idx + 2] = Math.min(bottomSnow.maxH, bottomSnow.bins[idx + 2] + amount * 0.18); }
		}

		function brushBottomSnow(x, y, dx, dy, speed) {
			if (!mouseFx || !snowActive || (avoidVideos && videoTracker.isFullscreen())) { return; }
			if (y < height - 30 || !bottomSnow.bins.length) { return; }
			var brushR = Math.max(20, Math.min(44, 18 + speed * 0.35));
			var n = bottomSnow.bins.length;
			for (var i = 0; i < n; i++) {
				var bx = ((i + 0.5) / n) * width;
				var distX = Math.abs(bx - x);
				if (distX > brushR || bottomSnow.bins[i] < 0.25) { continue; }
				var falloff = 1 - (distX / brushR);
				var removed = Math.min(bottomSnow.bins[i], bottomSnow.bins[i] * Math.max(0.3, Math.min(0.88, falloff * 0.88)));
				bottomSnow.bins[i] -= removed;
				if (removed > 0.25 && Math.random() < 0.6) {
					spawnBrushPuff(
						bottomSnow,
						bx,
						-random(1, 3),
						dx * 2.2 + random(-36, 36),
						-random(18, 48) + dy * 0.3,
						random(1.1, 2.3),
						random(0.52, 0.82)
					);
				}
			}
		}

		function releaseCursorSnow(dx, dy) {
			if (!ptrState.capGrains.length) { ptrState.capH = 0; return; }
			for (var i = 0; i < ptrState.capGrains.length; i++) {
				var g = ptrState.capGrains[i];
				if (ptrState.capDrops.length >= 36) { break; }
				var side = g.ox < -0.4 ? -1 : (g.ox > 0.4 ? 1 : (Math.random() < 0.5 ? -1 : 1));
				ptrState.capDrops.push({
					x: ptrState.x + g.ox,
					y: ptrState.y + g.oy,
					vx: Math.max(-110, Math.min(110, dx * 2.1)) + side * random(10, 26) + random(-10, 10),
					vy: Math.max(-45, Math.min(35, dy * 1.1)) + random(4, 22),
					ay: random(120, 200),
					size: g.r,
					opacity: g.opacity,
					life: 0,
					maxLife: random(0.45, 0.85)
				});
			}
			ptrState.capGrains.length = 0;
			ptrState.capH = 0;
		}

		function onPointerMove(e) {
			if (!mouseFx || !snowActive || snowMouseMode === 'none') {
				if (ptrState.capH > 0.35) { releaseCursorSnow(0, 0); }
				ptrState.active = false;
				ptrState.vx = 0;
				ptrState.vy = 0;
				return;
			}
			var cx = e.clientX, cy = e.clientY;
			if (typeof cx !== 'number' || typeof cy !== 'number') { return; }
			var nowTs = Date.now();
			if (!ptrState.active || nowTs - ptrState.ts > 220) {
				var staleDx = ptrState.active ? (cx - ptrState.x) : 0;
				var staleDy = ptrState.active ? (cy - ptrState.y) : 0;
				if (ptrState.active && ptrState.capH > 0.35 && (staleDx * staleDx + staleDy * staleDy >= 9)) {
					releaseCursorSnow(Math.max(-30, Math.min(30, staleDx)), Math.max(-20, Math.min(20, staleDy)));
				}
				ptrState.x = cx;
				ptrState.y = cy;
				ptrState.ts = nowTs;
				ptrState.moveTs = nowTs;
				ptrState.vx = Math.max(-160, Math.min(160, staleDx * 3));
				ptrState.vy = Math.max(-160, Math.min(160, staleDy * 3));
				ptrState.active = true;
				if (snowMouseMode === 'repel' || snowMouseMode === 'shatter' || snowMouseMode === 'burst') {
					var sDist = Math.max(6, Math.sqrt(staleDx * staleDx + staleDy * staleDy));
					if (avoidVideos) { brushVideoSnow(cx, cy, staleDx, staleDy, sDist); }
					brushSurfaceSnow(cx, cy, staleDx, staleDy, sDist);
					brushBottomSnow(cx, cy, staleDx, staleDy, sDist);
				}
				return;
			}
			var dx = cx - ptrState.x;
			var dy = cy - ptrState.y;
			var dtMs = Math.max(10, nowTs - ptrState.ts);
			var dist = Math.sqrt(dx * dx + dy * dy);
			ptrState.x = cx;
			ptrState.y = cy;
			ptrState.ts = nowTs;
			ptrState.vx = Math.max(-220, Math.min(220, (dx / dtMs) * 1000 * 0.25));
			ptrState.vy = Math.max(-220, Math.min(220, (dy / dtMs) * 1000 * 0.25));
			if (dist >= 2) {
				ptrState.moveTs = nowTs;
				if (ptrState.capH > 0.35 && dist >= 3) {
					releaseCursorSnow(dx, dy);
				}
			}
			if (snowMouseMode === 'shatter' && dist >= 2 && nowTs - lastSparkleTs >= 42) {
				lastSparkleTs = nowTs;
				shatterFlakesAt(cx, cy, 34, 0, 0.72, true);
			} else if (snowMouseMode === 'sparkle' && dist >= 3 && nowTs - lastSparkleTs >= 36) {
				lastSparkleTs = nowTs;
				spawnDustBurst(cx, cy, 2, 0.55, true);
			}
			if (snowMouseMode === 'repel' || snowMouseMode === 'shatter' || snowMouseMode === 'burst') {
				if (avoidVideos && dist >= 1) {
					brushVideoSnow(cx, cy, dx, dy, dist);
				}
				if (dist >= 1) {
					brushSurfaceSnow(cx, cy, dx, dy, dist);
					brushBottomSnow(cx, cy, dx, dy, dist);
				}
			}
		}
		function onPointerDownSnow(e) {
			if (!mouseFx || !mouseClickFx || !snowActive || (snowMouseMode !== 'shatter' && snowMouseMode !== 'burst') || (avoidVideos && videoTracker.isFullscreen())) { return; }
			if (e.target && e.target.closest && e.target.closest('a,button,input,select,textarea,label,[role="button"]')) { return; }
			var cx = e.clientX, cy = e.clientY;
			if (typeof cx !== 'number' || typeof cy !== 'number') { return; }
			if (snowMouseMode === 'shatter') {
				shatterFlakesAt(cx, cy, 80, 10, 0.85, true, true);
			} else if (snowMouseMode === 'burst') {
				var br = 125, br2 = br * br, burstHits = 0;
				for (var bi = 0; bi < flakes.length; bi++) {
					var fl = flakes[bi];
					if (fl.stopped || fl.fastFall) { continue; }
					var bx = fl.x - cx, by = fl.y - cy, bd2 = bx * bx + by * by;
					if (bd2 < br2) {
						var bd = Math.sqrt(bd2) || 1;
						var bf = 1 - bd / br;
						fl.vx += (bx / bd) * 58 * bf;
						fl.vy += (by / bd) * 28 * bf;
						burstHits++;
					}
				}
				if (burstHits > 0) {
					spawnDustBurst(cx, cy, Math.min(6, burstHits), 0.75, false, true);
				}
			}
		}
		function onPointerReset() {
			if (ptrState.capH > 0.35) { releaseCursorSnow(0, 0); }
			ptrState.active = false;
			ptrState.vx = 0;
			ptrState.vy = 0;
		}
		window.addEventListener('pointermove', onPointerMove, { passive: true });
		window.addEventListener('pointerdown', onPointerDownSnow, { passive: true });
		window.addEventListener('pointerleave', onPointerReset, { passive: true });
		window.addEventListener('blur', onPointerReset, { passive: true });

		function traceRoundedVideoRectCCW(x, y, w, h, rad) {
			// Percorso antiorario per ritagliare correttamente anche video sovrapposti con fill rule nonzero
			var rr = Math.max(0, Math.min(rad || 0, w / 2, h / 2));
			ctx.moveTo(x + rr, y);
			if (rr > 0) { ctx.quadraticCurveTo(x, y, x, y + rr); }
			ctx.lineTo(x, y + h - rr);
			if (rr > 0) { ctx.quadraticCurveTo(x, y + h, x + rr, y + h); }
			ctx.lineTo(x + w - rr, y + h);
			if (rr > 0) { ctx.quadraticCurveTo(x + w, y + h, x + w, y + h - rr); }
			ctx.lineTo(x + w, y + rr);
			if (rr > 0) { ctx.quadraticCurveTo(x + w, y, x + w - rr, y); }
			ctx.lineTo(x + rr, y);
			ctx.closePath();
		}

		function drawVideoSnow(rects, dt, isFullscreen) {
			if (!rects.length || isFullscreen) { return; }
			var band = edgeBandPx(width, edgeRatio);

			for (var v = 0; v < rects.length; v++) {
				var r = rects[v];
				var st = getVideoSnowState(r);

				// Fade morbido quando si attiva/disattiva l'opzione o si ferma la neve
				var targetOpacity = (avoidVideos && snowActive && accumScale > 0) ? 1 : 0;
				var fadeRate = (avoidVideos && snowActive && accumScale > 0) ? 2.4 : 1.7;
				st.opacity += (targetOpacity - st.opacity) * Math.min(1, dt * fadeRate);
				if (st.opacity < 0.01 && targetOpacity === 0) {
					st.opacity = 0;
					st.slides.length = 0;
					st.brushes.length = 0;
					for (var clr = 0; clr < st.bins.length; clr++) { st.bins[clr] *= 0.85; }
					continue;
				}

				var n = st.bins.length;
				var totalH = 0;

				// Diffusione morbida, scioglimento naturale rapido e scivolamento verso i bordi
				if (avoidVideos && snowActive) {
					var nextBins = st.bins.slice();
					for (var b = 0; b < n; b++) {
						var cur = st.bins[b];
						if (b > 0 && cur > st.bins[b - 1] + 0.3) {
							var flowL = (cur - st.bins[b - 1]) * dt * 1.05;
							nextBins[b] -= flowL;
							nextBins[b - 1] += flowL;
						}
						if (b < n - 1 && cur > st.bins[b + 1] + 0.3) {
							var flowR = (cur - st.bins[b + 1]) * dt * 1.05;
							nextBins[b] -= flowR;
							nextBins[b + 1] += flowR;
						}
						// Spinta verso il lato più vicino quando il velo cresce
						if (cur > st.maxH * 0.48) {
							var edgeDir = (b < n / 2) ? -1 : 1;
							var targetIdx = b + edgeDir;
							var shedAmt = (cur - st.maxH * 0.4) * dt * 0.72;
							nextBins[b] = Math.max(0, nextBins[b] - shedAmt);
							if (targetIdx >= 0 && targetIdx < n) {
								nextBins[targetIdx] = Math.min(st.maxH, nextBins[targetIdx] + shedAmt * 0.8);
							}
						}
						// Dissolvenza naturale: scioglie in fretta gli eccessi ma lascia un leggero velo minimo
						var keepFloor = Math.min(1.9 * accumScale, st.maxH * 0.38);
						if (nextBins[b] > keepFloor) {
							nextBins[b] = keepFloor + Math.max(0, (nextBins[b] - keepFloor) * (1 - dt * 0.30) - dt * 0.22);
						} else if (nextBins[b] > 0) {
							nextBins[b] = Math.max(0, nextBins[b] * (1 - dt * 0.025));
						}
					}
					for (var u = 0; u < n; u++) {
						st.bins[u] = Math.max(0, Math.min(st.maxH * 1.15, nextBins[u]));
						totalH += st.bins[u];
					}

					// Quando il cumulo vicino ai bordi è maturo, fa scivolare giù pochi fiocchi radi lungo i lati
					st.shedTimer -= dt;
					var leftMass = st.bins[0] + st.bins[1];
					var rightMass = st.bins[n - 1] + st.bins[n - 2];
					if (st.shedTimer <= 0 && (leftMass > 1.8 || rightMass > 1.8 || totalH > n * 2.1)) {
						st.shedTimer = random(1.2, 2.6) / Math.max(0.55, speedMultiplier * 0.85);
						if (leftMass > 1.7 && (!edgesOnly || r.left <= band + 10)) {
							st.bins[0] = Math.max(0, st.bins[0] - 0.55);
							st.bins[1] = Math.max(0, st.bins[1] - 0.25);
							spawnSideSlide(st, 'left', r, random(1.4, 2.8), random(0.44, 0.72));
						}
						if (rightMass > 1.7 && (!edgesOnly || r.right >= width - band - 10)) {
							st.bins[n - 1] = Math.max(0, st.bins[n - 1] - 0.55);
							st.bins[n - 2] = Math.max(0, st.bins[n - 2] - 0.25);
							spawnSideSlide(st, 'right', r, random(1.4, 2.8), random(0.44, 0.72));
						}
					}
				} else {
					for (var m = 0; m < n; m++) {
						st.bins[m] = Math.max(0, st.bins[m] - dt * 2.8);
						totalH += st.bins[m];
					}
				}

				// Disegna il leggero velo di accumulo lungo il tratto piatto superiore (senza sporgere sugli angoli arrotondati)
				if (totalH > 0.35) {
					var rad = Math.min(r.radius || 0, Math.min(20, r.width * 0.12));
					var cornerInset = Math.max(3, rad * 0.92);
					var startX = r.left + cornerInset;
					var endX = r.right - cornerInset;
					var spanW = endX - startX;
					if (spanW > 14) {
						var pts = [];
						var maxCurH = 0;
						for (var p = 0; p < n; p++) {
							var frac = (p + 0.5) / n;
							var px = startX + frac * spanW;
							var edgeDist = Math.min(frac, 1 - frac);
							var taper = edgeDist < 0.14 ? Math.sin((edgeDist / 0.14) * Math.PI * 0.5) : 1;
							var pyH = st.bins[p] * taper;
							if (pyH > maxCurH) { maxCurH = pyH; }
							pts.push({ x: px, y: r.top - pyH });
						}

						var capAlpha = st.opacity * Math.min(1, maxCurH / 2.2);
						if (capAlpha > 0.02) {
							ctx.save();
							if (edgesOnly) {
								ctx.beginPath();
								ctx.rect(0, 0, band, height);
								ctx.rect(width - band, 0, band, height);
								ctx.clip();
							}
							ctx.globalAlpha = capAlpha;
							ctx.beginPath();
							ctx.moveTo(startX, r.top + 0.4);
							for (var s = 0; s < pts.length; s++) {
								if (s < pts.length - 1) {
									var mx = (pts[s].x + pts[s + 1].x) * 0.5;
									var my = (pts[s].y + pts[s + 1].y) * 0.5;
									ctx.quadraticCurveTo(pts[s].x, pts[s].y, mx, my);
								} else {
									ctx.quadraticCurveTo(pts[s].x, pts[s].y, endX, r.top + 0.4);
								}
							}
							ctx.lineTo(startX, r.top + 0.4);
							ctx.closePath();

							var vPal = getSnowPalette();
							var grad = ctx.createLinearGradient(0, r.top - Math.max(3, maxCurH), 0, r.top + 1);
							grad.addColorStop(0, 'rgba(' + vPal.capTop + ',' + (0.82 * vPal.alphaMul).toFixed(2) + ')');
							grad.addColorStop(0.65, 'rgba(' + vPal.capMid + ',' + (0.72 * vPal.alphaMul).toFixed(2) + ')');
							grad.addColorStop(1, 'rgba(' + vPal.capBot + ',' + (0.52 * vPal.alphaMul).toFixed(2) + ')');
							ctx.fillStyle = grad;
							ctx.fill();

							ctx.strokeStyle = 'rgba(' + vPal.capStroke + ',' + (0.24 * vPal.alphaMul).toFixed(2) + ')';
							ctx.lineWidth = 0.65;
							ctx.stroke();
							ctx.restore();
						}
					}
				}

				// Aggiorna e disegna i fiocchi che scivolano lungo i lati esterni (ritagliati fuori da ogni video)
				if (st.slides.length) {
					ctx.save();
					ctx.beginPath();
					ctx.rect(0, 0, width, height);
					for (var scr = 0; scr < rects.length; scr++) {
						var scv = rects[scr];
						traceRoundedVideoRectCCW(scv.left, scv.top, scv.width, scv.height, scv.radius);
					}
					ctx.clip('nonzero');
					ctx.globalAlpha = st.opacity;
					for (var k = st.slides.length - 1; k >= 0; k--) {
						var sl = st.slides[k];
						sl.relY += sl.vy * dt;
						sl.phase += dt * 2.6;
						var sy = r.top + sl.relY;
						if (sl.relY > r.height + 10 || sy > height + 10) {
							st.slides.splice(k, 1);
							continue;
						}
						var fadeStart = sl.relY < 16 ? Math.max(0.2, sl.relY / 16) : 1;
						var fadeEnd = sl.relY > r.height - 28 ? Math.max(0, (r.height + 10 - sl.relY) / 38) : 1;
						var fade = fadeStart * fadeEnd;
						var sway = Math.sin(sl.phase) * (sl.swayAmp || 1.8);
						var sx = sl.side === 'left'
							? (r.left - sl.offset + sway)
							: (r.right + sl.offset + sway);

						ctx.beginPath();
						ctx.arc(sx, sy, sl.size, 0, Math.PI * 2);
						ctx.fillStyle = 'rgba(' + getSnowPalette().puff + ',' + (sl.opacity * fade * getSnowPalette().alphaMul) + ')';
						ctx.fill();
					}
					ctx.restore();
				}

				// Aggiorna e disegna gli spruzzi di neve spazzati via col mouse (fuori dall'area interna del video)
				if (st.brushes.length) {
					ctx.save();
					ctx.beginPath();
					ctx.rect(0, 0, width, height);
					for (var bcr = 0; bcr < rects.length; bcr++) {
						var bcv = rects[bcr];
						traceRoundedVideoRectCCW(bcv.left + 1, bcv.top + 1, Math.max(0, bcv.width - 2), Math.max(0, bcv.height - 2), bcv.radius);
					}
					ctx.clip('nonzero');
					ctx.globalAlpha = st.opacity;
					for (var bi = st.brushes.length - 1; bi >= 0; bi--) {
						var bp = st.brushes[bi];
						bp.life += dt;
						if (bp.life >= bp.maxLife) {
							st.brushes.splice(bi, 1);
							continue;
						}
						bp.vx *= (1 - dt * 1.6);
						bp.vy += bp.ay * dt;
						bp.phase += dt * 7;
						bp.relX += (bp.vx + Math.sin(bp.phase) * 8) * dt;
						bp.relY += bp.vy * dt;
						var lifeFade = 1 - (bp.life / bp.maxLife);
						var bpx = r.left + bp.relX;
						var bpy = r.top + bp.relY;
						ctx.beginPath();
						ctx.arc(bpx, bpy, Math.max(0.6, bp.size * (0.55 + 0.45 * lifeFade)), 0, Math.PI * 2);
						ctx.fillStyle = 'rgba(' + getSnowPalette().puff + ',' + (bp.opacity * lifeFade * getSnowPalette().alphaMul) + ')';
						ctx.fill();
					}
					ctx.restore();
				}
			}
		}

		function animate(ts) {
			if (!lastFrameTs) { lastFrameTs = ts || 0; }
			var dt = ts ? Math.min(0.05, Math.max(0.008, (ts - lastFrameTs) / 1000)) : 0.016;
			lastFrameTs = ts || lastFrameTs;

			// Mantiene le coordinate del canvas allineate al viewport reale (es. comparsa/scomparsa scrollbar)
			var curCw = canvas.clientWidth || document.documentElement.clientWidth || window.innerWidth;
			var curCh = canvas.clientHeight || document.documentElement.clientHeight || window.innerHeight;
			if (Math.abs(curCw - width) > 0.5 || Math.abs(curCh - height) > 0.5) {
				syncCanvasSize();
			}

			ctx.clearRect(0, 0, width, height);
			var band = edgeBandPx(width, edgeRatio);
			var nowMs = Date.now();
			var isFs = avoidVideos && videoTracker.isFullscreen();
			var needVideoRects = avoidVideos || (nowMs < videoSnowFadeUntil);
			var vRects = needVideoRects ? videoTracker.getRects() : [];
			var sRects = isFs ? [] : surfaceTracker.getRects();
			var activeCount = 0;
			var hasStopped = false;
			for (var a = 0; a < flakes.length; a++) {
				if (!flakes[a].stopped) { activeCount++; }
			}

			var pal = getSnowPalette();
			var wakeActive = mouseFx && snowActive && snowMouseMode !== 'none' && ptrState.active && !isFs;
			var cursorIdleMs = ptrState.active ? (nowMs - ptrState.moveTs) : 0;
			var cursorOverVideo = false;
			if (avoidVideos && ptrState.active && vRects.length) {
				for (var cvIdx = 0; cvIdx < vRects.length; cvIdx++) {
					var cvr = vRects[cvIdx];
					if (ptrState.x >= cvr.left - 4 && ptrState.x <= cvr.right + 4 && ptrState.y >= cvr.top - 4 && ptrState.y <= cvr.bottom + 4) {
						cursorOverVideo = true;
						break;
					}
				}
			}
			// La neve sul cursore si accumula SOLO in modalità repel quando un fiocco tocca la punta
			var canCapCursor = mouseFx && snowActive && snowMouseMode === 'repel' && ptrState.active && !isFs && !cursorOverVideo && cursorIdleMs > 180;
			if ((!mouseFx || !snowActive || snowMouseMode !== 'repel' || cursorOverVideo) && ptrState.capGrains.length) {
				releaseCursorSnow(0, 0);
			}

			// Aggiorna posizione dei fiocchi e interazione con mouse e bordo superiore dei video
			for (var i = 0; i < flakes.length; i++) {
				var flake = flakes[i];
				if (flake.stopped) { hasStopped = true; continue; }

				var prevY = flake.y;
				var offsetX = Math.sin(flake.angle) * flake.swing;
				var yoyoFactor = flake.yoyo;
				var speedFactor = (flake.fastFall ? 5 : 1) * speedMultiplier;

				// Interazione mouse sui fiocchi che cadono secondo la modalità scelta dall'admin
				if (wakeActive && !flake.fastFall) {
					var mdx = flake.x - ptrState.x;
					var mdy = flake.y - ptrState.y;
					var md2 = mdx * mdx + mdy * mdy;
					var isMoving = (Math.abs(ptrState.vx) > 4 || Math.abs(ptrState.vy) > 4);
					if (snowMouseMode === 'repel' && isMoving && md2 < 72 * 72) {
						var md = Math.sqrt(md2) || 1;
						var mfall = 1 - (md / 72);
						flake.vx += ((mdx / md) * 140 + ptrState.vx * 0.9) * mfall * dt * 6;
						flake.vy += ((mdy / md) * 90 + ptrState.vy * 0.7) * mfall * dt * 5;
					} else if (snowMouseMode === 'attract' && md2 < 145 * 145 && md2 > 16) {
						var amd = Math.sqrt(md2) || 1;
						var afall = 1 - (amd / 145);
						var pullX = (-mdx / amd) * 95 - (mdy / amd) * 62;
						var pullY = (-mdy / amd) * 95 + (mdx / amd) * 62;
						flake.vx += pullX * afall * dt * 4.2;
						flake.vy += pullY * afall * dt * 4.2;
					} else if (snowMouseMode === 'burst' && isMoving && md2 < 58 * 58) {
						var bmd = Math.sqrt(md2) || 1;
						var bfall = 1 - (bmd / 58);
						flake.vx += ((mdx / bmd) * 70 + ptrState.vx * 0.5) * bfall * dt * 4;
						flake.vy += ((mdy / bmd) * 45 + ptrState.vy * 0.4) * bfall * dt * 3.5;
					} else if (snowMouseMode === 'sparkle' && isMoving && md2 < 68 * 68) {
						var smd = Math.sqrt(md2) || 1;
						var sfall = 1 - (smd / 68);
						flake.vx += ((mdx / smd) * 55 + ptrState.vx * 0.35) * sfall * dt * 3;
						flake.vy += ((mdy / smd) * 35 + ptrState.vy * 0.25) * sfall * dt * 2.5;
						flake.glowUntil = nowMs + 420;
					}
				}
				if (flake.vx || flake.vy) {
					flake.x += flake.vx * dt;
					flake.y += flake.vy * dt;
					var damp = Math.max(0, 1 - dt * 3.2);
					flake.vx *= damp;
					flake.vy *= damp;
					if (Math.abs(flake.vx) < 0.5) { flake.vx = 0; }
					if (Math.abs(flake.vy) < 0.5) { flake.vy = 0; }
				}

				flake.x += offsetX * 0.05;
				if (edgesOnly && !flake.centerExit) {
					if (flake.side === 'left') {
						if (flake.x > band) { flake.x = band; }
						if (flake.x < 0) { flake.x = 0; }
					} else {
						if (flake.x < width - band) { flake.x = width - band; }
						if (flake.x > width) { flake.x = width; }
					}
				}
				flake.y += flake.speed * yoyoFactor * speedFactor;
				flake.angle += 0.01;

				// Accumulo organico solo quando un fiocco tocca fisicamente la punta del cursore
				if (canCapCursor && !flake.fastFall && Math.abs(flake.x - ptrState.x) < 10 && prevY <= ptrState.y + 3 && flake.y >= ptrState.y - 4) {
					var hitOx = Math.max(-5.5, Math.min(5.5, flake.x - ptrState.x));
					var sideDir = hitOx < -0.3 ? -1 : (hitOx > 0.3 ? 1 : (Math.random() < 0.5 ? -1 : 1));
					var gSize = Math.max(1.1, Math.min(2.5, flake.radius * 0.62));
					if (ptrState.capGrains.length >= ptrState.capMax) {
						var oldest = ptrState.capGrains.shift();
						if (oldest && ptrState.capDrops.length < 36) {
							var oSide = oldest.ox < 0 ? -1 : 1;
							ptrState.capDrops.push({
								x: ptrState.x + oldest.ox,
								y: ptrState.y + oldest.oy,
								vx: oSide * random(18, 36),
								vy: random(10, 26),
								ay: random(95, 155),
								size: oldest.r,
								opacity: oldest.opacity,
								life: 0,
								maxLife: random(0.45, 0.85)
							});
						}
					}
					ptrState.capGrains.push({
						ox: hitOx,
						oy: random(-1.4, 0.8) + Math.abs(hitOx) * 0.28,
						r: gSize,
						opacity: Math.min(0.9, Math.max(0.62, flake.opacity + 0.32)),
						side: sideDir,
						life: 0,
						slideAt: random(0.45, 1.05)
					});
					ptrState.capH = ptrState.capGrains.length;
					flake.y = -flake.radius - random(0, 10);
					flake.allowVideo = false;
					flake.vx = 0;
					flake.vy = 0;
					flake.x = edgesOnly ? pickXInBand(width, edgeRatio, pickEdgeSide()) : Math.random() * width;
					continue;
				}

				if (flake.allowVideo) {
					if (!avoidVideos || !vRects.length || !isFlakeOverVideo(flake.x, flake.y, flake.radius + 1, vRects)) {
						flake.allowVideo = false;
					}
				}

				// Collisione col bordo superiore del video: accumulo + scivolamento dai lati
				if (avoidVideos && !isFs && snowActive && !flake.fastFall && !flake.allowVideo && vRects.length && flake.y >= 0) {
					for (var vr = 0; vr < vRects.length; vr++) {
						var r = vRects[vr];
						if (
							prevY <= r.top + 6 &&
							flake.y >= r.top - flake.radius - 2 &&
							flake.x >= r.left - 2 &&
							flake.x <= r.right + 2
						) {
							var st = getVideoSnowState(r);
							if (accumScale > 0) {
								var dep = Math.max(0.38, Math.min(0.95, flake.radius * 0.24 + 0.22)) * Math.max(0.5, accumScale);
								addSnowDeposit(st, r, flake.x, dep);
							}

							// Ogni tanto fa scivolare giù un fiocco dal lato più vicino (senza affollare il bordo)
							var goLeft = (flake.x - r.left) < (r.right - flake.x);
							if (Math.random() < 0.08) {
								var side = goLeft ? 'left' : 'right';
								if (!edgesOnly || (side === 'left' ? r.left <= band + 10 : r.right >= width - band - 10)) {
									spawnSideSlide(st, side, r, Math.max(1.4, Math.min(2.8, flake.radius * 0.8 + 0.5)), Math.min(0.76, flake.opacity + 0.25));
								}
							}
							// Riavvia il fiocco dolcemente sopra lo schermo
							flake.y = -flake.radius - random(0, 12);
							flake.centerExit = false;
							if (edgesOnly) {
								flake.side = pickEdgeSide();
								flake.x = pickXInBand(width, edgeRatio, flake.side);
							} else {
								flake.x = Math.random() * width;
							}
							break;
						}
					}
				}

				// Leggero appoggio sui bordi superiori di bottoni e widget live chat
				if (!isFs && snowActive && !flake.fastFall && !flake.allowVideo && sRects.length && flake.y >= 0) {
					for (var sr = 0; sr < sRects.length; sr++) {
						var srf = sRects[sr];
						if (
							prevY <= srf.top + 5 &&
							flake.y >= srf.top - flake.radius - 1 &&
							flake.x >= srf.left + 2 &&
							flake.x <= srf.right - 2
						) {
							var sst = getSurfaceSnowState(srf);
							var sIdx = Math.max(0, Math.min(sst.bins.length - 1, Math.floor(((flake.x - srf.left) / Math.max(1, srf.width)) * sst.bins.length)));
							var catchChance = srf.kind === 'chat' ? 0.72 : 0.42;
							if (accumScale > 0 && sst.bins[sIdx] < sst.maxH * 0.94 && Math.random() < catchChance) {
								addSnowDeposit(sst, srf, flake.x, Math.max(0.32, Math.min(0.75, flake.radius * 0.22 + 0.18)) * Math.max(0.5, accumScale));
								flake.y = -flake.radius - random(0, 12);
								flake.centerExit = false;
								if (edgesOnly) {
									flake.side = pickEdgeSide();
									flake.x = pickXInBand(width, edgeRatio, flake.side);
								} else {
									flake.x = Math.random() * width;
								}
							}
							break;
						}
					}
				}

				if (flake.y > height) {
					if (accumScale > 0 && !isFs && snowActive && !flake.fastFall) {
						addBottomSnowDeposit(flake.x, Math.max(0.26, Math.min(0.62, flake.radius * 0.20 + 0.12)) * Math.max(0.5, accumScale));
					}
					if (snowActive && activeCount <= currentSnowCount) {
						flake.y = -flake.radius;
						flake.centerExit = false;
						flake.allowVideo = false;
						flake.fastFall = false;
						if (edgesOnly) {
							flake.side = pickEdgeSide();
							flake.x = pickXInBand(width, edgeRatio, flake.side);
						} else if (nowMs < fillCenterUntil && width > band * 2 && Math.random() < 0.75) {
							flake.x = random(band, width - band);
						} else {
							flake.x = Math.random() * width;
						}
					} else {
						flake.y = height;
						flake.stopped = true;
						activeCount--;
						hasStopped = true;
					}
				}
			}

			// Disegna i fiocchi che cadono escludendo l'area interna dei video (clipping nonzero antiorario).
			// Quelli già sopra un video quando l'opzione viene attivata completano la discesa senza sparire.
			if (!isFs) {
				var hasAllowedVideoFlake = false;
				var clipVideos = avoidVideos && vRects.length;
				ctx.save();
				if (clipVideos) {
					ctx.beginPath();
					ctx.rect(0, 0, width, height);
					for (var cr = 0; cr < vRects.length; cr++) {
						var cv = vRects[cr];
						traceRoundedVideoRectCCW(cv.left + 1, cv.top + 1, Math.max(0, cv.width - 2), Math.max(0, cv.height - 2), cv.radius);
					}
					ctx.clip('nonzero');
				}
				for (var d = 0; d < flakes.length; d++) {
					var df = flakes[d];
					if (df.stopped) { continue; }
					if (clipVideos && df.allowVideo) { hasAllowedVideoFlake = true; continue; }
					var dfOp = df.opacity * pal.flakeAlpha;
					if (df.glowUntil && nowMs < df.glowUntil) {
						dfOp = Math.min(0.95, dfOp * 1.85);
					}
					ctx.beginPath();
					ctx.arc(df.x, df.y, df.radius, 0, Math.PI * 2);
					ctx.fillStyle = 'rgba(' + pal.flake + ',' + dfOp + ')';
					ctx.fill();
				}
				ctx.restore();
				if (hasAllowedVideoFlake) {
					for (var da = 0; da < flakes.length; da++) {
						var daf = flakes[da];
						if (daf.stopped || !daf.allowVideo) { continue; }
						ctx.beginPath();
						ctx.arc(daf.x, daf.y, daf.radius, 0, Math.PI * 2);
						ctx.fillStyle = 'rgba(' + pal.flake + ',' + (daf.opacity * pal.flakeAlpha) + ')';
						ctx.fill();
					}
				}
				if (dustParticles.length) {
					ctx.save();
					if (clipVideos) {
						ctx.beginPath();
						ctx.rect(0, 0, width, height);
						for (var dcr = 0; dcr < vRects.length; dcr++) {
							var dcv = vRects[dcr];
							traceRoundedVideoRectCCW(dcv.left + 1, dcv.top + 1, Math.max(0, dcv.width - 2), Math.max(0, dcv.height - 2), dcv.radius);
						}
						ctx.clip('nonzero');
					}
					for (var pIdx = dustParticles.length - 1; pIdx >= 0; pIdx--) {
						var dpst = dustParticles[pIdx];
						dpst.life += dt;
						if (dpst.life >= dpst.maxLife) { dustParticles.splice(pIdx, 1); continue; }
						dpst.vx *= (1 - dt * (dpst.gentle ? 1.15 : 2.1));
						dpst.vy += dpst.ay * dt;
						dpst.phase += dt * (dpst.gentle ? 4.2 : 11);
						dpst.x += dpst.vx * dt;
						dpst.y += dpst.vy * dt;
						var dpLife = 1 - (dpst.life / dpst.maxLife);
						var twinkle = dpst.sparkle ? (0.55 + 0.45 * Math.sin(dpst.phase)) : 1;
						var dpAlpha = dpst.opacity * dpLife * twinkle * pal.alphaMul;
						ctx.beginPath();
						ctx.arc(dpst.x, dpst.y, Math.max(0.45, dpst.r * (0.4 + 0.6 * dpLife)), 0, Math.PI * 2);
						ctx.fillStyle = 'rgba(' + (dpst.alt ? pal.dustAlt : pal.dust) + ',' + dpAlpha + ')';
						ctx.fill();
					}
					ctx.restore();
				}
			}

			// Disegna gli accumuli sopra il video e i fiocchi che scivolano dai lati
			if (needVideoRects && vRects.length) {
				drawVideoSnow(vRects, dt, isFs);
			}

			// Disegna il leggero velo di neve su bottoni e widget live chat
			if (!isFs && sRects.length) {
				var sBand = edgeBandPx(width, edgeRatio);
				for (var sv = 0; sv < sRects.length; sv++) {
					var srct = sRects[sv];
					var sstate = getSurfaceSnowState(srct, false);
					if (!sstate) { continue; }
					var sTargetOp = (snowActive && accumScale > 0) ? 1 : 0;
					sstate.opacity += (sTargetOp - sstate.opacity) * Math.min(1, dt * ((snowActive && accumScale > 0) ? 2.4 : 2.0));
					if (sstate.opacity < 0.01 && sTargetOp === 0) {
						sstate.opacity = 0;
						sstate.brushes.length = 0;
						for (var sclr = 0; sclr < sstate.bins.length; sclr++) { sstate.bins[sclr] = 0; }
						continue;
					}
					var sn = sstate.bins.length;
					var sTotalH = 0;
					var sKeepFloor = (srct.kind === 'chat' ? Math.min(1.4 * accumScale, sstate.maxH * 0.38) : Math.min(1.15 * accumScale, sstate.maxH * 0.32));
					for (var sb = 0; sb < sn; sb++) {
						if (snowActive) {
							if (sstate.bins[sb] > sKeepFloor) {
								sstate.bins[sb] = sKeepFloor + Math.max(0, (sstate.bins[sb] - sKeepFloor) * (1 - dt * 0.25) - dt * 0.14);
							} else {
								sstate.bins[sb] = Math.max(0, sstate.bins[sb] * (1 - dt * 0.02));
							}
						} else {
							sstate.bins[sb] = Math.max(0, sstate.bins[sb] - dt * 2.5);
						}
						sTotalH += sstate.bins[sb];
					}
					if (sTotalH > 0.2) {
						var sRad = srct.radius || 0;
						var isRound = sRad >= srct.height * 0.38 && srct.width <= srct.height * 1.35;
						var sInset = isRound ? srct.width * 0.18 : Math.max(3, Math.min(sRad * 0.82, srct.width * 0.16));
						var sStartX = srct.left + sInset;
						var sEndX = srct.right - sInset;
						var sSpanW = sEndX - sStartX;
						if (sSpanW > 10) {
							var sPts = [];
							var sMaxCur = 0;
							for (var sp = 0; sp < sn; sp++) {
								var sf = (sp + 0.5) / sn;
								var spx = sStartX + sf * sSpanW;
								var sEdge = Math.min(sf, 1 - sf);
								var sTaper = sEdge < 0.2 ? Math.sin((sEdge / 0.2) * Math.PI * 0.5) : 1;
								var spyH = sstate.bins[sp] * sTaper;
								if (isRound) {
									spyH *= (0.55 + 0.45 * Math.sin(sf * Math.PI));
								}
								if (spyH > sMaxCur) { sMaxCur = spyH; }
								sPts.push({ x: spx, y: srct.top - spyH });
							}
							var sCapAlpha = sstate.opacity * Math.min(1, sMaxCur / 1.8) * 0.88;
							if (sCapAlpha > 0.02) {
								ctx.save();
								if (edgesOnly) {
									ctx.beginPath();
									ctx.rect(0, 0, sBand, height);
									ctx.rect(width - sBand, 0, sBand, height);
									ctx.clip();
								}
								ctx.globalAlpha = sCapAlpha;
								ctx.beginPath();
								ctx.moveTo(sStartX, srct.top + 0.5);
								for (var ss = 0; ss < sPts.length; ss++) {
									if (ss < sPts.length - 1) {
										ctx.quadraticCurveTo(sPts[ss].x, sPts[ss].y, (sPts[ss].x + sPts[ss + 1].x) * 0.5, (sPts[ss].y + sPts[ss + 1].y) * 0.5);
									} else {
										ctx.quadraticCurveTo(sPts[ss].x, sPts[ss].y, sEndX, srct.top + 0.5);
									}
								}
								ctx.lineTo(sStartX, srct.top + 0.5);
								ctx.closePath();
								var sGrad = ctx.createLinearGradient(0, srct.top - Math.max(2.5, sMaxCur), 0, srct.top + 1);
								sGrad.addColorStop(0, 'rgba(' + pal.capTop + ',' + (0.85 * pal.alphaMul).toFixed(2) + ')');
								sGrad.addColorStop(1, 'rgba(' + pal.capBot + ',' + (0.52 * pal.alphaMul).toFixed(2) + ')');
								ctx.fillStyle = sGrad;
								ctx.fill();
								ctx.restore();
							}
						}
					}
					if (sstate.brushes.length) {
						ctx.save();
						ctx.globalAlpha = sstate.opacity;
						for (var sbi = sstate.brushes.length - 1; sbi >= 0; sbi--) {
							var bp = sstate.brushes[sbi];
							bp.life += dt;
							if (bp.life >= bp.maxLife) { sstate.brushes.splice(sbi, 1); continue; }
							bp.vx *= (1 - dt * 1.4);
							bp.vy += bp.ay * dt;
							bp.relX += bp.vx * dt;
							bp.relY += bp.vy * dt;
							var bfade = 1 - (bp.life / bp.maxLife);
							ctx.beginPath();
							ctx.arc(srct.left + bp.relX, srct.top + bp.relY, Math.max(0.6, bp.size * (0.45 + 0.55 * bfade)), 0, Math.PI * 2);
							ctx.fillStyle = 'rgba(' + pal.puff + ',' + (bp.opacity * bfade * pal.alphaMul) + ')';
							ctx.fill();
						}
						ctx.restore();
					}
				}
			}

			// Disegna i granelli di neve posati sulla punta del cursore e quelli che scivolano via dai lati
			if (!isFs && (ptrState.capGrains.length || ptrState.capDrops.length)) {
				ctx.save();
				if (avoidVideos && vRects.length) {
					ctx.beginPath();
					ctx.rect(0, 0, width, height);
					for (var ccr = 0; ccr < vRects.length; ccr++) {
						var ccv = vRects[ccr];
						traceRoundedVideoRectCCW(ccv.left, ccv.top, ccv.width, ccv.height, ccv.radius);
					}
					ctx.clip('nonzero');
				}
				if (ptrState.capGrains.length && ptrState.active && !cursorOverVideo) {
					for (var gi = ptrState.capGrains.length - 1; gi >= 0; gi--) {
						var gr = ptrState.capGrains[gi];
						gr.life += dt;
						// Scivolamento progressivo lungo i lati verso il basso
						var slideProg = Math.min(1, gr.life / Math.max(0.2, gr.slideAt));
						gr.ox += gr.side * dt * (1.6 + slideProg * 4.2);
						gr.oy += dt * (0.8 + slideProg * 3.8);
						if (gr.life >= gr.slideAt || Math.abs(gr.ox) > 8) {
							ptrState.capGrains.splice(gi, 1);
							if (ptrState.capDrops.length < 36) {
								ptrState.capDrops.push({
									x: ptrState.x + gr.ox,
									y: ptrState.y + gr.oy,
									vx: gr.side * random(18, 36),
									vy: random(12, 28),
									ay: random(95, 155),
									size: gr.r,
									opacity: gr.opacity,
									life: 0,
									maxLife: random(0.45, 0.85)
								});
							}
							continue;
						}
						var gx = ptrState.x + gr.ox;
						var gy = ptrState.y + gr.oy;
						ctx.beginPath();
						ctx.arc(gx, gy, gr.r, 0, Math.PI * 2);
						ctx.fillStyle = 'rgba(' + pal.puff + ',' + (gr.opacity * (1 - slideProg * 0.15) * pal.alphaMul) + ')';
						ctx.fill();
					}
					ptrState.capH = ptrState.capGrains.length;
				}
				for (var di = ptrState.capDrops.length - 1; di >= 0; di--) {
					var dp = ptrState.capDrops[di];
					dp.life += dt;
					if (dp.life >= dp.maxLife) {
						ptrState.capDrops.splice(di, 1);
						continue;
					}
					dp.vx *= (1 - dt * 1.4);
					dp.vy += dp.ay * dt;
					dp.x += dp.vx * dt;
					dp.y += dp.vy * dt;
					var dfade = 1 - (dp.life / dp.maxLife);
					ctx.beginPath();
					ctx.arc(dp.x, dp.y, Math.max(0.6, dp.size * (0.45 + 0.55 * dfade)), 0, Math.PI * 2);
					ctx.fillStyle = 'rgba(' + pal.puff + ',' + (dp.opacity * dfade * pal.alphaMul) + ')';
					ctx.fill();
				}
				ctx.restore();
			}

			// Leggero deposito di neve sul fondo della pagina (si modella dolcemente e si spazza col mouse se mouseFx è attivo)
			if (!isFs && bottomSnow.bins.length) {
				syncBottomSnowBins(width);
				var bn = bottomSnow.bins.length;
				var bTargetOp = (snowActive && accumScale > 0) ? 1 : 0;
				bottomSnow.opacity += (bTargetOp - bottomSnow.opacity) * Math.min(1, dt * ((snowActive && accumScale > 0) ? 2.2 : 1.8));
				if (bottomSnow.opacity < 0.01 && bTargetOp === 0) {
					bottomSnow.opacity = 0;
					bottomSnow.brushes.length = 0;
					for (var bclr = 0; bclr < bn; bclr++) { bottomSnow.bins[bclr] = 0; }
				} else {
					var bNext = bottomSnow.bins.slice();
					var bTotal = 0;
					var bKeepFloor = 2.6 * accumScale;
					for (var bi = 0; bi < bn; bi++) {
						if (snowActive) {
							var bCur = bottomSnow.bins[bi];
							if (bi > 0 && bCur > bottomSnow.bins[bi - 1] + 0.25) {
								var bFlowL = (bCur - bottomSnow.bins[bi - 1]) * dt * 0.9;
								bNext[bi] -= bFlowL;
								bNext[bi - 1] += bFlowL;
							}
							if (bi < bn - 1 && bCur > bottomSnow.bins[bi + 1] + 0.25) {
								var bFlowR = (bCur - bottomSnow.bins[bi + 1]) * dt * 0.9;
								bNext[bi] -= bFlowR;
								bNext[bi + 1] += bFlowR;
							}
							if (bNext[bi] > bKeepFloor) {
								bNext[bi] = bKeepFloor + Math.max(0, (bNext[bi] - bKeepFloor) * (1 - dt * 0.16) - dt * 0.10);
							} else {
								bNext[bi] = Math.max(0, bNext[bi] * (1 - dt * 0.015));
							}
						} else {
							bNext[bi] = Math.max(0, bottomSnow.bins[bi] - dt * 2.8);
						}
						bTotal += bNext[bi];
					}
					for (var bu = 0; bu < bn; bu++) {
						bottomSnow.bins[bu] = Math.max(0, Math.min(bottomSnow.maxH, bNext[bu]));
					}
					if (bTotal > 0.4) {
						var bMax = 0;
						for (var bm = 0; bm < bn; bm++) {
							if (bottomSnow.bins[bm] > bMax) { bMax = bottomSnow.bins[bm]; }
						}
						ctx.save();
						if (edgesOnly) {
							ctx.beginPath();
							ctx.rect(0, 0, band, height);
							ctx.rect(width - band, 0, band, height);
							ctx.clip();
						}
						ctx.globalAlpha = bottomSnow.opacity * Math.min(1, bMax / 2.2) * 0.85;
						ctx.beginPath();
						ctx.moveTo(0, height + 1);
						ctx.lineTo(0, height - bottomSnow.bins[0]);
						for (var bpIdx = 0; bpIdx < bn; bpIdx++) {
							var bpx = ((bpIdx + 0.5) / bn) * width;
							var bpy = height - bottomSnow.bins[bpIdx];
							if (bpIdx < bn - 1) {
								var bnx = ((bpIdx + 1.5) / bn) * width;
								var bny = height - bottomSnow.bins[bpIdx + 1];
								ctx.quadraticCurveTo(bpx, bpy, (bpx + bnx) * 0.5, (bpy + bny) * 0.5);
							} else {
								ctx.quadraticCurveTo(bpx, bpy, width, height - bottomSnow.bins[bn - 1]);
							}
						}
						ctx.lineTo(width, height + 1);
						ctx.closePath();
						var bGrad = ctx.createLinearGradient(0, height - Math.max(4, bMax), 0, height);
						bGrad.addColorStop(0, 'rgba(' + pal.capTop + ',' + (0.78 * pal.alphaMul).toFixed(2) + ')');
						bGrad.addColorStop(1, 'rgba(' + pal.capBot + ',' + (0.48 * pal.alphaMul).toFixed(2) + ')');
						ctx.fillStyle = bGrad;
						ctx.fill();
						ctx.restore();
					}
					if (bottomSnow.brushes.length) {
						ctx.save();
						ctx.globalAlpha = bottomSnow.opacity;
						for (var bpi = bottomSnow.brushes.length - 1; bpi >= 0; bpi--) {
							var bpp = bottomSnow.brushes[bpi];
							bpp.life += dt;
							if (bpp.life >= bpp.maxLife) { bottomSnow.brushes.splice(bpi, 1); continue; }
							bpp.vx *= (1 - dt * 1.4);
							bpp.vy += bpp.ay * dt;
							bpp.relX += bpp.vx * dt;
							bpp.relY += bpp.vy * dt;
							var bpfade = 1 - (bpp.life / bpp.maxLife);
							ctx.beginPath();
							ctx.arc(bpp.relX, height + bpp.relY, Math.max(0.6, bpp.size * (0.45 + 0.55 * bpfade)), 0, Math.PI * 2);
							ctx.fillStyle = 'rgba(' + pal.puff + ',' + (bpp.opacity * bpfade * pal.alphaMul) + ')';
							ctx.fill();
						}
						ctx.restore();
					}
				}
			}

			// Decadimento morbido della velocità del mouse
			var pvDamp = Math.max(0, 1 - dt * 8);
			ptrState.vx *= pvDamp;
			ptrState.vy *= pvDamp;
			if (Math.abs(ptrState.vx) < 0.5) { ptrState.vx = 0; }
			if (Math.abs(ptrState.vy) < 0.5) { ptrState.vy = 0; }

			if (hasStopped) {
				flakes = flakes.filter(function(fl){ return !fl.stopped; });
			}

			requestAnimationFrame(animate);
		}

		requestAnimationFrame(animate);

		// Pulsante ON / OFF
		var btn = document.getElementById('toggleSnow');
		if (!btn && c.toggle) {
			btn = document.createElement('button');
			btn.id = 'toggleSnow';
			btn.type = 'button';
			btn.setAttribute('aria-label', t('snowAria'));
			document.body.appendChild(btn);
		}

		function adjustSnowCount() {
			flakes = flakes.filter(function(fl){ return !fl.stopped; });
			if (flakes.length < currentSnowCount) {
				// I nuovi fiocchi nascono solo sopra lo schermo e scendono naturalmente
				addNewFlakes(currentSnowCount - flakes.length);
			} else if (flakes.length > currentSnowCount) {
				// Elimina prima solo i fiocchi non ancora visibili sopra lo schermo;
				// quelli già visibili finiscono di cadere senza rigenerarsi.
				var excess = flakes.length - currentSnowCount;
				flakes = flakes.filter(function(fl) {
					if (excess > 0 && fl.y < 0) {
						excess--;
						return false;
					}
					return true;
				});
			}
		}

		function setSnow(on) {
			on = !!on;
			if (on === snowActive) { return; }
			if (!on) {
				snowActive = false;
				lsSet(disableKey, String(Date.now() + 24 * 60 * 60 * 1000));
				for (var j = 0; j < flakes.length; j++) {
					if (flakes[j].y >= 0) { flakes[j].fastFall = true; }
				}
				flakes = flakes.filter(function(flake) { return flake.y >= 0; });
			} else {
				snowActive = true;
				lsDel(disableKey);
				for (var k = 0; k < flakes.length; k++) { flakes[k].fastFall = false; }
				adjustSnowCount();
			}
			if (btn) { btn.textContent = snowActive ? '❄️ ON' : '❄️ OFF'; }
		}
		function setCount(val) {
			currentSnowCount = clampInt(val, 1, maxSnowLimit);
			if (currentSnowCount === baseCount) {
				lsDel(KEY_SNOW_COUNT);
			} else {
				lsSet(KEY_SNOW_COUNT, String(currentSnowCount));
			}
			if (!snowActive) { return; }
			adjustSnowCount();
		}
		function setEdges(on) {
			var next = !!on;
			if (next === edgesOnly) { return; }
			edgesOnly = next;
			lsSet(KEY_SNOW_EDGES, edgesOnly ? '1' : '0');
			repositionFlakes(true);
		}
		function resetSnow() {
			lsDel(KEY_SNOW_COUNT);
			lsDel(KEY_SNOW_EDGES);
			lsDel(disableKey);
			currentSnowCount = baseCount;
			var targetEdges = !!(c.snow && c.snow.edges);
			var edgesChanged = (targetEdges !== edgesOnly);
			edgesOnly = targetEdges;
			if (!snowActive) {
				setSnow(true);
			} else {
				adjustSnowCount();
			}
			if (edgesChanged) {
				repositionFlakes(true);
			}
		}

		function onAvoidVideosChange(on) {
			if (!on) {
				videoSnowFadeUntil = Date.now() + 1800;
				for (var f0 = 0; f0 < flakes.length; f0++) {
					flakes[f0].allowVideo = false;
				}
				// Svuota dolcemente le scivolate residue quando il visitatore disattiva la protezione video
				var list = videoTracker.getRects();
				for (var i = 0; i < list.length; i++) {
					var st = null;
					if (videoSnowMap) {
						st = videoSnowMap.get(list[i].el);
					} else {
						for (var j = 0; j < videoSnowList.length; j++) {
							if (videoSnowList[j].el === list[i].el) { st = videoSnowList[j]; break; }
						}
					}
					if (st) { st.slides.length = 0; st.brushes.length = 0; }
				}
			} else {
				videoSnowFadeUntil = 0;
				// I fiocchi già sopra un video continuano la discesa senza sparire
				var rects = videoTracker.getRects();
				if (rects.length) {
					for (var k = 0; k < flakes.length; k++) {
						var fl = flakes[k];
						if (!fl.stopped && fl.y >= 0 && isFlakeOverVideo(fl.x, fl.y, fl.radius + 1, rects)) {
							fl.allowVideo = true;
						}
					}
				}
			}
		}

		fx.snow = {
			isOn: function(){ return snowActive; },
			set: setSnow,
			getCount: function(){ return currentSnowCount; },
			getBaseCount: function(){ return baseCount; },
			getMaxCount: function(){ return maxSnowLimit; },
			setCount: setCount,
			isEdges: function(){ return edgesOnly; },
			setEdges: setEdges,
			onAvoidVideosChange: onAvoidVideosChange,
			onMouseFxChange: function(on) {
				if (!on) {
					if (ptrState.capH > 0.35) { releaseCursorSnow(0, 0); }
					else { ptrState.capH = 0; }
					ptrState.vx = 0;
					ptrState.vy = 0;
					ptrState.active = false;
				}
			},
			reset: resetSnow
		};

		// Con il pop up attivo apre il menù, altrimenti commuta direttamente
		if (btn) {
			btn.textContent = snowActive ? '❄️ ON' : '❄️ OFF';
			draggable(btn);
			prepToggleButton(btn, 'snow');
		}
	}

function draggable(b) {
	var s, x = 0, y = 0, moved = false;
	try { x = JSON.parse(localStorage.getItem('snowBtnPos')).x || 0; } catch (e) {}
	b.style.transform = 'translate(' + x + 'px,' + y + 'px)';
	b.addEventListener('pointerdown', function(e){ s = { p: e.clientX, x: x }; moved = false; b.setPointerCapture(e.pointerId); });
	b.addEventListener('pointermove', function(e){
		if (!s) { return; }
		var d = e.clientX - s.p;
		if (Math.abs(d) > 5) { moved = true; }
		if (!moved) { return; }
		var r = b.getBoundingClientRect(), left = r.left - x;
		x = Math.max(15 - left, Math.min(window.innerWidth - 15 - r.width - left, s.x + d));
		b.style.transform = 'translate(' + x + 'px,0)';
	});
	b.addEventListener('pointerup', function(){ s = null; lsSet('snowBtnPos', JSON.stringify({ x: x, y: 0 })); });
	b.addEventListener('click', function(e){ if (moved) { e.stopImmediatePropagation(); e.preventDefault(); moved = false; } }, true);
}
	function newYearFireworks(c) {
		if (c.newyearFireworks === false) { return; }
		var canvas = null, ctx = null, width = 0, height = 0, dpr = 1;
		var rafId = 0, lastTs = 0, running = false, ending = false;
		var rockets = [], particles = [];
		var nextLaunchAt = 0, burstCount = 0, lastYearBurstAt = 0;
		var forcedUntil = 0;
		var activeYearLabel = '';
		var scheduleTimer = 0;

		var PALETTES = [
			['#ffd97d', '#ffb347', '#fff2cc'],
			['#ff6b6b', '#ffd166', '#fff0f3'],
			['#8ecae6', '#e0f4ff', '#bde0fe'],
			['#c77dff', '#f3c4fb', '#ffd6a5'],
			['#7ae582', '#d9ed92', '#fff8d6'],
			['#ffd166', '#f4a261', '#ffe8d6']
		];

		function isInNewYearWindow(now) {
			return now.getMonth() === 0 && now.getDate() === 1 && now.getHours() === 0;
		}
		function shouldBeActive() {
			var nowMs = Date.now();
			if (forcedUntil && nowMs < forcedUntil) { return true; }
			return isInNewYearWindow(new Date(nowMs));
		}
		function getYearText() {
			var now = new Date();
			var yr = now.getFullYear();
			if (forcedUntil && Date.now() < forcedUntil && now.getMonth() === 11) {
				yr += 1;
			}
			return String(yr);
		}
		function rnd(min, max) { return min + Math.random() * (max - min); }
		function syncSize() {
			if (!canvas || !ctx) { return; }
			width = document.documentElement.clientWidth || window.innerWidth;
			height = document.documentElement.clientHeight || window.innerHeight;
			dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvas.width = Math.max(1, Math.round(width * dpr));
			canvas.height = Math.max(1, Math.round(height * dpr));
			canvas.style.width = width + 'px';
			canvas.style.height = height + 'px';
			if (ctx.setTransform) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
		}
		function ensureCanvas() {
			if (canvas) { return; }
			canvas = document.createElement('canvas');
			canvas.id = 'dfestFireworks';
			canvas.setAttribute('aria-hidden', 'true');
			canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:99985;';
			document.body.appendChild(canvas);
			ctx = canvas.getContext('2d');
			syncSize();
			window.addEventListener('resize', syncSize);
		}
		function removeCanvas() {
			window.removeEventListener('resize', syncSize);
			if (canvas && canvas.parentNode) { canvas.parentNode.removeChild(canvas); }
			canvas = null; ctx = null;
			rockets.length = 0; particles.length = 0;
			running = false; ending = false;
		}
		function sampleYearPoints(text) {
			var off = document.createElement('canvas');
			var fontSize = Math.round(Math.max(46, Math.min(126, Math.min(width * 0.2, height * 0.19))));
			var pad = 24;
			var ow = Math.min(width, Math.max(220, Math.round(fontSize * 3.1 + pad * 2)));
			var oh = Math.round(fontSize * 1.35 + pad * 2);
			off.width = ow; off.height = oh;
			var octx = off.getContext('2d');
			if (!octx) { return []; }
			octx.clearRect(0, 0, ow, oh);
			octx.fillStyle = '#ffffff';
			octx.textAlign = 'center';
			octx.textBaseline = 'middle';
			octx.font = '800 ' + fontSize + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
			octx.fillText(text, ow / 2, oh / 2);
			var data = octx.getImageData(0, 0, ow, oh).data;
			var step = fontSize >= 90 ? 5 : 4;
			var pts = [];
			for (var y = 0; y < oh; y += step) {
				for (var x = 0; x < ow; x += step) {
					if (data[(y * ow + x) * 4 + 3] > 140) {
						pts.push({ dx: x - ow / 2, dy: y - oh / 2 });
					}
				}
			}
			if (pts.length > 260) {
				var keep = [], ratio = 260 / pts.length;
				for (var i = 0; i < pts.length; i++) {
					if (Math.random() < ratio) { keep.push(pts[i]); }
				}
				return keep;
			}
			return pts;
		}
		function explodeNormal(x, y, palette) {
			var pattern = Math.random();
			var count = Math.round(rnd(46, 78));
			var isRing = pattern < 0.2;
			var isWillow = pattern >= 0.2 && pattern < 0.42;
			var baseSpeed = isWillow ? rnd(68, 108) : rnd(95, 165);
			for (var i = 0; i < count; i++) {
				var ang = isRing ? ((i / count) * Math.PI * 2 + rnd(-0.04, 0.04)) : rnd(0, Math.PI * 2);
				var spd = isRing ? baseSpeed * rnd(0.92, 1.06) : baseSpeed * rnd(0.28, 1.05);
				var color = isWillow ? (Math.random() < 0.7 ? '#ffd97d' : '#fff3c4') : palette[i % palette.length];
				particles.push({
					x: x, y: y, prevX: x, prevY: y,
					vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
					gravity: isWillow ? 52 : 66,
					drag: isWillow ? 0.962 : 0.955,
					size: isWillow ? rnd(1.5, 2.5) : rnd(1.5, 2.8),
					alpha: 1, life: 0,
					maxLife: isWillow ? rnd(1.7, 2.6) : rnd(1.05, 1.75),
					color: color, twinkle: Math.random() < 0.55,
					phase: rnd(0, Math.PI * 2), isText: false
				});
			}
		}
		function explodeYearText(x, y) {
			var label = activeYearLabel || getYearText();
			var pts = sampleYearPoints(label);
			if (!pts.length) { explodeNormal(x, y, PALETTES[0]); return; }
			var gold = ['#ffe599', '#ffd166', '#fff5d6', '#ffbf69'];
			for (var i = 0; i < pts.length; i++) {
				var p = pts[i];
				particles.push({
					x: x, y: y, prevX: x, prevY: y,
					tx: x + p.dx, ty: y + p.dy,
					vx: p.dx * 2.2 + rnd(-10, 10), vy: p.dy * 2.2 + rnd(-10, 10),
					gravity: 16, drag: 0.93, size: rnd(1.7, 2.7),
					alpha: 1, life: 0, maxLife: rnd(2.4, 3.3),
					color: gold[i % gold.length], twinkle: true,
					phase: rnd(0, Math.PI * 2), isText: true, settleTime: 0.48
				});
			}
		}
		function launchRocket(forceText) {
			if (!width || !height) { return; }
			var isText = !!forceText;
			var x = isText ? rnd(width * 0.34, width * 0.66) : rnd(width * 0.14, width * 0.86);
			var targetY = isText ? rnd(height * 0.2, height * 0.34) : rnd(height * 0.15, height * 0.48);
			var palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
			var travel = Math.max(120, height - targetY);
			var dur = isText ? rnd(0.85, 1.1) : rnd(0.65, 1.05);
			rockets.push({
				x: x, y: height + 8, prevX: x, prevY: height + 8,
				vx: isText ? rnd(-18, 18) : rnd(-52, 52),
				vy: -travel / dur, targetY: targetY,
				palette: palette, isText: isText,
				color: isText ? '#ffe599' : palette[0]
			});
		}
		function step(ts) {
			if (!running || !ctx) { return; }
			var dt = lastTs ? Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)) : 0.016;
			lastTs = ts;
			if (!shouldBeActive()) { ending = true; }
			if (!ending && !document.hidden && ts >= nextLaunchAt) {
				burstCount++;
				var sinceYear = ts - lastYearBurstAt;
				var wantYear = (burstCount === 2 && lastYearBurstAt === 0) || (sinceYear >= 12500 && Math.random() < 0.65) || sinceYear >= 20000;
				if (wantYear) {
					lastYearBurstAt = ts;
					activeYearLabel = getYearText();
					launchRocket(true);
					nextLaunchAt = ts + rnd(1800, 2600);
				} else {
					launchRocket(false);
					if (Math.random() < 0.3) { launchRocket(false); }
					nextLaunchAt = ts + rnd(950, 1900);
				}
			}
			ctx.clearRect(0, 0, width, height);
			ctx.save();
			ctx.globalCompositeOperation = 'lighter';
			for (var ri = rockets.length - 1; ri >= 0; ri--) {
				var rk = rockets[ri];
				rk.prevX = rk.x; rk.prevY = rk.y;
				rk.x += rk.vx * dt; rk.y += rk.vy * dt; rk.vy += 45 * dt;
				ctx.beginPath(); ctx.moveTo(rk.prevX, rk.prevY); ctx.lineTo(rk.x, rk.y);
				ctx.strokeStyle = rk.color; ctx.globalAlpha = 0.82;
				ctx.lineWidth = rk.isText ? 2.4 : 2; ctx.stroke();
				if (rk.y <= rk.targetY || rk.vy >= -20) {
					if (rk.isText) { explodeYearText(rk.x, rk.y); }
					else { explodeNormal(rk.x, rk.y, rk.palette); }
					rockets.splice(ri, 1);
				}
			}
			for (var pi = particles.length - 1; pi >= 0; pi--) {
				var pt = particles[pi];
				pt.life += dt;
				if (pt.life >= pt.maxLife) { particles.splice(pi, 1); continue; }
				pt.prevX = pt.x; pt.prevY = pt.y;
				var lifeProg = pt.life / pt.maxLife;
				if (pt.isText && pt.life < pt.settleTime) {
					var pull = 1 - Math.exp(-8.5 * dt);
					pt.x += (pt.tx - pt.x) * pull;
					pt.y += (pt.ty - pt.y) * pull;
					pt.vx *= 0.9; pt.vy = 6;
				} else {
					var damp = Math.pow(pt.drag, dt * 60);
					pt.vx *= damp; pt.vy = pt.vy * damp + pt.gravity * dt;
					pt.x += pt.vx * dt; pt.y += pt.vy * dt;
				}
				var tw = pt.twinkle ? (0.62 + 0.38 * Math.sin(pt.phase + pt.life * 9.5)) : 1;
				var fade = pt.isText
					? (lifeProg < 0.62 ? 1 : Math.max(0, 1 - (lifeProg - 0.62) / 0.38))
					: Math.max(0, 1 - lifeProg);
				ctx.globalAlpha = fade * tw * (pt.isText ? 0.95 : 0.9);
				ctx.fillStyle = pt.color;
				ctx.beginPath();
				ctx.arc(pt.x, pt.y, Math.max(0.7, pt.size * (0.45 + 0.55 * fade)), 0, Math.PI * 2);
				ctx.fill();
				if (!pt.isText) {
					ctx.beginPath(); ctx.moveTo(pt.prevX, pt.prevY); ctx.lineTo(pt.x, pt.y);
					ctx.strokeStyle = pt.color; ctx.globalAlpha = fade * 0.38;
					ctx.lineWidth = Math.max(0.6, pt.size * 0.65); ctx.stroke();
				}
			}
			ctx.restore();
			if (ending && !rockets.length && !particles.length) { removeCanvas(); return; }
			rafId = requestAnimationFrame(step);
		}
		function startShow(durationMs) {
			if (durationMs && durationMs > 0) { forcedUntil = Date.now() + durationMs; }
			ending = false;
			if (!running) {
				ensureCanvas();
				running = true; lastTs = 0; burstCount = 0; lastYearBurstAt = 0; nextLaunchAt = 0;
				activeYearLabel = getYearText();
				rafId = requestAnimationFrame(step);
			}
		}
		function checkClock() {
			if (shouldBeActive()) { startShow(0); }
			var now = new Date();
			var nearMidnight = (now.getMonth() === 11 && now.getDate() === 31) || (now.getMonth() === 0 && now.getDate() === 1);
			if (scheduleTimer) { clearTimeout(scheduleTimer); }
			scheduleTimer = setTimeout(checkClock, nearMidnight ? 2000 : 60000);
		}
		window.DFEST_TEST_FIREWORKS = function(seconds) {
			var sec = (typeof seconds === 'number' && seconds > 0) ? Math.min(3600, seconds) : 12;
			startShow(sec * 1000);
		};
		checkClock();
	}

	function effects() {
		if (reduce) { return; }
		if (c.ff && c.ff.on) { fireflies(); }
		if (c.snow && c.snow.on) { snow(); }
		if (c.newyearFireworks !== false) { newYearFireworks(c); }
	}

	function run() {
		applyAnimPrefs();
		if (c.snow && c.snow.on && c.ff && c.ff.on) { document.body.classList.add('dfest-both-fx'); }
		if (c.togglePos === 'right') { document.body.classList.add('dfest-pos-right'); }
		effects();
	}

	if (document.readyState !== 'loading') { run(); }
	else { document.addEventListener('DOMContentLoaded', run); }
})();
