/**
 * ATLAS MUSIC EXPERIENCE — Lot 1 : Lecteur Cassette complet (N6)
 * -----------------------------------------------------------------------------
 * Réutilise la mécanique physique de cassette-player.zip (Verlet slack chain,
 * rayons différentiels r² = r₀² + k·L, flou de mouvement des moyeux, touches
 * mécaniques GSAP, manipulation manuelle au doigt/souris, tête & galet presseur)
 * reliée au moteur audio unique (AtlasAudioEngine) sans limite de 7 pistes.
 *
 * Esthétique : palette crème / orange / noir (Image 1) et étiquette
 * personnalisée avec pochette, ARTIST / ALBUM / SONG TITLE, face A, NR,
 * bandes arc-en-ciel et mention D90 NORMAL BIAS 120 µs EQ (Image 2).
 */
(() => {
  const safeUrl = (path) =>
    String(path || '')
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');

  class AtlasCassettePlayer {
    constructor({ root, audioEngine, i18n, config }) {
      this.root = root;
      this.audio = audioEngine;
      this.i18n = i18n;
      this.config = config || {};
      this.physics = this.config.cassettePhysics || {};
      this._isActive = true;

      this._init();
    }

    setActive(active) {
      this._isActive = Boolean(active);
      if (this._isActive && this._syncFromAudio) {
        this._syncFromAudio();
      }
    }

    syncFromAudio() {
      if (this._syncFromAudio) this._syncFromAudio();
    }

    _init() {
      const root = this.root;
      const TAU = Math.PI * 2;
      const clamp = (v, a, z) => Math.min(z, Math.max(a, v));
      const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const MINUS = String.fromCharCode(8722);
      const mmss = (s) => {
        const val = Math.max(0, Math.floor(s || 0));
        return `${String(Math.floor(val / 60)).padStart(2, '0')}:${String(val % 60).padStart(2, '0')}`;
      };

      const deck = root.querySelector('[data-deck]');
      const slotSvg = root.querySelector('[data-slot]');
      const backSvg = root.querySelector('[data-back]');
      const frontSvg = root.querySelector('[data-front]');
      const cv = root.querySelector('[data-inside]');
      const grip = root.querySelector('[data-grip]');
      const listEl = root.querySelector('[data-list]');
      const atEl = root.querySelector('[data-at]');
      const durEl = root.querySelector('[data-dur]');
      const leftEl = root.querySelector('[data-left]');
      const statusEl = root.querySelector('[data-status]');
      const waveEl = root.querySelector('[data-waveform]');
      const favBtn = root.querySelector('[data-fav]');
      const volInput = root.querySelector('[data-volume]');
      const live = root.querySelector('[data-live]');
      const trackCountEl = root.querySelector('[data-track-count]');

      const KEYS = {};
      root.querySelectorAll('[data-key]').forEach((b) => {
        KEYS[b.dataset.key] = {
          el: b,
          body: b.querySelector('.key__body'),
          down: false
        };
      });

      /* ---------------------------------------------------------------- Géométrie de la cassette (unités deck) */
      const W = 352;
      const H = 252;
      const CH = 224;
      const VPX = 167;
      const HUB = [[101, 98], [251, 98]];
      const R0 = 36;
      const RMAX = 79;
      const RH = 20;
      const ROLL = [[27, 199], [325, 199]];
      const RR = 6.5;
      const YT = ROLL[0][1] + RR;
      const PINS = [142, 210];
      const CAP = [244, YT - 2.6];
      const PINCH = 7.6;
      const HEAD_X = 176;
      const NOTCH = 199;

      const LEAD = 0.65;
      const GAP = 1.8;

      let SONGS = [];
      let LAST = 0;
      let END = 180;
      let TAPE = END * VPX;
      let KR = (RMAX * RMAX - R0 * R0) / TAPE;

      let x = 0;
      const slack = [0, 0];
      const vel = [0, 0];
      const ang = [0, 0];
      const spun = [0, 0];
      let rollA = 0;
      let motor = false;
      const mech = { eng: 0, run: 0, drop: 0 };
      const wind = { x: 0, tw: null, key: null, resume: false };
      let grab = null;
      let lastSyncedTrack = -1;
      let audioStartGuard = 0;

      const SLACK = this.physics.slack ?? 1;
      const WEIGHT = this.physics.weight ?? 420;
      const TENSION = this.physics.tension ?? 0.32;
      const COAST = this.physics.coast ?? 0.14;
      const WIND = this.physics.wind ?? 1.5;
      const LIGHT = this.physics.light ?? 1;
      const SMAX = REDUCED ? 0 : clamp(Number(SLACK), 0, 3) * 62;

      const songAt = (t) => {
        if (!SONGS.length) return 0;
        const i = SONGS.findIndex((s) => t < s.t1 + GAP * 0.5);
        return i < 0 ? LAST : i;
      };

      const radiusL = (pos) => Math.sqrt(R0 * R0 + KR * Math.max(0, TAPE - pos * VPX));
      const radiusR = (pos) => Math.sqrt(R0 * R0 + KR * Math.max(0, pos * VPX));

      const buildTimeline = (preservePos = false) => {
        const prevIdx = SONGS.length ? songAt(x) : 0;
        const prevOffset = SONGS[prevIdx] ? Math.max(0, x - SONGS[prevIdx].t0) : 0;

        const tracks = this.audio.getTracks();
        let clock = LEAD + 0.35;
        SONGS = tracks.map((tr, i) => {
          if (i) clock += GAP;
          const len = Math.max(1, tr.duration || 180);
          const item = {
            index: i,
            id: tr.id,
            track: tr,
            len,
            ready: tr.durationReady,
            t0: clock,
            t1: clock + len
          };
          clock = item.t1;
          return item;
        });
        LAST = Math.max(0, SONGS.length - 1);
        END = clock + 4;
        TAPE = END * VPX;
        KR = (RMAX * RMAX - R0 * R0) / Math.max(1, TAPE);

        if (preservePos && SONGS[prevIdx] && x > LEAD) {
          x = clamp(SONGS[prevIdx].t0 + Math.min(prevOffset, SONGS[prevIdx].len), 0, END);
        }
        grip.setAttribute('aria-valuemax', String(Math.round(END)));
      };

      buildTimeline(false);

      /* ---------------------------------------------------------------- Physique de bande & chaîne de Verlet */
      function tangent(c1, r1, c2, r2, west) {
        const dx = c2[0] - c1[0];
        const dy = c2[1] - c1[1];
        const d = Math.hypot(dx, dy);
        const phi = Math.atan2(dy, dx);
        const b = Math.acos(clamp((r2 - r1) / d, -1, 1));
        let psi = phi + b;
        if ((Math.cos(psi) > 0) !== west) psi = phi - b;
        const n = [Math.cos(psi), Math.sin(psi)];
        return [
          [c1[0] - r1 * n[0], c1[1] - r1 * n[1]],
          [c2[0] - r2 * n[0], c2[1] - r2 * n[1]]
        ];
      }

      const NP = 26;
      const spans = [0, 1].map(() => ({
        px: new Float32Array(NP),
        py: new Float32Array(NP),
        qx: new Float32Array(NP),
        qy: new Float32Array(NP),
        loose: false,
        a: [0, 0],
        b: [0, 0]
      }));

      function spanEnds() {
        const rl = radiusL(x);
        const rr = radiusR(x);
        const [la, lb] = tangent(HUB[0], rl, ROLL[0], RR, true);
        const [ra, rb] = tangent(ROLL[1], RR, HUB[1], rr, false);
        spans[0].a = la;
        spans[0].b = lb;
        spans[1].a = ra;
        spans[1].b = rb;
      }

      function straighten(sp) {
        for (let i = 0; i < NP; i++) {
          const f = i / (NP - 1);
          sp.px[i] = sp.qx[i] = sp.a[0] + (sp.b[0] - sp.a[0]) * f;
          sp.py[i] = sp.qy[i] = sp.a[1] + (sp.b[1] - sp.a[1]) * f;
        }
      }

      const BUMPS = () => [
        [HUB[0], radiusL(x)],
        [HUB[1], radiusR(x)],
        [ROLL[0], RR],
        [ROLL[1], RR]
      ];

      function simulate(sp, s, dt) {
        if (!sp.loose) {
          if (s < 0.15) return;
          sp.loose = true;
          straighten(sp);
          const nx = -(sp.b[1] - sp.a[1]);
          const ny = sp.b[0] - sp.a[0];
          const nl = Math.hypot(nx, ny) || 1;
          const side = sp === spans[0] ? 1 : -1;
          for (let i = 1; i < NP - 1; i++) {
            const bow = Math.sin((Math.PI * i) / (NP - 1)) * 1.5 * side;
            sp.px[i] += (nx / nl) * bow;
            sp.py[i] += (ny / nl) * bow;
            sp.qx[i] = sp.px[i];
            sp.qy[i] = sp.py[i];
          }
        }
        const len = Math.hypot(sp.b[0] - sp.a[0], sp.b[1] - sp.a[1]) + s;
        const seg = len / (NP - 1);
        const g = (Number(WEIGHT) || 0) * clamp(s / 30, 0, 1);
        const sub = 2;
        const h = dt / sub;
        const bumps = BUMPS();
        for (let k = 0; k < sub; k++) {
          for (let i = 1; i < NP - 1; i++) {
            const vx = (sp.px[i] - sp.qx[i]) * 0.985;
            const vy = (sp.py[i] - sp.qy[i]) * 0.985;
            sp.qx[i] = sp.px[i];
            sp.qy[i] = sp.py[i];
            sp.px[i] += vx;
            sp.py[i] += vy + g * h * h;
          }
          for (let it = 0; it < 16; it++) {
            sp.px[0] = sp.a[0];
            sp.py[0] = sp.a[1];
            sp.px[NP - 1] = sp.b[0];
            sp.py[NP - 1] = sp.b[1];
            for (let i = 0; i < NP - 1; i++) {
              const dx = sp.px[i + 1] - sp.px[i];
              const dy = sp.py[i + 1] - sp.py[i];
              const d = Math.hypot(dx, dy) || 0.0001;
              const f = ((d - seg) / d) * 0.5;
              const w0 = i === 0 ? 0 : 1;
              const w1 = i + 1 === NP - 1 ? 0 : 1;
              const wt = w0 + w1 || 1;
              sp.px[i] += (dx * f * 2 * w0) / wt;
              sp.py[i] += (dy * f * 2 * w0) / wt;
              sp.px[i + 1] -= (dx * f * 2 * w1) / wt;
              sp.py[i + 1] -= (dy * f * 2 * w1) / wt;
            }
            for (let i = 0; i < NP - 2; i++) {
              const dx = sp.px[i + 2] - sp.px[i];
              const dy = sp.py[i + 2] - sp.py[i];
              const d = Math.hypot(dx, dy) || 0.0001;
              const min = seg * 1.86;
              if (d >= min) continue;
              const f = ((min - d) / d) * 0.4;
              if (i > 0) {
                sp.px[i] -= dx * f;
                sp.py[i] -= dy * f;
              }
              if (i + 2 < NP - 1) {
                sp.px[i + 2] += dx * f;
                sp.py[i + 2] += dy * f;
              }
            }
            for (let i = 0; i < NP - 3; i++) {
              const dx = sp.px[i + 3] - sp.px[i];
              const dy = sp.py[i + 3] - sp.py[i];
              const d = Math.hypot(dx, dy) || 0.0001;
              const min = seg * 2.6;
              if (d >= min) continue;
              const f = ((min - d) / d) * 0.3;
              if (i > 0) {
                sp.px[i] -= dx * f;
                sp.py[i] -= dy * f;
              }
              if (i + 3 < NP - 1) {
                sp.px[i + 3] += dx * f;
                sp.py[i + 3] += dy * f;
              }
            }
            for (let i = 1; i < NP - 1; i++) {
              for (const [c, r] of bumps) {
                const dx = sp.px[i] - c[0];
                const dy = sp.py[i] - c[1];
                const d = Math.hypot(dx, dy);
                if (d < r && d > 0.0001) {
                  sp.px[i] = c[0] + (dx / d) * r;
                  sp.py[i] = c[1] + (dy / d) * r;
                }
              }
              sp.px[i] = clamp(sp.px[i], 5, W - 5);
              sp.py[i] = clamp(sp.py[i], 5, YT - 1);
            }
          }
        }
        if (s < 5) {
          const pull = (1 - s / 5) * (1 - Math.exp(-dt / 0.05));
          for (let i = 1; i < NP - 1; i++) {
            const f = i / (NP - 1);
            sp.px[i] += (sp.a[0] + (sp.b[0] - sp.a[0]) * f - sp.px[i]) * pull;
            sp.py[i] += (sp.a[1] + (sp.b[1] - sp.a[1]) * f - sp.py[i]) * pull;
          }
        }
        if (s < 0.15) {
          let off = 0;
          const ax = sp.a[0];
          const ay = sp.a[1];
          const ux = sp.b[0] - ax;
          const uy = sp.b[1] - ay;
          const ul = Math.hypot(ux, uy) || 1;
          for (let i = 1; i < NP - 1; i++) {
            off = Math.max(
              off,
              Math.abs(((sp.px[i] - ax) * uy - (sp.py[i] - ay) * ux) / ul),
              Math.hypot(sp.px[i] - sp.qx[i], sp.py[i] - sp.qy[i]) * 4
            );
          }
          if (off < 0.25) sp.loose = false;
        }
      }

      const SIGN = [-1, 1];
      function turnHub(i, rel) {
        if (REDUCED) return;
        const r = i ? radiusR(x) : radiusL(x);
        const a = (SIGN[i] * rel) / r;
        ang[i] += a;
        spun[i] += a;
      }

      function moveTape(d, wound) {
        const nx = clamp(x + d / VPX, 0, END);
        const real = (nx - x) * VPX;
        if (!real) return 0;
        x = nx;
        rollA += real;
        const to = real > 0 ? 1 : 0;
        const amount = Math.abs(real);
        slack[1 - to] -= amount;
        if (wound) {
          const held = grab && grab.i === to ? Math.max(0, Math.min(amount, SMAX - slack[to])) : 0;
          slack[to] += held;
          turnHub(to, -(amount - held));
        }
        return real;
      }

      function handTurn(i, rel) {
        if (REDUCED) {
          const moved = moveTape(i ? -rel : rel, true);
          return Math.abs(moved);
        }
        if (rel >= 0) {
          const ok = Math.max(0, Math.min(rel, SMAX - slack[i]));
          slack[i] += ok;
          turnHub(i, ok);
          return ok;
        }
        const want = -rel;
        const take = Math.min(want, Math.max(0, slack[i]));
        slack[i] -= take;
        let moved = 0;
        if (want - take > 0.0001) moved = Math.abs(moveTape(i ? want - take : -(want - take), false));
        turnHub(i, -(take + moved));
        return take + moved;
      }

      function settle(i, dt) {
        const held = grab && grab.i === i;
        if (held) {
          if (slack[i] < 0) {
            turnHub(i, -slack[i]);
            slack[i] = 0;
          }
          vel[i] = 0;
          return;
        }
        if (vel[i] > 1 && !REDUCED) {
          const c = Math.min(vel[i] * dt, SMAX - slack[i]);
          slack[i] += c;
          turnHub(i, c);
          const braked = vel[i] < 1.6 * VPX;
          vel[i] =
            c < vel[i] * dt * 0.99
              ? 0
              : vel[i] * Math.exp(-dt / Math.max(0.01, braked ? 0.035 : Number(COAST) || 0.14));
        } else vel[i] = 0;
        if (slack[i] < 0) {
          const f = -slack[i];
          slack[i] = 0;
          turnHub(i, f);
          vel[i] += f / dt;
        }
        if (slack[i] > 0) {
          const w = Math.min(
            slack[i],
            slack[i] * (1 - Math.exp(-dt / Math.max(0.03, Number(TENSION) || 0.32))) + 8 * dt
          );
          slack[i] -= w;
          turnHub(i, -w);
        }
      }

      /* ---------------------------------------------------------------- Couleurs */
      const css = getComputedStyle(document.documentElement);
      const rgbOf = (nameVar, fallback) => {
        let h = (css.getPropertyValue(nameVar) || '').trim().replace('#', '');
        if (!/^[0-9a-f]{3,8}$/i.test(h)) h = fallback;
        if (h.length < 6) h = h.split('').map((c) => c + c).join('');
        return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
      };
      const TAPE_C = rgbOf('--tape', '5b2f17');
      const LEADER_C = rgbOf('--leader', 'e9e4d6');
      const HUB_C = rgbOf('--hub', 'f2eee4');
      const rgba = (c, a = 1) => `rgba(${c.map((v) => Math.round(clamp(v, 0, 255))).join(',')},${a})`;
      const shade = (c, f) => c.map((v) => (f >= 0 ? v + (255 - v) * f : v * (1 + f)));

      /* ---------------------------------------------------------------- Coque & Étiquette (Image 1 + Image 2) */
      const OUTLINE = `M10 0H342A10 10 0 0 1 352 10V214A10 10 0 0 1 342 224H255V203H233V224H190V${NOTCH}H162V224H119V203H97V224H10A10 10 0 0 1 0 214V10A10 10 0 0 1 10 0Z`;
      const holes = HUB.map(
        ([cx, cy]) =>
          `M${cx + RH + 1} ${cy}a${RH + 1} ${RH + 1} 0 1 0 ${-2 * (RH + 1)} 0a${RH + 1} ${RH + 1} 0 1 0 ${2 * (RH + 1)} 0Z`
      ).join('');
      const WINDOW =
        'M71 74H281A5 5 0 0 1 286 79V129A5 5 0 0 1 281 134H71A5 5 0 0 1 66 129V79A5 5 0 0 1 71 74Z';
      const SCREWS = [
        [13, 13, 20],
        [339, 13, 70],
        [13, 211, 115],
        [339, 211, 160],
        [176, 188, 35]
      ];
      const esc = (s) =>
        String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

      slotSvg.innerHTML = `<defs>
          <filter id="cs-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
          <linearGradient id="cs-slot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0d0f"/><stop offset="0.6" stop-color="#1d1d21"/><stop offset="1" stop-color="#28262b"/></linearGradient>
        </defs>
        <rect x="4" y="8" width="344" height="222" rx="12" fill="#141210" opacity="0.34" filter="url(#cs-blur)"/>
        <rect x="140" y="200" width="128" height="49" rx="7" fill="url(#cs-slot)"/>
        <rect x="140.5" y="200.5" width="127" height="48" rx="6.5" fill="none" stroke="#000" stroke-opacity="0.48"/>
        <path d="M146 249.4H262" stroke="#ffffff" stroke-opacity="0.55" stroke-width="0.8"/>`;

      backSvg.innerHTML = `<defs>
          <clipPath id="cs-back-clip"><path d="${OUTLINE}"/></clipPath>
        </defs>
        <g data-drop>
          <image data-bg-cover x="0" y="0" width="${W}" height="${CH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#cs-back-clip)" opacity="0.92"/>
          <path d="${OUTLINE}${holes}" fill-rule="evenodd" fill="var(--smoke)" fill-opacity="0.34"/>
          ${SCREWS.map(([sx, sy]) => `<circle cx="${sx}" cy="${sy}" r="7.4" fill="#000" fill-opacity="0.22"/>`).join('')}
          <circle cx="92" cy="190" r="3.4" fill="none" stroke="#000" stroke-opacity="0.28"/>
          <circle cx="260" cy="190" r="3.4" fill="none" stroke="#000" stroke-opacity="0.28"/>
          <path d="M8 186Q8 214 30 216M344 186Q344 214 322 216" fill="none" stroke="#000" stroke-opacity="0.25" stroke-width="1.4"/>
        </g>`;

      const screw = ([sx, sy, turn]) => `<g transform="translate(${sx} ${sy}) rotate(${turn})">
          <circle r="4.6" fill="url(#cs-screw)"/>
          <circle r="4.6" fill="none" stroke="#000" stroke-opacity="0.4" stroke-width="0.5"/>
          <path d="M-2.8 0H2.8M0 -2.8V2.8" stroke="#34353a" stroke-width="1.15" stroke-linecap="round"/>
          <path d="M-2.5 0.55H2.5M0.55 -2.5V2.5" stroke="#ffffff" stroke-opacity="0.45" stroke-width="0.4"/>
        </g>`;

      frontSvg.innerHTML = `<defs>
          <clipPath id="cs-clip"><path d="${OUTLINE}"/></clipPath>
          <clipPath id="cs-label-clip"><rect x="24" y="8" width="304" height="60" rx="4"/></clipPath>
          <clipPath id="cs-art-clip"><rect data-art-rect x="30" y="13" width="42" height="42" rx="3"/></clipPath>
          <radialGradient id="cs-screw" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffffff"/><stop offset="0.4" stop-color="#c3c6cc"/><stop offset="1" stop-color="#6d7077"/></radialGradient>
          <linearGradient id="cs-rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="0.1"/><stop offset="1" stop-color="#000000" stop-opacity="0.4"/></linearGradient>
          <linearGradient id="cs-glare" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="0.45" stop-color="#ffffff" stop-opacity="0.2"/><stop offset="0.55" stop-color="#ffffff" stop-opacity="0.25"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
          <linearGradient id="cs-paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf3e1"/><stop offset="1" stop-color="#eadbc0"/></linearGradient>
          <filter id="cs-frost" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.55 -0.18"/><feComposite in2="SourceGraphic" operator="in"/></filter>
        </defs>
        <g data-drop>
          <path d="${OUTLINE}${holes}" fill-rule="evenodd" fill="var(--smoke)" fill-opacity="0.11"/>
          <path d="${OUTLINE}${holes}${WINDOW}" fill-rule="evenodd" fill="#ffffff" fill-opacity="0.05"/>
          <path d="${OUTLINE}${holes}${WINDOW}" fill-rule="evenodd" fill="#000" filter="url(#cs-frost)" opacity="0.32"/>
          <path d="${WINDOW}" fill="none" stroke="#000" stroke-opacity="0.35" stroke-width="1.2"/>
          <path d="${WINDOW}" fill="none" stroke="#ffffff" stroke-opacity="0.28" stroke-width="0.6" transform="translate(-0.7 -0.7)"/>

          <!-- Trapèze bas de la coque + mention D90 NORMAL BIAS (Image 2) & 60 (Image 1) -->
          <path d="M52 224L67 178H285L300 224" fill="#000" fill-opacity="0.14"/>
          <path d="M52 224L67 178H285L300 224" fill="none" stroke="#000" stroke-opacity="0.32" stroke-width="1"/>
          <path d="M53.2 223L67.8 179.2H284.2" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="0.6"/>
          <text x="64" y="166" fill="#f5ebd6" fill-opacity="0.78" style="font: 700 10px 'Instrument Sans Variable', sans-serif; letter-spacing: 0.6px">60</text>
          <text x="248" y="166" text-anchor="end" fill="#f5ebd6" fill-opacity="0.92" style="font: 800 11.5px 'Instrument Sans Variable', sans-serif; letter-spacing: 0.4px">D90</text>
          <text x="252" y="161.5" fill="#f5ebd6" fill-opacity="0.75" style="font: 600 4.6px 'Instrument Sans Variable', sans-serif; letter-spacing: 0.4px">NORMAL BIAS</text>
          <text x="252" y="167.2" fill="#f5ebd6" fill-opacity="0.75" style="font: 600 4.6px 'Instrument Sans Variable', sans-serif; letter-spacing: 0.4px">120 µs EQ</text>

          ${HUB.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="${RH + 1}" fill="none" stroke="#000" stroke-opacity="0.45" stroke-width="1.1"/><circle cx="${cx}" cy="${cy}" r="${RH + 2.2}" fill="none" stroke="#ffffff" stroke-opacity="0.28" stroke-width="0.7"/>`).join('')}

          <!-- Étiquette personnalisée inspirée de l'Image 2 -->
          <g clip-path="url(#cs-label-clip)">
            <rect x="24" y="8" width="304" height="60" rx="4" fill="url(#cs-paper)"/>

            <!-- Bandes arc-en-ciel (Image 2) + bande orange signature (Image 1) -->
            <rect x="24" y="57.5" width="304" height="2.1" fill="#d43f26"/>
            <rect x="24" y="59.6" width="304" height="2.1" fill="#e66a24"/>
            <rect x="24" y="61.7" width="304" height="2.1" fill="#efb435"/>
            <rect x="24" y="63.8" width="304" height="2.1" fill="#4f9d87"/>
            <rect x="24" y="65.9" width="304" height="2.1" fill="#2c5985"/>

            <!-- Pochette carrée -->
            <rect data-art-bg x="30" y="13" width="42" height="42" rx="3" fill="#2b2723"/>
            <image data-lbl-art x="30" y="13" width="42" height="42" preserveAspectRatio="xMidYMid slice" clip-path="url(#cs-art-clip)"/>
            <rect data-art-frame x="30" y="13" width="42" height="42" rx="3" fill="none" stroke="#1c1b1f" stroke-opacity="0.28" stroke-width="0.8"/>

            <!-- Lignes et champs ARTIST / ALBUM / SONG TITLE -->
            <line data-lbl-line x1="78" y1="24.5" x2="282" y2="24.5" stroke="#5b5143" stroke-opacity="0.28" stroke-width="0.65"/>
            <line data-lbl-line x1="78" y1="38" x2="282" y2="38" stroke="#5b5143" stroke-opacity="0.28" stroke-width="0.65"/>
            <line data-lbl-line x1="78" y1="51.5" x2="282" y2="51.5" stroke="#5b5143" stroke-opacity="0.28" stroke-width="0.65"/>

            <text data-lbl-k-artist x="79" y="22.5" fill="#4a4339" style="font: 700 5.4px 'Instrument Sans Variable', sans-serif; letter-spacing: 0.4px">ARTIST:</text>
            <text data-lbl-v-artist x="115" y="22.5" fill="#1c1b1f" style="font: 600 8.8px 'Caveat Variable', 'Noto Sans Arabic Variable', sans-serif">ATLAS STUDIO</text>

            <text data-lbl-k-album x="79" y="36" fill="#4a4339" style="font: 700 5.4px 'Instrument Sans Variable', sans-serif; letter-spacing: 0.4px">ALBUM:</text>
            <text data-lbl-v-album x="115" y="36" fill="#1c1b1f" style="font: 600 8.5px 'Caveat Variable', 'Noto Sans Arabic Variable', sans-serif">—</text>

            <text data-lbl-k-title x="79" y="49.5" fill="#c94a1d" style="font: 700 5.4px 'Instrument Sans Variable', sans-serif; letter-spacing: 0.4px">SONG TITLE:</text>
            <text data-lbl-v-title x="126" y="49.5" fill="#1c1b1f" style="font: 700 9.6px 'Caveat Variable', 'Noto Sans Arabic Variable', sans-serif">—</text>

            <!-- Badge Face A + Boîtier NR (Image 2) -->
            <text data-lbl-side x="305" y="31" text-anchor="middle" fill="#1c1b1f" style="font: 800 16px 'Instrument Sans Variable', sans-serif">${esc(this.config.project?.side || 'A')}</text>
            <rect data-lbl-nr-box x="291" y="35" width="28" height="17" rx="2" fill="none" stroke="#1c1b1f" stroke-opacity="0.45" stroke-width="0.7"/>
            <text data-lbl-nr x="305" y="42.5" text-anchor="middle" fill="#1c1b1f" style="font: 700 5.5px 'Instrument Sans Variable', sans-serif">NR</text>
            <text data-lbl-onoff x="305" y="49.2" text-anchor="middle" fill="#4a4339" style="font: 600 4.1px 'Instrument Sans Variable', sans-serif">ON □ OFF</text>

            <rect x="24" y="8" width="304" height="60" rx="4" fill="none" stroke="#000" stroke-opacity="0.16" stroke-width="0.7"/>
          </g>

          <!-- Reflets dynamiques sur la coque -->
          <g clip-path="url(#cs-clip)"><g data-glare>
            <path d="M120 -20L200 -20L90 260L10 260Z" fill="url(#cs-glare)"/>
            <path d="M232 -20L246 -20L136 260L122 260Z" fill="#ffffff" fill-opacity="0.09"/>
          </g></g>
          <path d="M10 1.2H342A8.8 8.8 0 0 1 350.8 10V214A8.8 8.8 0 0 1 342 222.8M10 1.2A8.8 8.8 0 0 0 1.2 10V214A8.8 8.8 0 0 0 10 222.8" fill="none" stroke="url(#cs-rim)" stroke-width="1.2"/>
          <path d="${OUTLINE}" fill="none" stroke="#000" stroke-opacity="0.42" stroke-width="0.8"/>
          ${SCREWS.map(screw).join('')}
        </g>`;

      const drops = [backSvg, frontSvg].map((s) => s.querySelector('[data-drop]'));
      const bgCover = backSvg.querySelector('[data-bg-cover]');
      const glare = frontSvg.querySelector('[data-glare]');
      const lblArt = frontSvg.querySelector('[data-lbl-art]');
      const lblArtRect = frontSvg.querySelector('[data-art-rect]');
      const lblArtBg = frontSvg.querySelector('[data-art-bg]');
      const lblArtFrame = frontSvg.querySelector('[data-art-frame]');
      const lblSide = frontSvg.querySelector('[data-lbl-side]');
      const lblNrBox = frontSvg.querySelector('[data-lbl-nr-box]');
      const lblKArtist = frontSvg.querySelector('[data-lbl-k-artist]');
      const lblVArtist = frontSvg.querySelector('[data-lbl-v-artist]');
      const lblKAlbum = frontSvg.querySelector('[data-lbl-k-album]');
      const lblVAlbum = frontSvg.querySelector('[data-lbl-v-album]');
      const lblKTitle = frontSvg.querySelector('[data-lbl-k-title]');
      const lblVTitle = frontSvg.querySelector('[data-lbl-v-title]');
      const lblNr = frontSvg.querySelector('[data-lbl-nr]');
      const lblOnOff = frontSvg.querySelector('[data-lbl-onoff]');

      const updateLabelContent = (track) => {
        if (!track) return;
        const lang = this.i18n.getLang();
        const isRtl = lang === 'ar';
        const artistTxt = this.i18n.getTrackText(track, 'artiste');
        const albumTxt = this.i18n.getTrackText(track, 'album');
        const titleTxt = this.i18n.getTrackText(track, 'titre');

        const trim = (s, max) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

        if (track.pochette) {
          const coverUrl = safeUrl(track.pochette);
          if (bgCover) bgCover.setAttribute('href', coverUrl);
          if (lblArt) lblArt.setAttribute('href', coverUrl);
        }

        lblKArtist.textContent = this.i18n.t('labelArtist');
        lblKAlbum.textContent = this.i18n.t('labelAlbum');
        lblKTitle.textContent = this.i18n.t('labelTitle');
        lblNr.textContent = this.i18n.t('labelNR');
        lblOnOff.textContent = this.i18n.t('labelOnOff');

        const artX = isRtl ? '280' : '30';
        [lblArt, lblArtRect, lblArtBg, lblArtFrame].forEach((el) => el && el.setAttribute('x', artX));
        frontSvg.querySelectorAll('[data-lbl-line]').forEach((ln) => {
          ln.setAttribute('x1', isRtl ? '64' : '78');
          ln.setAttribute('x2', isRtl ? '274' : '282');
        });
        if (lblSide) lblSide.setAttribute('x', isRtl ? '44' : '305');
        if (lblNrBox) lblNrBox.setAttribute('x', isRtl ? '30' : '291');
        if (lblNr) lblNr.setAttribute('x', isRtl ? '44' : '305');
        if (lblOnOff) lblOnOff.setAttribute('x', isRtl ? '44' : '305');

        if (isRtl) {
          lblKArtist.setAttribute('x', '272');
          lblKArtist.setAttribute('text-anchor', 'end');
          lblVArtist.setAttribute('x', '238');
          lblVArtist.setAttribute('text-anchor', 'end');

          lblKAlbum.setAttribute('x', '272');
          lblKAlbum.setAttribute('text-anchor', 'end');
          lblVAlbum.setAttribute('x', '238');
          lblVAlbum.setAttribute('text-anchor', 'end');

          lblKTitle.setAttribute('x', '272');
          lblKTitle.setAttribute('text-anchor', 'end');
          lblVTitle.setAttribute('x', '234');
          lblVTitle.setAttribute('text-anchor', 'end');
        } else {
          lblKArtist.setAttribute('x', '79');
          lblKArtist.setAttribute('text-anchor', 'start');
          lblVArtist.setAttribute('x', '115');
          lblVArtist.setAttribute('text-anchor', 'start');

          lblKAlbum.setAttribute('x', '79');
          lblKAlbum.setAttribute('text-anchor', 'start');
          lblVAlbum.setAttribute('x', '115');
          lblVAlbum.setAttribute('text-anchor', 'start');

          lblKTitle.setAttribute('x', '79');
          lblKTitle.setAttribute('text-anchor', 'start');
          lblVTitle.setAttribute('x', '126');
          lblVTitle.setAttribute('text-anchor', 'start');
        }

        lblVArtist.textContent = trim(artistTxt, 32);
        lblVAlbum.textContent = trim(albumTxt, 36);
        lblVTitle.textContent = trim(titleTxt, 30);
      };

      /* ---------------------------------------------------------------- Canvas interne */
      const g = cv.getContext('2d');
      let k = 1;
      let packImg = null;
      let hubImg = null;
      let hubLight = null;

      function bakePack() {
        const n = Math.ceil(2 * (RMAX + 2) * k);
        const c = document.createElement('canvas');
        c.width = c.height = n;
        const im = c.getContext('2d').createImageData(n, n);
        const d = im.data;
        let seed = 9;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const rings = Float32Array.from({ length: 512 }, () => rnd() * 2 - 1);
        const ring = (u) => {
          const i = Math.floor(u);
          const f = u - i;
          const a = rings[i & 511];
          const b = rings[(i + 1) & 511];
          return a + (b - a) * f * f * (3 - 2 * f);
        };
        const mid = n / 2;
        const L = -2.2;
        for (let yy = 0; yy < n; yy++) {
          for (let xx = 0; xx < n; xx++) {
            const dx = (xx + 0.5 - mid) / k;
            const dy = (yy + 0.5 - mid) / k;
            const r = Math.hypot(dx, dy);
            if (r > RMAX + 1.5) continue;
            const a = Math.atan2(dy, dx);
            const fine = ring(r * 2.4) * 0.5 + ring(r * 0.55 + 40) * 0.5;
            const dev = (q) => {
              let v = Math.abs(a - q) % TAU;
              if (v > Math.PI) v = TAU - v;
              return v;
            };
            const near = Math.exp(-Math.pow(dev(L) / 0.42, 2));
            const far = Math.exp(-Math.pow(dev(L + Math.PI) / 0.5, 2)) * 0.45;
            const lit = (near + far) * (0.55 + 0.45 * (0.5 + 0.5 * fine));
            const o = (yy * n + xx) * 4;
            const base = 1 + 0.1 * fine;
            d[o] = TAPE_C[0] * base + 150 * lit;
            d[o + 1] = TAPE_C[1] * base + 92 * lit;
            d[o + 2] = TAPE_C[2] * base + 58 * lit;
            d[o + 3] = 255 * clamp(RMAX + 1.5 - r, 0, 1);
          }
        }
        c.getContext('2d').putImageData(im, 0, 0);
        packImg = c;
      }

      function bakeHub() {
        const n = Math.ceil(2 * (R0 + 1) * k);
        const c = document.createElement('canvas');
        c.width = c.height = n;
        const h = c.getContext('2d');
        h.setTransform(k, 0, 0, k, n / 2, n / 2);
        h.fillStyle = rgba(HUB_C);
        h.beginPath();
        h.arc(0, 0, R0, 0, TAU);
        h.arc(0, 0, RH, 0, TAU, true);
        h.fill();
        h.save();
        h.rotate(-0.4);
        h.fillStyle = rgba(shade(HUB_C, -0.16));
        h.beginPath();
        h.moveTo(R0 - 0.2, -7);
        h.lineTo(R0 - 7.5, -4.6);
        h.lineTo(R0 - 7.5, 4.6);
        h.lineTo(R0 - 0.2, 7);
        h.closePath();
        h.fill();
        h.strokeStyle = rgba(shade(HUB_C, -0.45), 0.8);
        h.lineWidth = 0.6;
        h.stroke();
        h.restore();
        h.strokeStyle = rgba(shade(HUB_C, -0.28), 0.9);
        h.lineWidth = 1.3;
        h.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const a = 1.2 + (i * TAU) / 3;
          h.beginPath();
          h.moveTo(Math.cos(a) * 25, Math.sin(a) * 25);
          h.lineTo(Math.cos(a) * 31, Math.sin(a) * 31);
          h.stroke();
        }
        h.fillStyle = '#17171a';
        h.beginPath();
        h.arc(0, 0, RH, 0, TAU);
        h.fill();
        h.fillStyle = rgba(HUB_C);
        for (let i = 0; i < 6; i++) {
          h.save();
          h.rotate((i * TAU) / 6);
          h.beginPath();
          h.moveTo(RH + 0.5, -3.2);
          h.lineTo(RH - 5.5, -1.9);
          h.quadraticCurveTo(RH - 6.6, 0, RH - 5.5, 1.9);
          h.lineTo(RH + 0.5, 3.2);
          h.closePath();
          h.fill();
          h.restore();
        }
        const sp = h.createRadialGradient(-3, -4, 1, 0, 0, 12);
        sp.addColorStop(0, '#8a8d94');
        sp.addColorStop(0.5, '#4b4d53');
        sp.addColorStop(1, '#26272b');
        h.fillStyle = sp;
        h.beginPath();
        h.arc(0, 0, 10.5, 0, TAU);
        h.fill();
        h.fillStyle = '#3c3e43';
        for (let i = 0; i < 3; i++) {
          h.save();
          h.rotate(0.52 + (i * TAU) / 3);
          h.fillRect(8, -1.6, 7.4, 3.2);
          h.restore();
        }
        h.fillStyle = '#9da0a7';
        h.beginPath();
        h.arc(0, 0, 3, 0, TAU);
        h.fill();
        hubImg = c;

        const l = document.createElement('canvas');
        l.width = l.height = n;
        const q = l.getContext('2d');
        q.setTransform(k, 0, 0, k, n / 2, n / 2);
        const rad = q.createLinearGradient(-R0, -R0, R0, R0);
        rad.addColorStop(0, 'rgba(255,255,255,0.5)');
        rad.addColorStop(0.45, 'rgba(255,255,255,0)');
        rad.addColorStop(1, 'rgba(60,40,20,0.28)');
        q.fillStyle = rad;
        q.beginPath();
        q.arc(0, 0, R0, 0, TAU);
        q.arc(0, 0, RH, 0, TAU, true);
        q.fill();
        q.strokeStyle = 'rgba(70,52,30,0.45)';
        q.lineWidth = 0.7;
        q.beginPath();
        q.arc(0, 0, R0 - 0.35, 0, TAU);
        q.stroke();
        q.strokeStyle = 'rgba(255,255,255,0.7)';
        q.lineWidth = 0.6;
        q.beginPath();
        q.arc(0, 0, R0 - 2.2, Math.PI * 1.05, Math.PI * 1.6);
        q.stroke();
        q.strokeStyle = 'rgba(0,0,0,0.4)';
        q.lineWidth = 1.2;
        q.beginPath();
        q.arc(0, 0, RH + 0.4, Math.PI * 1.1, Math.PI * 1.9);
        q.stroke();
        hubLight = l;
      }

      function pathOfSpan(sp, pts) {
        if (!sp.loose) {
          pts.push(sp.a, sp.b);
          return;
        }
        const P = (i) => [sp.px[clamp(i, 0, NP - 1)], sp.py[clamp(i, 0, NP - 1)]];
        for (let i = 0; i < NP - 1; i++) {
          const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
          for (let j = 0; j < 4; j++) {
            const t = j / 4;
            const t2 = t * t;
            const t3 = t2 * t;
            const cr = (a, b, c, d) =>
              0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
            pts.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
          }
        }
        pts.push(P(NP - 1));
      }

      function arcPts(c, r, a0, a1, pts) {
        const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.25));
        for (let i = 0; i <= n; i++) {
          const a = a0 + ((a1 - a0) * i) / n;
          pts.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]);
        }
      }

      function tapePath() {
        const pts = [];
        const lift = 3.6 * mech.eng;
        pathOfSpan(spans[0], pts);
        const b0 = spans[0].b;
        let s0 = Math.atan2(b0[1] - ROLL[0][1], b0[0] - ROLL[0][0]);
        if (s0 < 0) s0 += TAU;
        arcPts(ROLL[0], RR, s0, Math.PI / 2, pts);
        pts.push([PINS[0], YT], [HEAD_X - 13, YT - lift], [HEAD_X + 13, YT - lift], [PINS[1], YT], [CAP[0], YT]);
        const a1 = spans[1].a;
        let e = Math.atan2(a1[1] - ROLL[1][1], a1[0] - ROLL[1][0]);
        if (e > Math.PI / 2) e -= TAU;
        arcPts(ROLL[1], RR, Math.PI / 2, e, pts);
        pathOfSpan(spans[1], pts);
        return pts;
      }

      function strokeRun(pts, from, to, color) {
        if (to <= from) return;
        g.beginPath();
        let acc = 0;
        let started = false;
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, ay] = pts[i];
          const [bx, by] = pts[i + 1];
          const l = Math.hypot(bx - ax, by - ay);
          const s0 = acc;
          const s1 = acc + l;
          acc = s1;
          if (s1 < from || s0 > to || l === 0) continue;
          const f0 = clamp((from - s0) / l, 0, 1);
          const f1 = clamp((to - s0) / l, 0, 1);
          if (!started) {
            g.moveTo(ax + (bx - ax) * f0, ay + (by - ay) * f0);
            started = true;
          }
          g.lineTo(ax + (bx - ax) * f1, ay + (by - ay) * f1);
        }
        g.strokeStyle = color;
        g.stroke();
      }

      function drawTape(dy) {
        const pts = tapePath();
        let total = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        }
        const splice = x * VPX;
        g.save();
        g.translate(0, dy);
        g.lineJoin = 'round';
        g.lineCap = 'round';
        g.lineWidth = 2.2;
        strokeRun(pts, 0, Math.min(total, splice), rgba(TAPE_C));
        strokeRun(pts, splice, total, rgba(LEADER_C, 0.92));
        g.lineWidth = 0.5;
        strokeRun(pts, 0, Math.min(total, splice), rgba(shade(TAPE_C, 0.45), 0.55));
        if (splice > 0 && splice < total) {
          strokeRun(pts, splice - 2.5, splice + 2.5, 'rgba(255,255,255,0.95)');
        }
        g.restore();
      }

      function drawHub(i, dy) {
        const [cx, cy] = HUB[i];
        const r = i ? radiusR(x) : radiusL(x);
        g.save();
        g.translate(cx, cy + dy);
        g.beginPath();
        g.arc(0, 0, r, 0, TAU);
        g.save();
        g.clip();
        g.drawImage(packImg, -packImg.width / 2 / k, -packImg.height / 2 / k, packImg.width / k, packImg.height / k);
        g.restore();
        g.strokeStyle = 'rgba(20,8,2,0.55)';
        g.lineWidth = 0.8;
        g.stroke();
        g.strokeStyle = rgba(shade(TAPE_C, 0.5), 0.45);
        g.lineWidth = 0.6;
        g.beginPath();
        g.arc(0, 0, r - 1, Math.PI * 1.02, Math.PI * 1.55);
        g.stroke();
        if (i === 1) {
          g.strokeStyle = rgba(LEADER_C, 0.8);
          g.lineWidth = 1.2;
          g.beginPath();
          g.arc(0, 0, R0 + 0.6, 0, TAU);
          g.stroke();
        }
        const turn = spun[i];
        const span = Math.min(Math.abs(turn), TAU);
        const copies = REDUCED || span < 0.11 ? 1 : clamp(Math.ceil(span / 0.07), 2, 18);
        const hw = hubImg.width / k;
        for (let c = 0; c < copies; c++) {
          g.save();
          g.rotate(ang[i] - (copies > 1 ? (Math.sign(turn) * span * c) / (copies - 1) : 0));
          g.globalAlpha = 1 / (c + 1);
          g.drawImage(hubImg, -hw / 2, -hw / 2, hw, hw);
          g.restore();
        }
        g.globalAlpha = 1;
        g.drawImage(hubLight, -hw / 2, -hw / 2, hw, hw);
        g.restore();
      }

      function drawRoller(c, dy, a) {
        g.save();
        g.translate(c[0], c[1] + dy);
        const gr = g.createRadialGradient(-2, -2.4, 0.5, 0, 0, RR);
        gr.addColorStop(0, '#ffffff');
        gr.addColorStop(0.6, rgba(HUB_C));
        gr.addColorStop(1, rgba(shade(HUB_C, -0.3)));
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, RR, 0, TAU);
        g.fill();
        g.strokeStyle = 'rgba(60,46,30,0.45)';
        g.lineWidth = 0.5;
        g.stroke();
        g.rotate(a);
        g.strokeStyle = 'rgba(80,64,44,0.5)';
        g.lineWidth = 0.7;
        for (let i = 0; i < 3; i++) {
          const q = (i * TAU) / 3;
          g.beginPath();
          g.moveTo(Math.cos(q) * 2.6, Math.sin(q) * 2.6);
          g.lineTo(Math.cos(q) * 4.6, Math.sin(q) * 4.6);
          g.stroke();
        }
        g.fillStyle = '#a7aab1';
        g.beginPath();
        g.arc(0, 0, 1.5, 0, TAU);
        g.fill();
        g.restore();
      }

      function drawPad(dy) {
        const lift = 3.6 * mech.eng;
        const py = YT - 0.9 - lift + dy;
        g.save();
        g.fillStyle = 'rgba(120,124,132,0.55)';
        g.fillRect(158, YT - 15 + dy, 36, 2.2);
        g.strokeStyle = '#b48848';
        g.lineWidth = 1.1;
        g.beginPath();
        g.moveTo(148, YT - 12 + dy);
        g.quadraticCurveTo(160, YT - 12 + dy, 166, py - 3.6);
        g.lineTo(186, py - 3.6);
        g.quadraticCurveTo(192, YT - 12 + dy, 204, YT - 12 + dy);
        g.stroke();
        g.fillStyle = '#d9cdb8';
        g.fillRect(166, py - 3.8, 20, 3.8);
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(166, py - 3.8, 20, 0.9);
        g.restore();
      }

      function drawHead() {
        const lift = 3.6 * mech.eng;
        const restTop = 229;
        const top = restTop + (YT - lift + 0.9 - restTop) * mech.eng;
        g.save();
        g.fillStyle = '#2c2d32';
        g.fillRect(156, top + 14, 40, 60);
        g.fillStyle = 'rgba(255,255,255,0.1)';
        g.fillRect(156, top + 14, 40, 1);
        const hg = g.createLinearGradient(HEAD_X - 13, 0, HEAD_X + 13, 0);
        hg.addColorStop(0, '#7d8087');
        hg.addColorStop(0.3, '#e9ebef');
        hg.addColorStop(0.5, '#b9bcc3');
        hg.addColorStop(0.72, '#f6f7f9');
        hg.addColorStop(1, '#6e7178');
        g.fillStyle = hg;
        g.beginPath();
        g.moveTo(HEAD_X - 13, top + 18);
        g.lineTo(HEAD_X - 13, top + 3);
        g.quadraticCurveTo(HEAD_X - 12, top, HEAD_X - 6, top);
        g.lineTo(HEAD_X + 6, top);
        g.quadraticCurveTo(HEAD_X + 12, top, HEAD_X + 13, top + 3);
        g.lineTo(HEAD_X + 13, top + 18);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.4)';
        g.lineWidth = 0.5;
        g.stroke();
        g.fillStyle = '#26272b';
        g.fillRect(HEAD_X - 0.35, top + 0.3, 0.7, 6);
        g.fillRect(HEAD_X - 9, top + 9, 18, 1);
        g.restore();

        const cg = g.createRadialGradient(CAP[0] - 0.8, CAP[1] - 0.8, 0.2, CAP[0], CAP[1], 2.4);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(1, '#5d6067');
        g.fillStyle = cg;
        g.beginPath();
        g.arc(CAP[0], CAP[1], 2.4, 0, TAU);
        g.fill();
      }

      function drawPinch() {
        const rest = 241;
        const on = YT + PINCH + 0.6;
        const cy = rest + (on - rest) * mech.eng;
        const cx = CAP[0];
        g.save();
        g.strokeStyle = '#3a3b40';
        g.lineWidth = 4;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx - 20, cy + 26);
        g.stroke();
        g.translate(cx, cy);
        const rg = g.createRadialGradient(-2.4, -2.8, 0.6, 0, 0, PINCH);
        rg.addColorStop(0, '#55565c');
        rg.addColorStop(0.55, '#1f2023');
        rg.addColorStop(1, '#0c0c0e');
        g.fillStyle = rg;
        g.beginPath();
        g.arc(0, 0, PINCH, 0, TAU);
        g.fill();
        g.rotate(-rollA / PINCH);
        g.strokeStyle = 'rgba(255,255,255,0.13)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.arc(0, 0, PINCH - 2, 0, 1.1);
        g.stroke();
        g.fillStyle = '#9da0a7';
        g.beginPath();
        g.arc(0, 0, 2.2, 0, TAU);
        g.fill();
        g.restore();
      }

      const paint = () => {
        if (!packImg) return;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, cv.width, cv.height);
        g.setTransform(k, 0, 0, k, 0, 0);
        const dy = mech.drop;

        /* Pulsation lumineuse ambiante dérivée de l'énergie audio (§6.2.10) */
        const energy = this.audio.isPlaying() ? this.audio.getEnergy() : 0;
        if (energy > 0.04 && !REDUCED) {
          const glow = g.createRadialGradient(176, 104 + dy, 8, 176, 104 + dy, 105);
          glow.addColorStop(0, `rgba(229, 98, 42, ${(0.18 * energy).toFixed(3)})`);
          glow.addColorStop(1, 'rgba(229, 98, 42, 0)');
          g.fillStyle = glow;
          g.fillRect(60, 68 + dy, 232, 72);
        }

        drawHub(0, dy);
        drawHub(1, dy);
        drawPad(dy);
        drawRoller(ROLL[0], dy, rollA / RR);
        drawRoller(ROLL[1], dy, rollA / RR);

        g.save();
        g.beginPath();
        g.rect(140.5, 150, 127, 98.5);
        g.clip();
        drawHead();
        g.restore();

        drawTape(dy);

        g.save();
        g.beginPath();
        g.rect(140.5, 150, 127, 98.5);
        g.clip();
        drawPinch();
        g.restore();

        spun[0] = spun[1] = 0;
      };

      /* ---------------------------------------------------------------- Forme d'onde (Image 1) */
      const WAVE_BARS = 36;
      const baseHeights = Array.from({ length: WAVE_BARS }, (_, i) => {
        const s1 = Math.sin(i * 0.55 + 0.7) * 0.28;
        const s2 = Math.cos(i * 1.15 - 0.3) * 0.2;
        return clamp(0.48 + s1 + s2, 0.18, 0.95);
      });
      const waveBars = [];
      if (waveEl) {
        waveEl.innerHTML = '';
        for (let i = 0; i < WAVE_BARS; i++) {
          const bar = document.createElement('span');
          bar.className = 'wave__bar';
          bar.style.setProperty('--h', baseHeights[i].toFixed(2));
          waveEl.appendChild(bar);
          waveBars.push(bar);
        }

        const scrubWave = (clientX) => {
          const rect = waveEl.getBoundingClientRect();
          const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
          const dirRatio = this.i18n.getDir() === 'rtl' ? 1 - ratio : ratio;
          const idx = songAt(x);
          const song = SONGS[idx];
          if (!song) return;
          windTo(song.t0 + dirRatio * song.len, motor);
        };

        waveEl.addEventListener('pointerdown', (e) => {
          scrubWave(e.clientX);
        });
      }

      /* ---------------------------------------------------------------- Liste illimitée des pistes */
      let rows = [];
      let shownIdx = -1;
      let shownSec = -1;
      const renderPlaylist = () => {
        listEl.innerHTML = '';
        rows = SONGS.map((song, i) => {
          const title = this.i18n.getTrackText(song.track, 'titre');
          const artist = this.i18n.getTrackText(song.track, 'artiste');
          const durStr = song.ready ? mmss(song.len) : this.i18n.t('durationLoading');
          const li = document.createElement('li');
          li.innerHTML = `
            <button class="song" type="button">
              <span class="song__num">${String(i + 1).padStart(2, '0')}</span>
              <img class="song__thumb" src="${safeUrl(song.track.pochette)}" alt="" loading="lazy">
              <span class="song__info">
                <span class="song__name"><span class="song__mark"></span><span class="song__title"></span></span>
                <span class="song__artist"></span>
              </span>
              <span class="song__len"></span>
            </button>`;
          const btn = li.firstElementChild;
          const titleEl = btn.querySelector('.song__title');
          titleEl.textContent = title;
          btn.querySelector('.song__artist').textContent = artist;
          btn.querySelector('.song__len').textContent = durStr;
          btn.setAttribute('aria-label', this.i18n.t('playTrackAria', title, durStr));
          btn.addEventListener('click', () => {
            if (this._isActive) {
              goSong(i, true);
            } else {
              this.audio.selectTrack(i, true);
            }
          });
          listEl.append(li);
          return {
            btn,
            titleEl,
            artistEl: btn.querySelector('.song__artist'),
            lenEl: btn.querySelector('.song__len'),
            mark: btn.querySelector('.song__mark'),
            k: -1
          };
        });
        if (trackCountEl) trackCountEl.textContent = this.i18n.t('tracksCount', SONGS.length);
        shownIdx = -1;
      };

      renderPlaylist();

      /* ---------------------------------------------------------------- Mise à jour UI & texte */
      const updateFavButton = (song) => {
        if (!favBtn || !song) return;
        const isFav = this.audio.isFavorite(song.id);
        favBtn.classList.toggle('is-fav', isFav);
        favBtn.setAttribute('aria-pressed', String(isFav));
        favBtn.setAttribute('aria-label', this.i18n.t(isFav ? 'favoriteRemove' : 'favoriteAdd'));
      };

      const updateStatusLabel = () => {
        if (!statusEl) return;
        let key = 'statusReady';
        if (grab) key = 'statusManual';
        else if (wind.tw) key = 'statusWinding';
        else if (motor) {
          const song = SONGS[songAt(x)];
          key = song && x < song.t0 ? 'statusLeader' : 'statusPlaying';
        } else if (x > 0.05) {
          key = x >= END - 0.5 ? 'statusEnd' : 'statusPaused';
        }
        statusEl.textContent = this.i18n.t(key);
      };

      const drawText = () => {
        if (!SONGS.length) return;
        const i = songAt(x);
        const song = SONGS[i];
        const changed = i !== shownIdx;
        if (changed) {
          shownIdx = i;
          rows.forEach((r, j) => r.btn.classList.toggle('is-on', j === i));
          updateLabelContent(song.track);
          updateFavButton(song);
          if (motor && !wind.tw) live.textContent = this.i18n.getTrackText(song.track, 'titre');
        }

        rows.forEach((r, j) => {
          const s = SONGS[j];
          const kk = clamp((x - s.t0) / s.len, 0, 1);
          if (Math.abs(kk - r.k) > 0.0004) {
            r.k = kk;
            r.mark.style.transform = `scaleX(${kk.toFixed(4)})`;
            r.mark.style.opacity = (0.88 * Math.min(1, kk * 30)).toFixed(3);
          }
        });

        const gone = clamp(x - song.t0, 0, song.len);
        const progress = clamp(gone / song.len, 0, 1);
        const bands = this.audio.getFrequencyBands();
        const playingNow = this.audio.isPlaying();

        for (let b = 0; b < waveBars.length; b++) {
          const bar = waveBars[b];
          const ratio = b / (waveBars.length - 1);
          bar.classList.toggle('is-played', ratio <= progress);
          if (playingNow && !REDUCED) {
            const bandVal = bands[b % bands.length];
            const mod = clamp(baseHeights[b] * (0.65 + bandVal * 0.75), 0.14, 1);
            bar.style.setProperty('--h', mod.toFixed(2));
          } else {
            bar.style.setProperty('--h', baseHeights[b].toFixed(2));
          }
        }

        const sec = Math.floor(gone);
        if (sec !== shownSec || changed) {
          shownSec = sec;
          atEl.textContent = mmss(gone);
          if (durEl) durEl.textContent = song.ready ? mmss(song.len) : this.i18n.t('durationLoading');
          if (leftEl) leftEl.textContent = `${MINUS}${mmss(Math.max(0, song.len - sec))}`;
          grip.setAttribute('aria-valuenow', String(Math.round(x)));
          grip.setAttribute(
            'aria-valuetext',
            `${this.i18n.getTrackText(song.track, 'titre')}, ${mmss(gone)} / ${mmss(song.len)}`
          );
        }
        updateStatusLabel();
      };

      /* ---------------------------------------------------------------- Touches mécaniques GSAP */
      const LATCH = 0.8;
      function keyTo(name, value, how) {
        const key = KEYS[name];
        if (!key) return;
        gsap.killTweensOf(key.body);
        if (REDUCED) {
          gsap.set(key.body, { '--press': value });
          return;
        }
        if (how === 'pop') gsap.to(key.body, { '--press': value, duration: 0.62, ease: 'elastic.out(1, 0.38)' });
        else if (how === 'tap') {
          gsap.timeline()
            .to(key.body, { '--press': 1, duration: 0.07, ease: 'power2.in' })
            .to(key.body, { '--press': 0, duration: 0.6, ease: 'elastic.out(1, 0.36)' });
        } else {
          gsap.timeline()
            .to(key.body, { '--press': 1, duration: 0.07, ease: 'power2.in' })
            .to(key.body, { '--press': value, duration: 0.22, ease: 'back.out(3)' });
        }
      }

      const latch = (name, on) => {
        const key = KEYS[name];
        if (!key || key.down === on) return;
        key.down = on;
        if (name === 'play') {
          key.el.setAttribute('aria-pressed', String(on));
          key.el.setAttribute('aria-label', this.i18n.t(on ? 'playingAria' : 'playAria'));
        }
        keyTo(name, on ? LATCH : 0, on ? 'down' : 'pop');
      };

      /* ---------------------------------------------------------------- Mécanisme tête / galet / bobinage */
      let mechTl = null;
      const engage = (on) => {
        if (mechTl) mechTl.kill();
        mechTl = null;
        if (REDUCED) {
          mech.eng = on ? 1 : 0;
          mech.run = on ? 1 : 0;
          wake();
          return;
        }
        mechTl = gsap.timeline({ onComplete: () => (mechTl = null) });
        if (on) {
          mechTl
            .to(mech, { eng: 1, duration: 0.24 * (1 - mech.eng) + 0.02, ease: 'power2.out' })
            .to(mech, { run: 1, duration: 0.14, ease: 'power1.in' });
        } else {
          mechTl
            .to(mech, { run: 0, duration: 0.05, ease: 'power1.out' })
            .to(mech, { eng: 0, duration: 0.26, ease: 'power2.inOut' }, 0.02);
        }
        wake();
      };

      const stopWind = (resume) => {
        if (!wind.tw) return;
        wind.tw.kill();
        wind.tw = null;
        if (wind.key) latch(wind.key, false);
        wind.key = null;
        if (resume && motor) {
          engage(true);
          syncAudioToTape(true);
        }
      };

      const syncAudioToTape = (shouldPlay) => {
        if (!SONGS.length) return;
        const i = songAt(x);
        const song = SONGS[i];
        const offset = x - song.t0;
        if (!shouldPlay || wind.tw || grab) {
          this.audio.pause();
          return;
        }
        if (offset >= 0 && offset < song.len - 0.05) {
          lastSyncedTrack = i;
          this.audio.playTrackAt(i, offset);
        } else {
          this.audio.pause();
          if (lastSyncedTrack !== i) {
            lastSyncedTrack = i;
            this.audio.loadTrack(i, 0);
          }
        }
      };

      const windTo = (target, then) => {
        const goal = clamp(target, 0, END);
        const keyName = goal >= x ? 'ff' : 'rew';
        const other = keyName === 'ff' ? 'rew' : 'ff';
        wind.resume = then === undefined ? motor : then;
        const resume = wind.resume;
        if (wind.tw) {
          wind.tw.kill();
          wind.tw = null;
        }
        if (wind.key === other) latch(other, false);
        wind.key = keyName;
        this.audio.pause();

        if (Math.abs(goal - x) < 0.05) {
          keyTo(keyName, 0, 'tap');
          wind.key = null;
          if (resume) {
            if (!motor) play();
            else syncAudioToTape(true);
          }
          return;
        }
        latch(keyName, true);
        if (resume && !motor) {
          motor = true;
          latch('play', true);
        }
        engage(false);
        wind.x = x;
        const span = Math.abs(goal - x);
        if (REDUCED) {
          gsap.to(cv, { opacity: 0.35, duration: 0.15, yoyo: true, repeat: 1, ease: 'power1.inOut' });
        }
        wind.tw = gsap.to(wind, {
          x: goal,
          duration: REDUCED ? 0.3 : clamp(0.38 + (Number(WIND) || 1.5) * Math.sqrt(span / 230), 0.28, 4.2),
          ease: 'power2.inOut',
          onComplete: () => {
            wind.tw = null;
            latch(keyName, false);
            wind.key = null;
            if (motor) {
              if (wind.resume) {
                engage(true);
                syncAudioToTape(true);
              } else {
                stopPlay();
              }
            }
            const curSong = SONGS[songAt(x)];
            if (curSong) {
              const title = this.i18n.getTrackText(curSong.track, 'titre');
              live.textContent = motor ? `${this.i18n.t('statusPlaying')} ${title}` : title;
            }
          }
        });
        wake();
      };

      /* ---------------------------------------------------------------- Commandes clavier/touches */
      const play = () => {
        if (motor && !wind.tw) return;
        if (wind.tw) {
          motor = true;
          latch('play', true);
          wind.resume = true;
          return;
        }
        if (x >= END - 1) {
          windTo(0, true);
          return;
        }
        motor = true;
        latch('play', true);
        engage(true);
        syncAudioToTape(true);
        const song = SONGS[songAt(x)];
        if (song) live.textContent = `${this.i18n.t('statusPlaying')} ${this.i18n.getTrackText(song.track, 'titre')}`;
      };

      const stopPlay = () => {
        motor = false;
        latch('play', false);
        engage(false);
        this.audio.pause();
      };

      const pause = (fromKey) => {
        if (fromKey) keyTo('pause', 0, 'tap');
        if (wind.tw) stopWind(false);
        if (!motor) return;
        stopPlay();
        live.textContent = this.i18n.t('statusPaused');
      };

      const stopDeck = (fromKey) => {
        if (fromKey) keyTo('stop', 0, 'tap');
        if (wind.tw) stopWind(false);
        stopPlay();
        const i = songAt(x);
        const target = i === 0 ? 0 : SONGS[i].t0;
        if (Math.abs(x - target) > 0.2) {
          windTo(target, false);
        } else {
          this.audio.seek(0);
        }
        live.textContent = this.i18n.t('statusStopped');
      };

      const goSong = (i, andPlay) => {
        const idx = clamp(i, 0, LAST);
        const to = idx === 0 && x < SONGS[0].t0 + 2 ? 0 : SONGS[idx].t0;
        windTo(to, andPlay !== undefined ? andPlay : motor);
      };

      const next = () => {
        const i = songAt(x);
        if (i >= LAST) windTo(END, false);
        else goSong(i + 1);
      };

      const prev = () => {
        const i = songAt(x);
        goSong(x - SONGS[i].t0 > 3 ? i : i - 1);
      };

      const toggle = () => (motor ? pause(true) : play());

      /* Événement de fin de piste audio réelle */
      this.audio.on('ended', (endedIndex) => {
        if (!this._isActive || !motor || wind.tw || grab) return;
        const i = songAt(x);
        if (endedIndex !== i) return;
        const song = SONGS[i];
        if (this.audio.repeat === 'one') {
          x = song.t0;
          this.audio.playTrackAt(i, 0);
          return;
        }
        if (this.audio.shuffle && SONGS.length > 1) {
          const rnd = this.audio.getRandomNextIndex();
          windTo(SONGS[rnd].t0, true);
          return;
        }
        if (i < LAST) {
          /* Entre dans le silence inter-piste vers la piste suivante */
          x = Math.max(x, song.t1 + 0.05);
          this.audio.pause();
        } else if (this.audio.repeat === 'all') {
          windTo(0, true);
        } else {
          x = Math.max(x, song.t1 + 0.05);
          this.audio.pause();
        }
      });

      this.audio.on('volume', (v) => {
        if (volInput) volInput.value = String(Math.round(v * 100));
      });

      this.audio.on('favorite', () => {
        const song = SONGS[songAt(x)];
        if (song) updateFavButton(song);
      });

      this.audio.on('track', () => {
        if (!this._isActive) syncFromAudioState();
      });

      this.audio.on('state', () => {
        if (!this._isActive) syncFromAudioState();
      });

      this.audio.on('time', () => {
        if (!this._isActive) syncFromAudioState();
      });

      const syncFromAudioState = () => {
        if (!SONGS.length) return;
        const idx = clamp(this.audio.currentIndex, 0, LAST);
        const song = SONGS[idx];
        const pos = clamp(this.audio.getCurrentTime(), 0, song.len);
        const targetX = song.t0 + pos;
        const playing = this.audio.isPlaying();

        x = targetX;
        motor = playing;
        if (mechTl) {
          mechTl.kill();
          mechTl = null;
        }
        mech.eng = playing ? 1 : 0;
        mech.run = playing ? 1 : 0;
        if (KEYS.play) {
          KEYS.play.down = playing;
          KEYS.play.el.setAttribute('aria-pressed', String(playing));
          KEYS.play.el.setAttribute('aria-label', this.i18n.t(playing ? 'playingAria' : 'playAria'));
          gsap.set(KEYS.play.body, { '--press': playing ? LATCH : 0 });
        }

        spanEnds();
        straighten(spans[0]);
        straighten(spans[1]);
        shownIdx = -1;
        shownSec = -1;
        drawText();
        paint();
        if (playing && this._isActive) wake();
      };
      this._syncFromAudio = syncFromAudioState;

      this.audio.on('durations', () => {
        buildTimeline(true);
        rows.forEach((r, idx) => {
          const s = SONGS[idx];
          if (!s) return;
          const durStr = s.ready ? mmss(s.len) : this.i18n.t('durationLoading');
          r.lenEl.textContent = durStr;
          const title = this.i18n.getTrackText(s.track, 'titre');
          r.btn.setAttribute('aria-label', this.i18n.t('playTrackAria', title, durStr));
        });
        shownSec = -1;
        drawText();
        paint();
      });

      /* ---------------------------------------------------------------- Boucle d'animation */
      let awake = false;
      let light = 0;
      let lightWant = 0;
      let shownLight = null;

      const frame = (time, deltaMs) => {
        const dt = Math.min(deltaMs / 1000, 1 / 30);
        if (dt <= 0) return;

        if (grab) {
          const follow = REDUCED ? 1 : 1 - Math.exp(-dt / 0.04);
          const want = (grab.want - grab.done) * follow;
          if (Math.abs(want) > 0.00001) {
            const r = grab.i ? radiusR(x) : radiusL(x);
            const done = handTurn(grab.i, want * r);
            grab.done += (Math.sign(want) * done) / r;
            if (done < Math.abs(want * r) - 0.01) grab.done = grab.want;
          }
        }

        if (wind.tw) {
          moveTape((wind.x - x) * VPX, true);
        } else if (this._isActive && motor && mech.run > 0 && !grab) {
          const i = songAt(x);
          const song = SONGS[i];
          if (song && x >= song.t0 && x < song.t1) {
            if (this.audio.isPlaying() && this.audio.currentIndex === i) {
              const targetX = song.t0 + Math.min(this.audio.getCurrentTime(), song.len);
              const diff = targetX - x;
              if (Math.abs(diff) > 0.001) {
                moveTape(diff * VPX, true);
              }
            } else {
              moveTape(mech.run * dt * VPX, true);
              if (time - audioStartGuard > 0.35) {
                audioStartGuard = time;
                this.audio.playTrackAt(i, Math.max(0, x - song.t0));
              }
            }
          } else {
            /* Amorce transparente ou intervalle entre morceaux */
            moveTape(mech.run * dt * VPX, true);
            if (song && x >= song.t0 && x < song.t1) {
              this.audio.playTrackAt(i, Math.max(0, x - song.t0));
            }
          }

          if (x >= END - 0.001) {
            stopPlay();
            live.textContent = this.i18n.t('statusEnd');
          }
        }

        settle(0, dt);
        settle(1, dt);
        spanEnds();
        simulate(spans[0], slack[0], dt);
        simulate(spans[1], slack[1], dt);

        light += (lightWant - light) * (1 - Math.exp(-dt / 0.25));
        if (Math.abs(lightWant - light) < 0.002) light = lightWant;
        if (light !== shownLight) {
          shownLight = light;
          glare.setAttribute('transform', `translate(${(light * 46).toFixed(2)} 0)`);
        }

        paint();
        drawText();

        const moving =
          this._isActive &&
          (motor ||
            wind.tw ||
            grab ||
            mechTl ||
            spans[0].loose ||
            spans[1].loose ||
            vel[0] ||
            vel[1] ||
            slack[0] > 0 ||
            slack[1] > 0 ||
            light !== lightWant ||
            gsap.isTweening(mech));
        if (!moving) {
          gsap.ticker.remove(frame);
          awake = false;
        }
      };

      const wake = () => {
        if (awake) return;
        awake = true;
        gsap.ticker.add(frame);
      };

      /* ---------------------------------------------------------------- Manipulation au doigt / souris */
      const toDeck = (e) => {
        const r = deck.getBoundingClientRect();
        return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
      };
      const capture = (el, e) => {
        try {
          el.setPointerCapture(e.pointerId);
        } catch (err) { /* ignore */ }
      };
      const angleAround = (i, p) => Math.atan2(p[1] - HUB[i][1], p[0] - HUB[i][0]);
      const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));

      function takeReel(i, id, p) {
        grab = { i, id, last: p ? angleAround(i, p) : 0, want: 0, done: 0 };
        vel[i] = 0;
        if (wind.tw) stopWind(false);
        wake();
      }

      grip.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        this.audio.pause();
        const p = toDeck(e);
        takeReel(p[0] < W / 2 ? 0 : 1, e.pointerId, p);
        capture(grip, e);
        grip.classList.add('is-held');
      });

      grip.addEventListener('pointermove', (e) => {
        if (!grab || grab.id !== e.pointerId) return;
        const p = toDeck(e);
        const now = angleAround(grab.i, p);
        if (Math.hypot(p[0] - HUB[grab.i][0], p[1] - HUB[grab.i][1]) > 9) {
          const d = clamp(wrapPi(now - grab.last), -1.2, 1.2);
          grab.want += d * SIGN[grab.i];
        }
        grab.last = now;
      });

      const letGo = (e) => {
        if (!grab || grab.id !== e.pointerId) return;
        grab = null;
        grip.classList.remove('is-held');
        if (motor) syncAudioToTape(true);
        wake();
      };
      grip.addEventListener('pointerup', letGo);
      grip.addEventListener('pointercancel', letGo);

      /* ---------------------------------------------------------------- Touches, clavier, favoris, volume */
      Object.entries(KEYS).forEach(([name, key]) => {
        key.el.addEventListener('pointerdown', (e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          if (!REDUCED) {
            gsap.killTweensOf(key.body);
            gsap.to(key.body, { '--press': 1, duration: 0.07, ease: 'power2.in' });
          }
        });
        const back = () => {
          if (!REDUCED) keyTo(name, key.down ? LATCH : 0, 'pop');
        };
        key.el.addEventListener('pointerleave', (e) => e.buttons && back());
        key.el.addEventListener('pointercancel', back);
        key.el.addEventListener('mousedown', (e) => e.preventDefault());
      });

      KEYS.play?.el.addEventListener('click', () => {
        if (motor && !wind.tw) {
          keyTo('play', LATCH, 'down');
          return;
        }
        play();
      });
      KEYS.pause?.el.addEventListener('click', () => pause(true));
      KEYS.stop?.el.addEventListener('click', () => stopDeck(true));
      KEYS.ff?.el.addEventListener('click', () => next());
      KEYS.rew?.el.addEventListener('click', () => prev());

      favBtn?.addEventListener('click', () => {
        const song = SONGS[songAt(x)];
        if (!song) return;
        this.audio.toggleFavorite(song.id);
        updateFavButton(song);
      });

      if (volInput) {
        volInput.value = String(Math.round(this.audio.getVolume() * 100));
        volInput.addEventListener('input', () => {
          this.audio.setVolume(Number(volInput.value) / 100);
        });
      }

      grip.addEventListener('keydown', (e) => {
        const steps = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 };
        if (e.key in steps) windTo(x + steps[e.key]);
        else if (e.key === 'Home') windTo(0);
        else if (e.key === 'End') goSong(LAST);
        else return;
        e.preventDefault();
        e.stopPropagation();
      });

      window.addEventListener('keydown', (e) => {
        if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
        const onButton = e.target instanceof Element && e.target.closest('button, a, input, textarea, select');
        if ((e.key === ' ' || e.code === 'Space') && !onButton) {
          e.preventDefault();
          if (this._isActive) toggle();
          else this.audio.togglePlay();
        }
      });
      window.addEventListener('keydown', () => (document.documentElement.dataset.using = 'keys'), true);
      window.addEventListener('pointerdown', () => (document.documentElement.dataset.using = 'pointer'), true);

      root.addEventListener('pointermove', (e) => {
        const r = deck.getBoundingClientRect();
        lightWant = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1) * clamp(Number(LIGHT), 0, 3);
        wake();
      });
      root.addEventListener('pointerleave', () => {
        lightWant = 0;
        wake();
      });

      /* ---------------------------------------------------------------- Adaptation langue en direct */
      this.i18n.onChange(() => {
        const activeSong = SONGS[songAt(x)];
        updateLabelContent(activeSong?.track);
        rows.forEach((r, idx) => {
          const s = SONGS[idx];
          if (!s) return;
          const title = this.i18n.getTrackText(s.track, 'titre');
          const artist = this.i18n.getTrackText(s.track, 'artiste');
          const durStr = s.ready ? mmss(s.len) : this.i18n.t('durationLoading');
          r.titleEl.textContent = title;
          r.artistEl.textContent = artist;
          r.lenEl.textContent = durStr;
          r.btn.setAttribute('aria-label', this.i18n.t('playTrackAria', title, durStr));
        });
        if (trackCountEl) trackCountEl.textContent = this.i18n.t('tracksCount', SONGS.length);
        updateFavButton(activeSong);
        shownSec = -1;
        drawText();
      });

      /* ---------------------------------------------------------------- Taille & rendu initial */
      const fit = () => {
        const w = deck.clientWidth || W;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const want = Math.max(1, Math.round(w * dpr));
        if (want === cv.width) return;
        cv.width = want;
        cv.height = Math.round((want * H) / W);
        k = want / W;
        bakePack();
        bakeHub();
        paint();
      };
      new ResizeObserver(fit).observe(deck);

      spanEnds();
      straighten(spans[0]);
      straighten(spans[1]);
      fit();
      if (SONGS[0]) updateLabelContent(SONGS[0].track);
      drawText();

      const dropTo = (v) => {
        mech.drop = v;
        drops.forEach((d) => d.setAttribute('transform', `translate(0 ${v.toFixed(2)})`));
      };
      if (!REDUCED) {
        gsap.from(root, { y: 12, opacity: 0, duration: 0.55, ease: 'power3.out', clearProps: 'transform,opacity' });
        const fall = { v: -10 };
        dropTo(fall.v);
        gsap.timeline({ delay: 0.06, onUpdate: () => (dropTo(fall.v), paint()) })
          .to(fall, { v: 0, duration: 0.3, ease: 'power3.in' })
          .to(fall, { v: -1.6, duration: 0.1, ease: 'power2.out' })
          .to(fall, { v: 0, duration: 0.12, ease: 'power2.in' });
      }
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => paint()).catch(() => {});
      }
    }
  }

  window.AtlasCassettePlayer = AtlasCassettePlayer;
})();
