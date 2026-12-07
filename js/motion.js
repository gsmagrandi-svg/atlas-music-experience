/**
 * ATLAS MUSIC EXPERIENCE — Motion Graphique Finale (Prototype A : Kinetic Cassette & Polaroid Flip)
 * Séquence 1 : Cassette animée + cartes Polaroid des morceaux + mix audio MP3 enchaîné
 * Séquence 2 : Wear Headphones trilingue séquentiel (EN -> AR RTL -> FR)
 */
(() => {
  const safeUrl = (path) =>
    String(path || '')
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');

  const cfg = window.ATLAS_CONFIG || { tracks: [] };
  const allTracks = cfg.tracks || [];
  const featuredIndices = [0, 1, 2, 3, 5, 7].filter((i) => i < allTracks.length);
  const featured = featuredIndices.map((i) => ({ ...allTracks[i], _origIdx: i }));

  const seq1El = document.querySelector('[data-seq="1"]');
  const seq2El = document.querySelector('[data-seq="2"]');
  const bar0 = document.querySelector('[data-bar="0"]');
  const bar1 = document.querySelector('[data-bar="1"]');

  const polImg = document.querySelector('[data-pol-img]');
  const polTitle = document.querySelector('[data-pol-title]');
  const polSub = document.querySelector('[data-pol-sub]');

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

  const CUE_OFFSETS = [18, 24, 28, 22, 26, 20];
  class MotionAudioMixer {
    constructor(trackList) {
      this.tracks = trackList;
      this.decks = [new Audio(), new Audio()];
      this.decks.forEach((d) => { d.preload = 'auto'; d.volume = 0; });
      this.activeDeck = 0;
      this.enabled = false;
      this.muted = false;
      this.masterVol = 0.82;
      this._fadeRaf = null;
      this._currentIdx = -1;
    }

    async enable() {
      this.enabled = true;
      soundPill?.classList.add('is-hidden');
      if (this._currentIdx >= 0) {
        await this.crossfadeTo(this._currentIdx, this.masterVol, 0.45);
      }
    }

    setMuted(m) {
      this.muted = Boolean(m);
      if (this.muted) this.decks.forEach((d) => { d.volume = 0; });
      else if (this.enabled) this.decks[this.activeDeck].volume = this.masterVol;
      if (muteBtn) muteBtn.textContent = this.muted ? '🔇 Muet' : '🔊 Son ON';
    }

    pause() { this.decks.forEach((d) => { if (!d.paused) d.pause(); }); }

    async resume() {
      if (!this.enabled) return;
      const d = this.decks[this.activeDeck];
      if (d.src && d.paused) { try { await d.play(); } catch (e) { /* ignore */ } }
    }

    setAmbientLevel(level = 0.48, duration = 0.65) {
      if (!this.enabled || this.muted) return;
      const d = this.decks[this.activeDeck];
      const fromVol = d.volume;
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / (duration * 1000));
        if (!this.muted) d.volume = fromVol + (level - fromVol) * t;
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }

    async crossfadeTo(trackIdx, targetVol = this.masterVol, fadeSec = 0.48) {
      this._currentIdx = trackIdx;
      const tr = this.tracks[trackIdx];
      if (!tr || !this.enabled) return;

      const outgoing = this.decks[this.activeDeck];
      const nextSlot = 1 - this.activeDeck;
      const incoming = this.decks[nextSlot];
      this.activeDeck = nextSlot;

      const url = safeUrl(tr.fichier_audio);
      if (!incoming.src.endsWith(url)) incoming.src = url;

      const cue = CUE_OFFSETS[trackIdx % CUE_OFFSETS.length] || 18;
      const startPlay = async () => {
        const dur = Number.isFinite(incoming.duration) && incoming.duration > 0 ? incoming.duration : 120;
        try { incoming.currentTime = Math.min(cue, Math.max(0, dur * 0.25)); } catch (e) { /* ignore */ }
        incoming.volume = 0;
        try { await incoming.play(); } catch (e) { /* ignore */ }
      };

      if (incoming.readyState >= 1) await startPlay();
      else {
        incoming.addEventListener('loadedmetadata', startPlay, { once: true });
        try { await incoming.play(); } catch (e) { /* ignore */ }
      }

      if (this._fadeRaf) cancelAnimationFrame(this._fadeRaf);
      const outStart = outgoing.volume;
      const t0 = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / (fadeSec * 1000));
        if (!this.muted) {
          incoming.volume = targetVol * Math.sin((p * Math.PI) / 2);
          outgoing.volume = outStart * Math.cos((p * Math.PI) / 2);
        } else {
          incoming.volume = 0;
          outgoing.volume = 0;
        }
        if (p < 1) this._fadeRaf = requestAnimationFrame(tick);
        else { outgoing.pause(); outgoing.volume = 0; }
      };
      this._fadeRaf = requestAnimationFrame(tick);
    }
  }

  const mixer = new MotionAudioMixer(allTracks);

  const HEADPHONES_STEPS = [
    { lang: 'EN', dir: 'ltr', headline: 'Wear Headphones', sub: 'For the full ATLAS STUDIO experience' },
    { lang: 'AR', dir: 'rtl', headline: 'ارتدِ سماعات الرأس', sub: 'لتجربة ATLAS STUDIO الكاملة — ألف لون وروح واحدة' },
    { lang: 'FR', dir: 'ltr', headline: 'Mettez votre casque', sub: "Pour vivre l'expérience ATLAS STUDIO" }
  ];

  const activateSeq = (n) => {
    seq1El?.classList.toggle('is-active', n === 1);
    seq2El?.classList.toggle('is-active', n === 2);
  };

  const showHeadphoneLang = (step) => {
    if (!hpCopyEl) return;
    hpCopyEl.setAttribute('dir', step.dir);
    if (hpLangEl) hpLangEl.textContent = step.lang;
    if (hpHeadEl) hpHeadEl.textContent = step.headline;
    if (hpSubEl) hpSubEl.textContent = step.sub;
  };

  if (window.gsap) {
    gsap.to('[data-hub]', { rotation: 360, duration: 2.2, ease: 'none', repeat: -1 });
    gsap.to('.hp-ring--1', { scale: 1.28, opacity: 0, duration: 1.4, repeat: -1, ease: 'power1.out' });
    gsap.to('.hp-ring--2', { scale: 1.45, opacity: 0, duration: 1.4, delay: 0.45, repeat: -1, ease: 'power1.out' });
  }

  const STEP = 1.9;
  const master = window.gsap ? gsap.timeline({ repeat: -1 }) : null;
  if (master) {
    master.call(() => {
      activateSeq(1);
      gsap.set(bar0, { width: '0%' });
      gsap.set(bar1, { width: '0%' });
    });
    master.fromTo('[data-cassette]', { y: -30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: 'back.out(1.6)' });

    featured.forEach((tr, idx) => {
      master.call(() => {
        if (polImg) polImg.src = safeUrl(tr.pochette);
        if (polTitle) polTitle.textContent = tr.traductions?.fr?.titre || tr.titre || '';
        if (polSub) polSub.textContent = `ATLAS STUDIO · ${tr.traductions?.en?.titre || ''}`;
        mixer.crossfadeTo(tr._origIdx, 0.82, 0.45);
        gsap.fromTo('[data-polaroid]',
          { y: 40, rotation: idx % 2 ? 9 : -9, scale: 0.84, opacity: 0 },
          { y: 0, rotation: idx % 2 ? -3 : 3, scale: 1, opacity: 1, duration: 0.45, ease: 'back.out(1.5)' }
        );
      });
      master.to(bar0, { width: `${((idx + 1) / featured.length) * 100}%`, duration: STEP, ease: 'none' });
    });

    master.call(() => {
      activateSeq(2);
      mixer.setAmbientLevel(0.46, 0.65);
    });

    HEADPHONES_STEPS.forEach((step, idx) => {
      master.call(() => {
        showHeadphoneLang(step);
        gsap.fromTo(hpCopyEl, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'power2.out' });
        if (idx === HEADPHONES_STEPS.length - 1) mixer.setAmbientLevel(0.84, 0.85);
      });
      master.to(bar1, { width: `${((idx + 1) / HEADPHONES_STEPS.length) * 100}%`, duration: 1.9, ease: 'none' });
    });

    master.fromTo('[data-motion-cta]', { scale: 1 }, { scale: 1.03, duration: 0.35, yoyo: true, repeat: 1 });
  }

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
    const p = !master.paused();
    master.paused(p);
    if (p) mixer.pause();
    else mixer.resume();
    e.currentTarget.textContent = p ? 'Reprendre' : 'Pause';
  });
  document.querySelector('[data-action="seq1"]')?.addEventListener('click', async () => {
    await mixer.enable();
    master?.seek(0).play();
  });
  document.querySelector('[data-action="seq2"]')?.addEventListener('click', async () => {
    await mixer.enable();
    master?.seek(0.55 + featured.length * STEP).play();
  });
})();
