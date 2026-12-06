/**
 * ATLAS MUSIC EXPERIENCE — Lot 2 : Lecteur Vinyle (HTML2)
 * -----------------------------------------------------------------------------
 * Correctif bras de lecture articulé :
 * - Pose l'aiguille sur le sillon extérieur du vinyle dès le début de la lecture
 * - Suit la progression exacte du morceau jusqu'au dernier sillon (près de l'étiquette)
 * - Revient en position zéro (sillon extérieur) à chaque changement de chanson
 */
(() => {
  const safeUrl = (path) =>
    String(path || '')
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');

  const mmss = (s) => {
    const val = Math.max(0, Math.floor(s || 0));
    return `${String(Math.floor(val / 60)).padStart(2, '0')}:${String(val % 60).padStart(2, '0')}`;
  };

  class AtlasVinylPlayer {
    constructor({ root, audioEngine, i18n }) {
      this.root = root;
      this.audio = audioEngine;
      this.i18n = i18n;
      this._active = false;
      this._raf = null;
      this._lastTs = 0;
      this._angle = 0;
      this._vuLevel = 0;
      this._lastTrackIndex = -1;
      this._wasPlaying = false;
      this._dropUntil = 0;
      this._armAngles = { rest: -22, start: 27, end: 46 };

      this._init();
    }

    _init() {
      const r = this.root;
      if (!r) return;

      this.discBtn = r.querySelector('[data-vinyl-disc]');
      this.discSpin = r.querySelector('[data-vinyl-spin]');
      this.coverImg = r.querySelector('[data-vinyl-cover]');
      this.armEl = r.querySelector('[data-vinyl-arm]');
      this.armPivotEl = r.querySelector('.tonearm__pivot');
      this.trackTitleEl = r.querySelector('[data-vinyl-title]');
      this.trackArtistEl = r.querySelector('[data-vinyl-artist]');
      this.timeEl = r.querySelector('[data-vinyl-time]');
      this.durEl = r.querySelector('[data-vinyl-dur]');

      this.favBtn = r.querySelector('[data-vinyl-fav]');
      this.shuffleBtn = r.querySelector('[data-vinyl-shuffle]');
      this.repeatBtn = r.querySelector('[data-vinyl-repeat]');
      this.repeatBadge = r.querySelector('[data-vinyl-repeat-badge]');

      this.needleEl = r.querySelector('[data-vu-needle]');
      this.prevBtn = r.querySelector('[data-vinyl-prev]');
      this.playBtn = r.querySelector('[data-vinyl-play]');
      this.playIcon = r.querySelector('[data-vinyl-play-icon]');
      this.nextBtn = r.querySelector('[data-vinyl-next]');

      this.discBtn?.addEventListener('click', () => this.audio.togglePlay());
      this.playBtn?.addEventListener('click', () => this.audio.togglePlay());
      this.prevBtn?.addEventListener('click', () => this.audio.prevTrack());
      this.nextBtn?.addEventListener('click', () => this.audio.nextTrack());

      this.favBtn?.addEventListener('click', () => {
        const tr = this.audio.getCurrentTrack();
        if (tr) this.audio.toggleFavorite(tr.id);
      });
      this.shuffleBtn?.addEventListener('click', () => this.audio.toggleShuffle());
      this.repeatBtn?.addEventListener('click', () => this.audio.cycleRepeat());

      const refresh = () => this._syncUI();
      this.audio.on('track', () => {
        this._handleTrackChange();
        this._syncUI();
      });
      this.audio.on('state', refresh);
      this.audio.on('time', () => this._syncTime());
      this.audio.on('durations', refresh);
      this.audio.on('mode', refresh);
      this.audio.on('favorite', refresh);
      this.i18n.onChange(refresh);

      window.addEventListener('resize', () => this._computeArmGeometry());

      this._computeArmGeometry();
      this._syncUI();
    }

    setActive(active) {
      this._active = Boolean(active);
      if (this._active) {
        this._computeArmGeometry();
        this._syncUI();
        this._startLoop();
      } else {
        this._stopLoop();
      }
    }

    _computeArmGeometry() {
      if (!this.discBtn || !this.armEl || !this.armPivotEl) return;
      const platterRect = this.discBtn.getBoundingClientRect();
      const pivotRect = this.armPivotEl.getBoundingClientRect();
      if (platterRect.width < 20 || pivotRect.width < 4) return;

      const cx = platterRect.left + platterRect.width / 2;
      const cy = platterRect.top + platterRect.height / 2;
      const R = platterRect.width / 2;

      const px = pivotRect.left + pivotRect.width / 2;
      const py = pivotRect.top + pivotRect.height / 2;

      const L = Math.max(80, (this.armEl.offsetHeight || 168) - 8);
      const dx = cx - px;
      const dy = cy - py;
      const d = Math.hypot(dx, dy);
      if (d < 10) return;

      const thetaCenter = Math.atan2(-dx, dy);
      const angleForRadius = (r) => {
        const cosA = Math.max(-1, Math.min(1, (d * d + L * L - r * r) / (2 * d * L)));
        return (thetaCenter - Math.acos(cosA)) * (180 / Math.PI);
      };

      this._armAngles = {
        rest: -22,
        start: angleForRadius(R * 0.90),
        end: angleForRadius(R * 0.46)
      };
    }

    _handleTrackChange() {
      const tr = this.audio.getCurrentTrack();
      const idx = tr ? tr.index : -1;
      if (idx === this._lastTrackIndex) return;
      this._lastTrackIndex = idx;

      if (this.armEl) {
        this.armEl.classList.remove('is-tracking');
        this.armEl.style.transform = `rotate(${this._armAngles.rest.toFixed(2)}deg)`;
        this._dropUntil = performance.now() + 480;
        if (this.audio.isPlaying()) {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              if (this.audio.isPlaying()) {
                this._syncTime(true);
              }
            });
          });
        }
      }
    }

    _syncTime(forceDrop = false) {
      const pos = this.audio.getCurrentTime();
      const dur = this.audio.getCurrentDuration();
      if (this.timeEl) this.timeEl.textContent = mmss(pos);
      if (this.durEl) this.durEl.textContent = mmss(dur);

      if (this.armEl) {
        const playing = this.audio.isPlaying();
        if (playing) {
          if (!this._wasPlaying || forceDrop) {
            this.armEl.classList.remove('is-tracking');
            this._dropUntil = performance.now() + 480;
          } else if (performance.now() >= this._dropUntil) {
            this.armEl.classList.add('is-tracking');
          }
          const progress = dur > 0 ? Math.max(0, Math.min(1, pos / dur)) : 0;
          const { start, end } = this._armAngles;
          const armDeg = start + progress * (end - start);
          this.armEl.style.transform = `rotate(${armDeg.toFixed(2)}deg)`;
        } else {
          this.armEl.classList.remove('is-tracking');
          this.armEl.style.transform = `rotate(${this._armAngles.rest.toFixed(2)}deg)`;
        }
        this._wasPlaying = playing;
      }
    }

    _syncUI() {
      const tr = this.audio.getCurrentTrack();
      const playing = this.audio.isPlaying();
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (tr) {
        if (this._lastTrackIndex === -1) this._lastTrackIndex = tr.index;
        if (this.coverImg) this.coverImg.src = safeUrl(tr.pochette);
        if (this.trackTitleEl) this.trackTitleEl.textContent = this.i18n.getTrackText(tr, 'titre');
        if (this.trackArtistEl) {
          const artist = this.i18n.getTrackText(tr, 'artiste');
          const album = this.i18n.getTrackText(tr, 'album');
          this.trackArtistEl.textContent = `${artist} · ${album}`;
        }
        if (this.favBtn) {
          const isFav = this.audio.isFavorite(tr.id);
          this.favBtn.classList.toggle('is-active', isFav);
          this.favBtn.setAttribute('aria-pressed', String(isFav));
          this.favBtn.setAttribute('aria-label', this.i18n.t(isFav ? 'favoriteRemove' : 'favoriteAdd'));
        }
      }

      if (this.shuffleBtn) {
        this.shuffleBtn.classList.toggle('is-active', this.audio.shuffle);
        this.shuffleBtn.setAttribute('aria-pressed', String(this.audio.shuffle));
      }

      if (this.repeatBtn) {
        const rep = this.audio.repeat;
        this.repeatBtn.classList.toggle('is-active', rep !== 'none');
        this.repeatBtn.setAttribute('aria-label', this.i18n.t(
          rep === 'one' ? 'repeatOne' : rep === 'all' ? 'repeatAll' : 'repeatNone'
        ));
        if (this.repeatBadge) {
          this.repeatBadge.hidden = rep !== 'one';
        }
      }

      if (this.playBtn && this.playIcon) {
        this.playBtn.setAttribute('aria-pressed', String(playing));
        this.playBtn.setAttribute('aria-label', this.i18n.t(playing ? 'pauseAria' : 'playAria'));
        this.playIcon.innerHTML = playing
          ? '<path d="M7 6h3.6v12H7zM13.4 6H17v12h-3.6z"/>'
          : '<path d="M8 5.5v13l10.5-6.5z"/>';
      }

      this.root.classList.toggle('is-playing', playing && !reduced);
      this._syncTime();
    }

    _startLoop() {
      if (this._raf) return;
      this._lastTs = performance.now();
      const tick = (now) => {
        if (!this._active) {
          this._raf = null;
          return;
        }
        const dt = Math.min(0.05, Math.max(0, (now - this._lastTs) / 1000));
        this._lastTs = now;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const playing = this.audio.isPlaying();

        if (playing && !reduced && this.discSpin) {
          /* 33⅓ tours/min ≈ 200 degrés/sec */
          this._angle = (this._angle + 200 * dt) % 360;
          this.discSpin.style.transform = `rotate(${this._angle.toFixed(2)}deg)`;
        }

        const targetEnergy = playing ? this.audio.getEnergy() : 0;
        const smoothing = 1 - Math.exp(-dt / (targetEnergy > this._vuLevel ? 0.06 : 0.16));
        this._vuLevel += (targetEnergy - this._vuLevel) * smoothing;

        if (this.needleEl) {
          const deg = reduced ? (playing ? 4 : -40) : -40 + this._vuLevel * 78;
          this.needleEl.style.transform = `rotate(${deg.toFixed(2)}deg)`;
        }

        if (playing) {
          this._syncTime();
        }

        this._raf = requestAnimationFrame(tick);
      };
      this._raf = requestAnimationFrame(tick);
    }

    _stopLoop() {
      if (this._raf) {
        cancelAnimationFrame(this._raf);
        this._raf = null;
      }
    }
  }

  window.AtlasVinylPlayer = AtlasVinylPlayer;
})();
