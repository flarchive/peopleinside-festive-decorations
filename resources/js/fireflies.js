;(function(){
function initFireflies() {
    var c = window.DFEST;
    var PNL = window.dfestPanel(c);
    if (!c || !c.enabled || !c.ff) {
        return;
    }
    var C = c.ff;

    const container = document.getElementById('magicContainer') || (() => {
        const c = document.createElement('div');
        c.id = 'magicContainer';
        document.body.appendChild(c);
        return c;
    })();

    const toggle = document.getElementById('magicToggle') || (() => {
        const b = document.createElement('button');
        b.id = 'magicToggle';
        document.body.appendChild(b);
        return b;
    })();

    const fireflies = [];
    const fireflyColors = [
        'rgba(120,200,255,1)',
        'rgba(150,230,255,1)',
        'rgba(255,255,255,1)'
    ];

    const MAX_COUNT = PNL.clampInt(C.max || 100, 1, 100);
    const BASE_COUNT = PNL.clampInt(C.count || 20, 1, MAX_COUNT);
    const EDGE_RATIO = PNL.clampInt(C.edgesWidth || 18, 5, 40) / 100;
    const DEFAULT_EDGES = !!C.edges;
    const COUNT_KEY = 'dfest_ff_count';
    const EDGES_KEY = 'dfest_ff_edges';

    let currentFfCount = PNL.getCountPref(COUNT_KEY, BASE_COUNT, MAX_COUNT);
    let edgesOnly = PNL.getEdgePref(EDGES_KEY, DEFAULT_EDGES);

    const settings = {
        maxFireflies: currentFfCount,
        speed: (C.speed || 3) / 3,
        mode: C.mode || 'always' // always | first
    };

    function pickFireflyX(w) {
        if (!edgesOnly) return Math.random() * w;
        const band = PNL.edgeBandPx(w, EDGE_RATIO);
        const side = PNL.pickEdgeSide();
        if (side === 'left') {
            return Math.random() * Math.max(0, band);
        }
        /* Compensa lo spostamento laterale -30px di @keyframes float sul bordo destro */
        const minX = Math.min(w - 4, w - band + 30);
        return minX + Math.random() * Math.max(0, w - minX);
    }

    function isCenterFirefly(leftPx, w) {
        const band = PNL.edgeBandPx(w, EDGE_RATIO);
        const rightMin = Math.min(w - 4, w - band + 30);
        return leftPx > band && leftPx < rightMin;
    }

    function removeFirefly(f) {
        if (f.parentNode) f.remove();
        const i = fireflies.indexOf(f);
        if (i > -1) fireflies.splice(i, 1);
    }

    const stored = PNL.lsGet('fireflies_enabled');
    let magicEnabled;

    if (stored === null) {
        magicEnabled = true;
        PNL.lsSet('fireflies_enabled', 'true');
    } else {
        magicEnabled = stored === 'true';
    }

    toggle.textContent = magicEnabled ? '✨ ON' : '☆ OFF';

    const firstSessionGlow = !sessionStorage.getItem('glow_shown');

    function createFirefly() {
        if (!magicEnabled || document.hidden || fireflies.length >= settings.maxFireflies) return;

        const f = document.createElement('div');
        f.className = 'firefly';

        const size = 3 + Math.random() * 2;
        f.style.width = f.style.height = size + 'px';
        f.style.left = pickFireflyX(window.innerWidth) + 'px';
        f.style.top = Math.random() * window.innerHeight + 'px';
        f.style.background = f.style.color =
            fireflyColors[Math.floor(Math.random() * fireflyColors.length)];

        f.style.animationDuration =
            (4 + Math.random() * 4) / settings.speed + 's';

        container.appendChild(f);
        fireflies.push(f);

        setTimeout(() => removeFirefly(f), parseFloat(f.style.animationDuration) * 1000);
    }

    function fadeOutFireflies() {
        fireflies.slice().forEach((f, i) => {
            setTimeout(() => {
                f.style.opacity = 0;
                setTimeout(() => removeFirefly(f), 1000);
            }, i * 120);
        });
    }

    function fadeOutCenterFireflies() {
        const w = window.innerWidth;
        fireflies.slice().forEach((f) => {
            const x = parseFloat(f.style.left) || 0;
            if (isCenterFirefly(x, w)) {
                f.style.transition = 'opacity 0.6s ease';
                f.style.opacity = '0';
                setTimeout(() => removeFirefly(f), 650);
            }
        });
    }

    window.addEventListener('resize', () => {
        if (!edgesOnly) return;
        const w = window.innerWidth;
        fireflies.forEach((f) => {
            const x = parseFloat(f.style.left) || 0;
            if (isCenterFirefly(x, w)) {
                f.style.left = pickFireflyX(w) + 'px';
            }
        });
    });

    function attentionToToggleLong(duration = 30000, interval = 500) {
        let elapsed = 0;
        const blink = setInterval(() => {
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

    function spawnHintFirefly() {
        const r = toggle.getBoundingClientRect();
        const f = document.createElement('div');
        f.className = 'firefly hint';
        f.style.width = f.style.height = '4px';
        f.style.left = r.left + r.width / 2 + 'px';
        f.style.top = r.top - 8 + 'px';
        f.style.background = f.style.color = 'rgba(255,255,255,1)';
        container.appendChild(f);
        setTimeout(() => f.remove(), 2200);
    }

    function runIdleGlowOnce() {
        toggle.classList.add('idle');
        setTimeout(() => toggle.classList.add('fadeout'), 500);
        setTimeout(() => toggle.classList.remove('idle', 'fadeout'), 1000);
    }

    if (
        settings.mode === 'first' &&
        magicEnabled &&
        !sessionStorage.getItem('firstSessionTimeout')
    ) {
        sessionStorage.setItem('firstSessionTimeout', '1');

        setTimeout(() => {
            magicEnabled = false;
            localStorage.setItem('fireflies_enabled', 'false');
            toggle.textContent = '☆ OFF';

            fadeOutFireflies();
            attentionToToggleLong(30000, 500);
            spawnHintFirefly();

            if (firstSessionGlow) {
                sessionStorage.setItem('glow_shown', '1');
                runIdleGlowOnce();
            }
        }, 60000);
    }

    function setMagic(on) {
    magicEnabled = !!on;
    PNL.lsSet('fireflies_enabled', magicEnabled ? 'true' : 'false');
    toggle.textContent = magicEnabled ? '✨ ON' : '☆ OFF';
    if (!magicEnabled) fadeOutFireflies();
  }

  function setCount(n) {
    n = PNL.clampInt(n, 1, MAX_COUNT);
    currentFfCount = n;
    settings.maxFireflies = n;
    if (n === BASE_COUNT) {
      PNL.lsDel(COUNT_KEY);
    } else {
      PNL.lsSet(COUNT_KEY, String(n));
    }
  }

  function setEdges(on) {
    on = !!on;
    if (on === edgesOnly) return;
    edgesOnly = on;
    if (on === DEFAULT_EDGES) {
      PNL.lsDel(EDGES_KEY);
    } else {
      PNL.lsSet(EDGES_KEY, on ? '1' : '0');
    }
    if (edgesOnly) {
      fadeOutCenterFireflies();
    }
  }

  function reset() {
    PNL.lsDel(COUNT_KEY);
    PNL.lsDel(EDGES_KEY);
    const prevEdges = edgesOnly;
    currentFfCount = BASE_COUNT;
    settings.maxFireflies = BASE_COUNT;
    edgesOnly = DEFAULT_EDGES;
    if (!magicEnabled) {
      setMagic(true);
    } else if (!prevEdges && edgesOnly) {
      fadeOutCenterFireflies();
    }
  }

  PNL.fx.ff = {
    isOn: () => magicEnabled,
    set: setMagic,
    getCount: () => currentFfCount,
    getBaseCount: () => BASE_COUNT,
    getMaxCount: () => MAX_COUNT,
    setCount: setCount,
    isEdges: () => edgesOnly,
    setEdges: setEdges,
    reset: reset
  };
  toggle.setAttribute('aria-label', PNL.t('ffAria'));
  PNL.prep(toggle, false, 'ff');

    setInterval(createFirefly, 100);
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFireflies);
} else {
    initFireflies();
}
})();
