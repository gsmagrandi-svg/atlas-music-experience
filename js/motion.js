/**
 * ATLAS MUSIC EXPERIENCE — Motion Graphique Facebook & Instagram
 * Séquence 1 : Retro Vinyl Stories (pochettes, titres, ATLAS STUDIO, hook)
 * Séquence 2 : Wear Headphones trilingue séquentiel (EN -> AR RTL -> FR)
 * Mix sonore : Double platine <audio> avec fondus enchaînés (crossfade) sur les MP3 locaux.
 */
(() => {
  const safeUrl = (path) =>
    String(path || '')
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');

  const cfg = window.ATLAS_CONFIG || { project: {}, tracks: [] };
  const tracks = cfg.tracks || [];

  const seq1El = document.querySelector('[data-seq="1"]');
  const seq2El = document.querySelector('[data-seq="2"]');
  const bar0 = document.querySelector('[data-bar="0"]');
  const bar1 = document.querySelector('[data-bar="1"]');

  const discEl = document.querySelector('[data-motion-disc]');
  const armEl = document.querySelector('[data-motion-arm]');
  const coverEl = document.querySelector('[data-motion-cover]');
  const titleEl = document.querySelector('[data-motion-title]');
  const subEl = document.querySelector('[data-motion-sub]');
  const albumLineEl = document.querySelector('[data-album-line]');
  const stripEl = document.querySelector('[data-cover-strip]');

  const hpCopyEl = document.querySelector('[data-hp-copy]');
  const hpLangEl = document.querySelector('[data-hp-lang]');
  const hpHeadEl = document.querySelector('[data-hp-headline]');
  const hpSubEl = document.querySelector('[data-hp-sub]');

  const soundPill = document.querySelector('[data-sound-pill]');
  const muteBtn = document.querySelector('[data-action="mute"]');

  const fmtBtns = document.querySelectorAll('[data-fmt]');
  fmtBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      document.body.dataset.format = btn.dataset.fmt;
      fmtBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  /* ----------------------------------------------------------------
   * Mixeur audio double platine (crossfade fluide sans coupure)
   * ---------------------------------------------------------------- */
  const CUE_OFFSETS = [18, 24, 28, 22, 26];
  class MotionAudioMixer {
    constructor(trackList) {
      this.tracks = trackList;
      this.decks = [new Audio(), new Audio()];
      this.decks.forEach((d) => {
        d.preload = 'auto';
        d.volume = 0;
      });
      this.activeDeck = 0;
      this.enabled = false;
      this.muted = false;
      this.masterVol = 0.82;
      this._fadeRaf = null;
      this._currentTrackIdx = -1;
    }

    async enable() {
      this.enabled = true;
      soundPill?.classList.add('is-hidden');
      if (this._currentTrackIdx >= 0) {
        await this.crossfadeTo(this._currentTrackIdx, this.masterVol, 0.45);
      }
    }

    setMuted(m) {
      this.muted = Boolean(m);
      if (this.muted) {
        this.decks.forEach((d) => { d.volume = 0; });
      } else if (this.enabled) {
        this.decks[this.activeDeck].volume = this.masterVol;
      }
      if (muteBtn) {
        muteBtn.textContent = this.muted ? '🔇 Muet' : '🔊 Son ON';
      }
    }

    pause() {
      this.decks.forEach((d) => {
        if (!d.paused) d.pause();
      });
    }

    async resume() {
      if (!this.enabled) return;
      const d = this.decks[this.activeDeck];
      if (d.src && d.paused) {
        try { await d.play(); } catch (e) { /* ignore */ }
      }
    }

    setAmbientLevel(level = 0.52, duration = 0.7) {
      if (!this.enabled || this.muted) return;
      const d = this.decks[this.activeDeck];
      const fromVol = d.volume;
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / (duration * 1000));
        if (!this.muted) {
          d.volume = fromVol + (level - fromVol) * t;
        }
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    async crossfadeTo(trackIdx, targetVol = this.masterVol, fadeSec = 0.55) {
      this._currentTrackIdx = trackIdx;
      const tr = this.tracks[trackIdx];
      if (!tr || !this.enabled) return;

      const outgoing = this.decks[this.activeDeck];
      const nextSlot = 1 - this.activeDeck;
      const incoming = this.decks[nextSlot];
      this.activeDeck = nextSlot;

      const srcUrl = safeUrl(tr.fichier_audio);
      if (!incoming.src.endsWith(srcUrl)) {
        incoming.src = srcUrl;
      }

      const cue = CUE_OFFSETS[trackIdx % CUE_OFFSETS.length] || 18;
      const applyCueAndPlay = async () => {
        const dur = Number.isFinite(incoming.duration) && incoming.duration > 0 ? incoming.duration : 120;
        const safeCue = Math.min(cue, Math.max(0, dur * 0.25));
        try { incoming.currentTime = safeCue; } catch (e) { /* ignore */ }
        incoming.volume = 0;
        try { await incoming.play(); } catch (e) { /* autoplay blocked */ }
      };

      if (incoming.readyState >= 1) {
        await applyCueAndPlay();
      } else {
        incoming.addEventListener('loadedmetadata', applyCueAndPlay, { once: true });
        try { await incoming.play(); } catch (e) { /* ignore */ }
      }

      if (this._fadeRaf) cancelAnimationFrame(this._fadeRaf);
      const outStartVol = outgoing.volume;
      const t0 = performance.now();

      const tick = (now) => {
        const p = Math.min(1, (now - t0) / (fadeSec * 1000));
        const easeIn = Math.sin((p * Math.PI) / 2);
        const easeOut = Math.cos((p * Math.PI) / 2);

        if (!this.muted) {
          incoming.volume = targetVol * easeIn;
          outgoing.volume = outStartVol * easeOut;
        } else {
          incoming.volume = 0;
          outgoing.volume = 0;
        }

        if (p < 1) {
          this._fadeRaf = requestAnimationFrame(tick);
        } else {
          outgoing.pause();
          outgoing.volume = 0;
        }
      };
      this._fadeRaf = requestAnimationFrame(tick);
    }
  }

  const mixer = new MotionAudioMixer(tracks);

  /* Miniatures des pochettes */
  const thumbs = [];
  if (stripEl) {
    tracks.forEach((tr) => {
      const img = document.createElement('img');
      img.className = 'cover-thumb';
      img.src = safeUrl(tr.pochette);
      img.alt = tr.titre || '';
      stripEl.appendChild(img);
      thumbs.push(img);
    });
  }

  const showTrack = (idx) => {
    const tr = tracks[idx];
    if (!tr) return;
    if (coverEl) coverEl.src = safeUrl(tr.pochette);
    if (titleEl) titleEl.textContent = tr.traductions?.fr?.titre || tr.titre || '';
    if (subEl) subEl.textContent = `${tr.artiste || 'ATLAS STUDIO'} · ${tr.traductions?.en?.titre || ''}`;
    if (albumLineEl) albumLineEl.textContent = tr.traductions?.fr?.album || 'Mille couleurs, une seule âme';
    thumbs.forEach((t, i) => t.classList.toggle('is-active', i === idx));
    mixer.crossfadeTo(idx, mixer.masterVol, 0.55);
  };

  const HEADPHONES_STEPS = [
    {
      lang: 'EN',
      dir: 'ltr',
      headline: 'Wear Headphones',
      sub: 'For the full ATLAS STUDIO experience'
    },
    {
      lang: 'AR',
      dir: 'rtl',
      headline: 'ارتدِ سماعات الرأس',
      sub: 'لتجربة ATLAS STUDIO الكاملة — ألف لون وروح واحدة'
    },
    {
      lang: 'FR',
      dir: 'ltr',
      headline: 'Mettez votre casque',
      sub: "Pour vivre l'expérience ATLAS STUDIO"
    }
  ];

  const showHeadphoneLang = (step) => {
    if (!hpCopyEl) return;
    hpCopyEl.setAttribute('dir', step.dir);
    if (hpLangEl) hpLangEl.textContent = step.lang;
    if (hpHeadEl) hpHeadEl.textContent = step.headline;
    if (hpSubEl) hpSubEl.textContent = step.sub;
  };

  const activateSeq = (num) => {
    seq1El?.classList.toggle('is-active', num === 1);
    seq2El?.classList.toggle('is-active', num === 2);
  };

  /* Rotation continue du vinyle & pulsation casque */
  if (window.gsap) {
    gsap.to(discEl, { rotation: 360, duration: 3.2, ease: 'none', repeat: -1 });
    gsap.to('.hp-ring--1', { scale: 1.28, opacity: 0, duration: 1.4, repeat: -1, ease: 'power1.out' });
    gsap.to('.hp-ring--2', { scale: 1.45, opacity: 0, duration: 1.4, delay: 0.45, repeat: -1, ease: 'power1.out' });
  }

  let master = null;
  const STEP_DUR = 2.4;
  const buildTimeline = () => {
    if (master) master.kill();
    const gsapRef = window.gsap;
    if (!gsapRef) {
      showTrack(0);
      showHeadphoneLang(HEADPHONES_STEPS[0]);
      return;
    }

    master = gsapRef.timeline({ repeat: -1 });

    /* Séquence 1 : Retro Vinyl Stories + crossfade entre chaque morceau */
    master.call(() => {
      activateSeq(1);
      gsapRef.set(bar0, { width: '0%' });
      gsapRef.set(bar1, { width: '0%' });
    });
    master.fromTo(armEl, { rotation: -12 }, { rotation: 24, duration: 0.55, ease: 'power2.out' });

    const seq1Count = Math.max(1, tracks.length);
    tracks.forEach((_, idx) => {
      master.call(() => {
        showTrack(idx);
        gsapRef.fromTo('.track-callout', { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.42, ease: 'power2.out' });
      });
      master.to(bar0, { width: `${((idx + 1) / seq1Count) * 100}%`, duration: STEP_DUR, ease: 'none' });
    });

    /* Séquence 2 : Wear Headphones (EN -> AR RTL -> FR) + fond sonore feutré puis montée CTA */
    master.call(() => {
      activateSeq(2);
      mixer.setAmbientLevel(0.48, 0.7);
    });
    HEADPHONES_STEPS.forEach((step, idx) => {
      master.call(() => {
        showHeadphoneLang(step);
        gsapRef.fromTo(hpCopyEl, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.42, ease: 'power2.out' });
        if (idx === HEADPHONES_STEPS.length - 1) {
          mixer.setAmbientLevel(0.84, 0.9);
        }
      });
      master.to(bar1, {
        width: `${((idx + 1) / HEADPHONES_STEPS.length) * 100}%`,
        duration: 2.2,
        ease: 'none'
      });
    });

    master.fromTo('[data-motion-cta]', { scale: 1 }, { scale: 1.03, duration: 0.35, yoyo: true, repeat: 1 });
  };

  buildTimeline();

  const startWithSound = async () => {
    await mixer.enable();
    master?.restart();
  };

  soundPill?.addEventListener('click', startWithSound);
  document.querySelector('[data-action="sound-start"]')?.addEventListener('click', startWithSound);
  muteBtn?.addEventListener('click', () => mixer.setMuted(!mixer.muted));

  document.querySelector('[data-action="replay"]')?.addEventListener('click', async () => {
    await mixer.enable();
    master?.restart();
  });
  document.querySelector('[data-action="pause"]')?.addEventListener('click', (e) => {
    if (!master) return;
    const paused = !master.paused();
    master.paused(paused);
    if (paused) mixer.pause();
    else mixer.resume();
    e.currentTarget.textContent = paused ? 'Reprendre' : 'Pause';
  });
  document.querySelector('[data-action="seq1"]')?.addEventListener('click', async () => {
    await mixer.enable();
    master?.seek(0).play();
  });
  document.querySelector('[data-action="seq2"]')?.addEventListener('click', async () => {
    await mixer.enable();
    const seq2Start = 0.55 + Math.max(1, tracks.length) * STEP_DUR;
    master?.seek(seq2Start).play();
  });
})();
