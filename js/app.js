/**
 * ATLAS MUSIC EXPERIENCE — Point d'entrée Lot 2
 * Relie tracks.config.js, AtlasI18n, AtlasAudioEngine, les 3 lecteurs visuels
 * (Cassette, Vinyle, Studio) et la couche adaptative PC / Tablette / Smartphone.
 */
(() => {
  const cfg = window.ATLAS_CONFIG || { project: {}, tracks: [] };
  const i18n = new window.AtlasI18n(cfg.project?.defaultLang || 'fr');
  const audio = new window.AtlasAudioEngine(cfg.tracks || []);

  const playerRoot = document.querySelector('[data-player]');
  const cassette = new window.AtlasCassettePlayer({
    root: playerRoot,
    audioEngine: audio,
    i18n,
    config: cfg
  });
  const vinyl = new window.AtlasVinylPlayer({
    root: document.querySelector('[data-reader-panel="vinyl"]'),
    audioEngine: audio,
    i18n
  });
  const studio = new window.AtlasStudioPlayer({
    root: document.querySelector('[data-reader-panel="studio"]'),
    audioEngine: audio,
    i18n
  });

  const readers = { cassette, vinyl, studio };

  /* ---------------------------------------------------------------- Menu de choix du lecteur (Cassette / Vinyle / Studio) */
  const readerBtns = document.querySelectorAll('[data-reader-btn]');
  const readerPanels = document.querySelectorAll('[data-reader-panel]');
  let activeReader = 'cassette';

  const setReader = (name) => {
    const target = readers[name] ? name : 'cassette';
    activeReader = target;
    document.body.dataset.reader = target;
    audio.setActiveReader(target);

    readerBtns.forEach((btn) => {
      const on = btn.dataset.readerBtn === target;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    readerPanels.forEach((panel) => {
      panel.classList.toggle('is-active', panel.dataset.readerPanel === target);
    });

    Object.entries(readers).forEach(([key, instance]) => {
      instance.setActive(key === target);
    });

    /* Si l'utilisateur était sur Pistes/Infos et clique un lecteur, on revient sur la vue lecteur */
    if (activeTab !== 'player') {
      setTab('player');
    }
  };

  readerBtns.forEach((btn) => {
    btn.addEventListener('click', () => setReader(btn.dataset.readerBtn));
  });

  /* ---------------------------------------------------------------- Navigation Onglets (Lecteur / Pistes / Infos) */
  const tabBtns = document.querySelectorAll('[data-tab-btn]');
  const topListBtn = document.querySelector('[data-top-list]');
  const topInfoBtn = document.querySelector('[data-top-info]');

  let activeTab = 'player';
  const setTab = (tab) => {
    activeTab = tab === 'playlist' || tab === 'more' ? tab : 'player';
    document.body.dataset.view = activeTab;
    tabBtns.forEach((btn) => {
      const on = btn.dataset.tabBtn === activeTab;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    if (topListBtn) topListBtn.setAttribute('aria-pressed', String(activeTab === 'playlist'));
    if (topInfoBtn) topInfoBtn.setAttribute('aria-pressed', String(activeTab === 'more'));
  };

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => setTab(btn.dataset.tabBtn));
  });
  topListBtn?.addEventListener('click', () => {
    setTab(activeTab === 'playlist' ? 'player' : 'playlist');
  });
  topInfoBtn?.addEventListener('click', () => {
    setTab(activeTab === 'more' ? 'player' : 'more');
  });

  /* ---------------------------------------------------------------- Mini barre de contrôle (vues Pistes / Infos) */
  const miniTitle = document.querySelector('[data-mini-title]');
  const miniTime = document.querySelector('[data-mini-time]');
  const miniPrev = document.querySelector('[data-mini-prev]');
  const miniPlay = document.querySelector('[data-mini-play]');
  const miniPlayIcon = document.querySelector('[data-mini-play-icon]');
  const miniNext = document.querySelector('[data-mini-next]');

  const mmss = (s) => {
    const val = Math.max(0, Math.floor(s || 0));
    return `${String(Math.floor(val / 60)).padStart(2, '0')}:${String(val % 60).padStart(2, '0')}`;
  };

  const syncMiniBar = () => {
    const tr = audio.getCurrentTrack();
    const playing = audio.isPlaying();
    if (miniTitle && tr) miniTitle.textContent = i18n.getTrackText(tr, 'titre');
    if (miniTime) miniTime.textContent = `${mmss(audio.getCurrentTime())} / ${mmss(audio.getCurrentDuration())}`;
    if (miniPlay && miniPlayIcon) {
      miniPlay.setAttribute('aria-pressed', String(playing));
      miniPlay.setAttribute('aria-label', i18n.t(playing ? 'pauseAria' : 'playAria'));
      miniPlayIcon.innerHTML = playing
        ? '<path d="M7 6h3.6v12H7zM13.4 6H17v12h-3.6z"/>'
        : '<path d="M8 5.5v13l10.5-6.5z"/>';
    }
  };

  miniPrev?.addEventListener('click', () => audio.prevTrack());
  miniPlay?.addEventListener('click', () => audio.togglePlay());
  miniNext?.addEventListener('click', () => audio.nextTrack());
  audio.on('track', syncMiniBar);
  audio.on('state', syncMiniBar);
  audio.on('time', syncMiniBar);
  audio.on('durations', syncMiniBar);

  /* ---------------------------------------------------------------- Adaptation écran auto & manuelle */
  const layoutBtns = document.querySelectorAll('[data-layout-btn]');
  const layoutStatusEl = document.querySelector('[data-layout-status]');
  const VALID_LAYOUTS = new Set(['auto', 'mobile', 'tablet', 'pc']);

  let layoutChoice = 'auto';
  try {
    const savedLayout = localStorage.getItem('atlas_layout_choice');
    if (VALID_LAYOUTS.has(savedLayout)) layoutChoice = savedLayout;
  } catch (e) { /* ignore */ }

  const detectAutoLayout = () => {
    const w = window.innerWidth || document.documentElement.clientWidth || 1024;
    const h = window.innerHeight || document.documentElement.clientHeight || 768;
    const isCoarse =
      window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) > 0;
    const isPortrait = h >= w;

    if (w < 600 || (isCoarse && isPortrait && w < 720)) return 'mobile';
    if (w < 1024 || (isCoarse && w < 1180)) return 'tablet';
    return 'pc';
  };

  const applyLayout = (choice = layoutChoice) => {
    layoutChoice = VALID_LAYOUTS.has(choice) ? choice : 'auto';
    const resolved = layoutChoice === 'auto' ? detectAutoLayout() : layoutChoice;
    document.body.dataset.layoutChoice = layoutChoice;
    document.body.dataset.layout = resolved;

    layoutBtns.forEach((btn) => {
      const on = btn.dataset.layoutBtn === layoutChoice;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    if (layoutStatusEl) {
      layoutStatusEl.textContent = i18n.t('layoutDetected', resolved);
    }
  };

  layoutBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const choice = btn.dataset.layoutBtn;
      try {
        localStorage.setItem('atlas_layout_choice', choice);
      } catch (e) { /* ignore */ }
      applyLayout(choice);
    });
  });

  window.addEventListener('resize', () => {
    if (layoutChoice === 'auto') applyLayout('auto');
  });
  window.addEventListener('orientationchange', () => {
    if (layoutChoice === 'auto') applyLayout('auto');
  });

  /* ---------------------------------------------------------------- Sélecteur de langue AR / FR / EN */
  const langBtns = document.querySelectorAll('[data-lang]');
  const syncTranslations = () => {
    const lang = i18n.getLang();
    langBtns.forEach((b) => {
      const on = b.dataset.lang === lang;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = i18n.t(el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      el.setAttribute('aria-label', i18n.t(el.dataset.i18nAria));
    });

    const tipsList = document.querySelector('[data-more-tips]');
    if (tipsList) {
      const tips = i18n.t('moreTips');
      tipsList.innerHTML = Array.isArray(tips) ? tips.map((t) => `<li>${t}</li>`).join('') : '';
    }
    if (layoutStatusEl) {
      layoutStatusEl.textContent = i18n.t('layoutDetected', document.body.dataset.layout || 'pc');
    }
    syncMiniBar();
  };

  langBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      i18n.setLang(btn.dataset.lang);
    });
  });

  i18n.onChange(syncTranslations);
  applyLayout(layoutChoice);
  syncTranslations();
  setReader('cassette');
  setTab('player');

  /* Diagnostic d'erreur audio locale éventuelle */
  audio.on('error', () => {
    const statusEl = document.querySelector('[data-status]');
    if (statusEl) statusEl.textContent = i18n.t('audioError');
  });

  /* Exposition contrôlée pour le Lot 3 */
  window.ATLAS_APP = {
    audio,
    i18n,
    cassette,
    vinyl,
    studio,
    setTab,
    setReader,
    setLayout: applyLayout
  };
})();
