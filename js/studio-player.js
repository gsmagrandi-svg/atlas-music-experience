/**
 * ATLAS MUSIC EXPERIENCE — Lot 2 : Lecteur Studio (N8)
 * -----------------------------------------------------------------------------
 * Reproduit fidèlement le smartphone droit de l'Image 1 :
 * - Analyseur de spectre LED segmenté en barres (60, 250, 1K, 4K, 12K, 16K Hz)
 * - 5 curseurs verticaux d'égalisation (-12 à +12 dB) reliés au moteur audio
 * - Bouton de volume rotatif métallique avec arc gradué en pointillés
 * - Contrôles rapides lecture / piste synchronisés sur le moteur audio unique
 */
(() => {
  const mmss = (s) => {
    const val = Math.max(0, Math.floor(s || 0));
    return `${String(Math.floor(val / 60)).padStart(2, '0')}:${String(val % 60).padStart(2, '0')}`;
  };

  class AtlasStudioPlayer {
    constructor({ root, audioEngine, i18n }) {
      this.root = root;
      this.audio = audioEngine;
      this.i18n = i18n;
      this._active = false;
      this._raf = null;
      this._peaks = [0, 0, 0, 0, 0, 0];
      this._levels = [0, 0, 0, 0, 0, 0];

      this._init();
    }

    _init() {
      const r = this.root;
      if (!r) return;

      this.spectrumEl = r.querySelector('[data-studio-spectrum]');
      this.eqInputs = [...r.querySelectorAll('[data-eq-band]')];
      this.eqValueEls = [...r.querySelectorAll('[data-eq-val]')];
      this.eqResetBtn = r.querySelector('[data-eq-reset]');

      this.knobEl = r.querySelector('[data-studio-knob]');
      this.knobDial = r.querySelector('[data-studio-knob-dial]');
      this.knobValEl = r.querySelector('[data-studio-vol-val]');

      this.titleEl = r.querySelector('[data-studio-title]');
      this.timeEl = r.querySelector('[data-studio-time]');
      this.prevBtn = r.querySelector('[data-studio-prev]');
      this.playBtn = r.querySelector('[data-studio-play]');
      this.playIcon = r.querySelector('[data-studio-play-icon]');
      this.nextBtn = r.querySelector('[data-studio-next]');

      this._buildSpectrumLeds();
      this._bindEqualizer();
      this._bindRotaryKnob();

      this.prevBtn?.addEventListener('click', () => this.audio.prevTrack());
      this.playBtn?.addEventListener('click', () => this.audio.togglePlay());
      this.nextBtn?.addEventListener('click', () => this.audio.nextTrack());

      const sync = () => this._syncUI();
      this.audio.on('track', sync);
      this.audio.on('state', sync);
      this.audio.on('time', () => this._syncTime());
      this.audio.on('durations', sync);
      this.audio.on('volume', (v) => this._syncKnobVisual(v));
      this.audio.on('eq', (gains) => this._syncEqVisual(gains));
      this.i18n.onChange(sync);

      this._syncUI();
      this._syncKnobVisual(this.audio.getVolume());
      this._syncEqVisual(this.audio.getEqGains());
    }

    _buildSpectrumLeds() {
      if (!this.spectrumEl) return;
      const freqs = ['60', '250', '1K', '4K', '12K', '16K'];
      const LEDS_PER_COL = 12;
      this.columns = [];

      this.spectrumEl.innerHTML = '';
      freqs.forEach((label) => {
        const col = document.createElement('div');
        col.className = 'spec-col';
        const stack = document.createElement('div');
        stack.className = 'spec-leds';
        const leds = [];
        for (let i = 0; i < LEDS_PER_COL; i++) {
          const led = document.createElement('span');
          led.className = 'spec-led';
          stack.appendChild(led);
          leds.push(led);
        }
        const lbl = document.createElement('span');
        lbl.className = 'spec-freq';
        lbl.textContent = label;
        col.append(stack, lbl);
        this.spectrumEl.appendChild(col);
        this.columns.push(leds);
      });
    }

    _bindEqualizer() {
      this.eqInputs.forEach((input) => {
        const idx = Number(input.dataset.eqBand);
        input.addEventListener('input', () => {
          this.audio.setEqBand(idx, Number(input.value));
        });
        input.addEventListener('dblclick', () => {
          this.audio.setEqBand(idx, 0);
        });
      });

      this.eqResetBtn?.addEventListener('click', () => {
        this.audio.resetEq();
      });
    }

    _syncEqVisual(gains) {
      this.eqInputs.forEach((input, idx) => {
        const g = gains[idx] ?? 0;
        input.value = String(g);
        if (this.eqValueEls[idx]) {
          this.eqValueEls[idx].textContent = `${g > 0 ? '+' : ''}${Math.round(g)}`;
        }
      });
    }

    _bindRotaryKnob() {
      if (!this.knobEl) return;
      let dragging = false;
      let startY = 0;
      let startVol = 0.85;

      const applyVol = (v) => {
        const clamped = Math.max(0, Math.min(1, v));
        this.audio.setVolume(clamped);
      };

      this.knobEl.addEventListener('pointerdown', (e) => {
        dragging = true;
        startY = e.clientY;
        startVol = this.audio.getVolume();
        try { this.knobEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      });

      this.knobEl.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const delta = (startY - e.clientY) / 140;
        applyVol(startVol + delta);
      });

      const stopDrag = () => {
        dragging = false;
      };
      this.knobEl.addEventListener('pointerup', stopDrag);
      this.knobEl.addEventListener('pointercancel', stopDrag);

      this.knobEl.addEventListener('wheel', (e) => {
        e.preventDefault();
        const step = e.deltaY < 0 ? 0.04 : -0.04;
        applyVol(this.audio.getVolume() + step);
      }, { passive: false });

      this.knobEl.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
          e.preventDefault();
          applyVol(this.audio.getVolume() + 0.05);
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
          e.preventDefault();
          applyVol(this.audio.getVolume() - 0.05);
        }
      });
    }

    _syncKnobVisual(v) {
      const deg = -135 + v * 270;
      if (this.knobDial) {
        this.knobDial.style.transform = `rotate(${deg.toFixed(1)}deg)`;
      }
      if (this.knobValEl) {
        this.knobValEl.textContent = `${Math.round(v * 100)}%`;
      }
      if (this.knobEl) {
        this.knobEl.setAttribute('aria-valuenow', String(Math.round(v * 100)));
      }
    }

    _syncTime() {
      if (!this.timeEl) return;
      const pos = this.audio.getCurrentTime();
      const dur = this.audio.getCurrentDuration();
      this.timeEl.textContent = `${mmss(pos)} / ${mmss(dur)}`;
    }

    _syncUI() {
      const tr = this.audio.getCurrentTrack();
      const playing = this.audio.isPlaying();
      if (this.titleEl && tr) {
        this.titleEl.textContent = this.i18n.getTrackText(tr, 'titre');
      }
      if (this.playBtn && this.playIcon) {
        this.playBtn.setAttribute('aria-pressed', String(playing));
        this.playBtn.setAttribute('aria-label', this.i18n.t(playing ? 'pauseAria' : 'playAria'));
        this.playIcon.innerHTML = playing
          ? '<path d="M7 6h3.6v12H7zM13.4 6H17v12h-3.6z"/>'
          : '<path d="M8 5.5v13l10.5-6.5z"/>';
      }
      this._syncTime();
    }

    setActive(active) {
      this._active = Boolean(active);
      if (this._active) {
        this._syncUI();
        this._syncKnobVisual(this.audio.getVolume());
        this._syncEqVisual(this.audio.getEqGains());
        this._startLoop();
      } else {
        this._stopLoop();
      }
    }

    _startLoop() {
      if (this._raf) return;
      const tick = () => {
        if (!this._active) {
          this._raf = null;
          return;
        }
        const bands = this.audio.getFrequencyBands();
        const playing = this.audio.isPlaying();
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (this.columns) {
          this.columns.forEach((leds, cIdx) => {
            const target = playing ? bands[cIdx] : 0.04;
            this._levels[cIdx] += (target - this._levels[cIdx]) * (reduced ? 0.5 : 0.28);
            const litCount = Math.round(this._levels[cIdx] * leds.length);
            if (litCount >= this._peaks[cIdx]) {
              this._peaks[cIdx] = litCount;
            } else {
              this._peaks[cIdx] = Math.max(0, this._peaks[cIdx] - 0.12);
            }
            const peakIdx = Math.min(leds.length - 1, Math.floor(this._peaks[cIdx]));
            leds.forEach((led, idx) => {
              const on = idx < litCount;
              const isPeak = playing && idx === peakIdx && this._peaks[cIdx] >= 1;
              led.classList.toggle('is-on', on);
              led.classList.toggle('is-peak', isPeak && !on);
            });
          });
        }

        if (playing) this._syncTime();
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

  window.AtlasStudioPlayer = AtlasStudioPlayer;
})();
