export function newYearFireworks(c) {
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
		return {
			stop: function() {
				clearTimeout(scheduleTimer);
				cancelAnimationFrame(rafId);
				forcedUntil = 0;
				removeCanvas();
			}
		};
}
