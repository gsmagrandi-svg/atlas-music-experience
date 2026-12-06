/**
 * ATLAS MUSIC EXPERIENCE — Moteur Audio Unique (N5)
 * -----------------------------------------------------------------------------
 * Source audio unique partagée entre les trois lecteurs (Cassette, Vinyle, Studio).
 * - Aucune limite de 7 morceaux.
 * - Durées lues dynamiquement depuis les fichiers MP3/WAV réels.
 * - Changer de lecteur ne coupe jamais le son et conserve la position exacte.
 * - Analyse fréquentielle Web Audio (60, 250, 1K, 4K, 12K, 16K Hz) + EQ 5 bandes
 *   actifs sous HTTP/HTTPS/Instant Games, avec repli sûr sous file://.
 */
(() => {
  const safeUrl = (path) =>
    String(path || '')
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');

  class AtlasAudioEngine {
    constructor(tracks = []) {
      this.tracks = tracks.map((t, idx) => ({
        ...t,
        index: idx,
        duration: 180,
        durationReady: false,
        durationError: false
      }));

      this.currentIndex = 0;
      this.volume = 0.85;
      this.shuffle = false;
      this.repeat = 'all'; // 'none' | 'one' | 'all'
      this.favorites = this._loadFavorites();
      this.eqGains = [0, 0, 0, 0, 0]; // 60, 250, 1K, 4K, 12K Hz (-12..+12 dB)
      this.activeReader = 'cassette';

      this._audio = new Audio();
      this._audio.preload = 'auto';
      this._audio.volume = this.volume;

      this._isFileProtocol = window.location.protocol === 'file:';
      this._ctx = null;
      this._source = null;
      this._analyser = null;
      this._filters = [];
      this._freqData = null;

      this._listeners = new Map();
      this._loadedTrackIndex = -1;
      this._pendingSeek = null;

      this._bindAudioEvents();
      this._probeAllDurations();
      if (this.tracks.length) {
        this.loadTrack(0, 0);
      }
    }

    on(event, fn) {
      if (!this._listeners.has(event)) this._listeners.set(event, new Set());
      this._listeners.get(event).add(fn);
      return () => this._listeners.get(event)?.delete(fn);
    }

    _emit(event, payload) {
      this._listeners.get(event)?.forEach((fn) => fn(payload));
    }

    setActiveReader(name) {
      this.activeReader = name || 'cassette';
      this._emit('reader', this.activeReader);
    }

    _loadFavorites() {
      try {
        const raw = localStorage.getItem('atlas_favorites');
        return new Set(raw ? JSON.parse(raw) : []);
      } catch (e) {
        return new Set();
      }
    }

    _saveFavorites() {
      try {
        localStorage.setItem('atlas_favorites', JSON.stringify([...this.favorites]));
      } catch (e) { /* ignore */ }
    }

    _bindAudioEvents() {
      const a = this._audio;
      a.addEventListener('loadedmetadata', () => {
        const tr = this.tracks[this.currentIndex];
        if (tr && Number.isFinite(a.duration) && a.duration > 0) {
          const changed = Math.abs(tr.duration - a.duration) > 0.05 || !tr.durationReady;
          tr.duration = a.duration;
          tr.durationReady = true;
          if (changed) this._emit('durations', this.tracks);
        }
        if (this._pendingSeek !== null) {
          const target = Math.max(0, Math.min(this._pendingSeek, a.duration || this._pendingSeek));
          this._pendingSeek = null;
          try {
            a.currentTime = target;
          } catch (e) { /* ignore */ }
        }
      });

      a.addEventListener('play', () => this._emit('state', this.getState()));
      a.addEventListener('pause', () => this._emit('state', this.getState()));
      a.addEventListener('timeupdate', () => this._emit('time', this.getState()));
      a.addEventListener('ended', () => {
        const endedIdx = this.currentIndex;
        this._emit('ended', endedIdx);
        /* Lorsque Vinyle ou Studio est actif, le moteur gère l'enchaînement automatiquement */
        if (this.activeReader !== 'cassette') {
          this._handleAutoAdvance();
        }
      });
      a.addEventListener('error', () => {
        const tr = this.tracks[this.currentIndex];
        if (tr) tr.durationError = true;
        this._emit('error', { index: this.currentIndex, track: tr });
      });
    }

    _handleAutoAdvance() {
      if (!this.tracks.length) return;
      if (this.repeat === 'one') {
        this.playTrackAt(this.currentIndex, 0);
        return;
      }
      if (this.shuffle && this.tracks.length > 1) {
        const nextIdx = this.getRandomNextIndex();
        this.playTrackAt(nextIdx, 0);
        return;
      }
      if (this.currentIndex < this.tracks.length - 1) {
        this.playTrackAt(this.currentIndex + 1, 0);
      } else if (this.repeat === 'all') {
        this.playTrackAt(0, 0);
      } else {
        this.pause();
        this.seek(0);
        this._emit('state', this.getState());
      }
    }

    getRandomNextIndex() {
      if (this.tracks.length <= 1) return 0;
      let nextIdx = this.currentIndex;
      while (nextIdx === this.currentIndex) {
        nextIdx = Math.floor(Math.random() * this.tracks.length);
      }
      return nextIdx;
    }

    /**
     * Sonde les métadonnées réelles de chaque piste sans bloquer l'interface.
     */
    _probeAllDurations() {
      this.tracks.forEach((track) => {
        const probe = new Audio();
        probe.preload = 'metadata';
        probe.src = safeUrl(track.fichier_audio);
        const cleanup = () => {
          probe.removeAttribute('src');
          probe.load();
        };
        probe.addEventListener('loadedmetadata', () => {
          if (Number.isFinite(probe.duration) && probe.duration > 0) {
            track.duration = probe.duration;
            track.durationReady = true;
            this._emit('durations', this.tracks);
          }
          cleanup();
        }, { once: true });
        probe.addEventListener('error', () => {
          track.durationError = true;
          cleanup();
        }, { once: true });
      });
    }

    _ensureWebAudio() {
      if (this._isFileProtocol || this._ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this._ctx = new AudioCtx();
        this._source = this._ctx.createMediaElementSource(this._audio);
        const freqs = [60, 250, 1000, 4000, 12000];
        this._filters = freqs.map((f, i) => {
          const bq = this._ctx.createBiquadFilter();
          bq.type = i === 0 ? 'lowshelf' : i === freqs.length - 1 ? 'highshelf' : 'peaking';
          bq.frequency.value = f;
          bq.Q.value = 1.0;
          bq.gain.value = this.eqGains[i];
          return bq;
        });
        this._analyser = this._ctx.createAnalyser();
        this._analyser.fftSize = 256;
        this._analyser.smoothingTimeConstant = 0.78;
        this._freqData = new Uint8Array(this._analyser.frequencyBinCount);

        let node = this._source;
        for (const f of this._filters) {
          node.connect(f);
          node = f;
        }
        node.connect(this._analyser);
        this._analyser.connect(this._ctx.destination);
      } catch (e) {
        this._ctx = null;
      }
    }

    loadTrack(index, timeInTrack = 0) {
      if (!this.tracks.length) return;
      const idx = Math.max(0, Math.min(this.tracks.length - 1, index));
      const track = this.tracks[idx];
      const sameTrack = this._loadedTrackIndex === idx;
      this.currentIndex = idx;

      if (!sameTrack) {
        this._loadedTrackIndex = idx;
        this._pendingSeek = timeInTrack > 0 ? timeInTrack : null;
        this._audio.src = safeUrl(track.fichier_audio);
        this._audio.load();
        this._emit('track', { index: idx, track });
        this._emit('state', this.getState());
      } else if (Number.isFinite(timeInTrack)) {
        this.seek(timeInTrack);
      }
    }

    async playTrackAt(index, timeInTrack = 0) {
      this._ensureWebAudio();
      if (this._ctx && this._ctx.state === 'suspended') {
        try { await this._ctx.resume(); } catch (e) { /* ignore */ }
      }
      if (index !== this._loadedTrackIndex) {
        this.loadTrack(index, timeInTrack);
      } else if (Number.isFinite(timeInTrack) && Math.abs((this._audio.currentTime || 0) - timeInTrack) > 0.12) {
        this.seek(timeInTrack);
      }
      if (this._audio.paused) {
        try {
          await this._audio.play();
        } catch (err) {
          this._emit('play-blocked', err);
        }
      }
    }

    async play() {
      return this.playTrackAt(this.currentIndex, this.getCurrentTime());
    }

    pause() {
      if (!this._audio.paused) {
        this._audio.pause();
      }
    }

    togglePlay() {
      if (this.isPlaying()) this.pause();
      else this.play();
    }

    stop() {
      this.pause();
      this.seek(0);
      this._emit('state', this.getState());
    }

    selectTrack(index, autoplay = true) {
      if (autoplay) return this.playTrackAt(index, 0);
      this.loadTrack(index, 0);
      return Promise.resolve();
    }

    nextTrack() {
      if (!this.tracks.length) return;
      const wasPlaying = this.isPlaying();
      let nextIdx = this.currentIndex + 1;
      if (this.shuffle && this.tracks.length > 1) {
        nextIdx = this.getRandomNextIndex();
      } else if (nextIdx >= this.tracks.length) {
        nextIdx = 0;
      }
      if (wasPlaying) this.playTrackAt(nextIdx, 0);
      else this.loadTrack(nextIdx, 0);
    }

    prevTrack() {
      if (!this.tracks.length) return;
      const wasPlaying = this.isPlaying();
      if (this.getCurrentTime() > 3) {
        this.seek(0);
        if (wasPlaying) this.play();
        return;
      }
      let prevIdx = this.currentIndex - 1;
      if (prevIdx < 0) prevIdx = this.tracks.length - 1;
      if (wasPlaying) this.playTrackAt(prevIdx, 0);
      else this.loadTrack(prevIdx, 0);
    }

    seek(seconds) {
      const dur = this.getCurrentDuration();
      const target = Math.max(0, Math.min(seconds, dur || seconds));
      if (this._audio.readyState >= 1) {
        try {
          this._audio.currentTime = target;
        } catch (e) {
          this._pendingSeek = target;
        }
      } else {
        this._pendingSeek = target;
      }
      this._emit('time', this.getState());
    }

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, Number(v) || 0));
      this._audio.volume = this.volume;
      this._emit('volume', this.volume);
    }

    getVolume() {
      return this.volume;
    }

    setEqBand(bandIdx, gainDb) {
      if (bandIdx < 0 || bandIdx >= this.eqGains.length) return;
      const g = Math.max(-12, Math.min(12, Number(gainDb) || 0));
      this.eqGains[bandIdx] = g;
      if (this._filters[bandIdx]) {
        this._filters[bandIdx].gain.value = g;
      }
      this._emit('eq', [...this.eqGains]);
    }

    resetEq() {
      this.eqGains.forEach((_, idx) => this.setEqBand(idx, 0));
    }

    getEqGains() {
      return [...this.eqGains];
    }

    isWebAudioActive() {
      return Boolean(this._analyser && !this._isFileProtocol);
    }

    isPlaying() {
      return !this._audio.paused && !this._audio.ended;
    }

    getCurrentTime() {
      return Number.isFinite(this._audio.currentTime) ? this._audio.currentTime : 0;
    }

    getCurrentDuration() {
      const tr = this.tracks[this.currentIndex];
      if (Number.isFinite(this._audio.duration) && this._audio.duration > 0) {
        return this._audio.duration;
      }
      return tr ? tr.duration : 180;
    }

    getCurrentTrack() {
      return this.tracks[this.currentIndex] || null;
    }

    getTracks() {
      return this.tracks;
    }

    isFavorite(trackId) {
      return this.favorites.has(trackId);
    }

    toggleFavorite(trackId) {
      if (!trackId) return false;
      if (this.favorites.has(trackId)) this.favorites.delete(trackId);
      else this.favorites.add(trackId);
      this._saveFavorites();
      this._emit('favorite', { trackId, favorite: this.favorites.has(trackId) });
      return this.favorites.has(trackId);
    }

    toggleShuffle() {
      this.shuffle = !this.shuffle;
      this._emit('mode', this.getState());
      return this.shuffle;
    }

    cycleRepeat() {
      const order = ['all', 'one', 'none'];
      this.repeat = order[(order.indexOf(this.repeat) + 1) % order.length];
      this._emit('mode', this.getState());
      return this.repeat;
    }

    /**
     * Retourne les 6 bandes de fréquence [60, 250, 1K, 4K, 12K, 16K] entre 0 et 1.
     */
    getFrequencyBands() {
      if (this._analyser && this._freqData && this.isPlaying()) {
        this._analyser.getByteFrequencyData(this._freqData);
        const sample = (a, b) => {
          let sum = 0;
          const end = Math.min(this._freqData.length - 1, b);
          for (let i = a; i <= end; i++) sum += this._freqData[i];
          return sum / Math.max(1, (end - a + 1) * 255);
        };
        return [
          sample(0, 2),
          sample(3, 7),
          sample(8, 18),
          sample(19, 42),
          sample(43, 85),
          sample(86, 127)
        ];
      }

      if (!this.isPlaying()) {
        return [0.05, 0.05, 0.05, 0.05, 0.05, 0.05];
      }

      /* Repli fluide synchronisé sur le temps audio lorsque ouvert directement via file:// */
      const t = this.getCurrentTime();
      const v = 0.35 + 0.65 * this.volume;
      return [0, 1, 2, 3, 4, 5].map((i) => {
        const eqIdx = Math.min(4, i);
        const eqBoost = 1 + (this.eqGains[eqIdx] || 0) / 24;
        const wave =
          0.5 +
          0.28 * Math.sin(t * (3.8 + i * 1.35) + i * 0.9) +
          0.22 * Math.cos(t * (7.1 + i * 0.8) - i * 1.4);
        return Math.max(0.06, Math.min(1, wave * v * eqBoost));
      });
    }

    getEnergy() {
      const bands = this.getFrequencyBands();
      return bands.reduce((acc, b) => acc + b, 0) / bands.length;
    }

    getState() {
      return {
        currentIndex: this.currentIndex,
        isPlaying: this.isPlaying(),
        position: this.getCurrentTime(),
        duration: this.getCurrentDuration(),
        volume: this.volume,
        shuffle: this.shuffle,
        repeat: this.repeat,
        activeReader: this.activeReader
      };
    }
  }

  window.AtlasAudioEngine = AtlasAudioEngine;
})();
