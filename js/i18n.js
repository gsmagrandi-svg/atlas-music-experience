/**
 * ATLAS MUSIC EXPERIENCE — Système multilingue (N11 : AR RTL / FR / EN)
 * Changement de langue immédiat sans rechargement ni coupure audio.
 */
(() => {
  const DICT = {
    fr: {
      dir: 'ltr',
      appTitle: 'ATLAS MUSIC EXPERIENCE — Cassette · Vinyle · Studio',
      backAria: 'Informations et format d\'affichage',
      playlistAria: 'Afficher ou masquer la liste des pistes',
      langAria: 'Choisir la langue',
      readerMenuAria: 'Choisir le lecteur visuel',
      readerCassette: 'Cassette',
      readerVinyl: 'Vinyle',
      readerStudio: 'Studio',
      deckAria: 'Lecteur cassette interactif — glisser une bobine pour manipuler la bande',
      cassetteGripAria: 'Position sur la face A (flèches : ±5 s, Page : ±30 s)',
      labelArtist: 'ARTISTE :',
      labelAlbum: 'ALBUM :',
      labelTitle: 'TITRE :',
      labelSide: 'FACE',
      labelNR: 'NR',
      labelOnOff: 'ON  OFF',
      waveformAria: 'Forme d\'onde et progression du morceau',
      favoriteAdd: 'Ajouter aux favoris',
      favoriteRemove: 'Retirer des favoris',
      shuffleAria: 'Lecture aléatoire',
      repeatAria: 'Mode répétition',
      repeatAll: 'Tout répéter',
      repeatOne: 'Répéter le morceau',
      repeatNone: 'Répétition désactivée',
      vinylPlatterAria: 'Platine vinyle — cliquer pour lecture ou pause',
      vuAria: 'Vumètre analogique',
      eqReset: '0 dB',
      eqResetAria: 'Réinitialiser l\'égaliseur à 0 dB',
      eqBandAria: (freq) => `Égaliseur ${freq} Hz`,
      knobAria: 'Bouton rotatif de volume',
      rewAria: 'Piste précédente / Retour rapide',
      prevAria: 'Morceau précédent',
      playAria: 'Lecture',
      playingAria: 'En lecture',
      pauseAria: 'Pause',
      stopAria: 'Stop et retour au début du morceau',
      ffAria: 'Piste suivante / Avance rapide',
      nextAria: 'Morceau suivant',
      volumeAria: 'Volume général',
      tabPlayer: 'Lecteur',
      tabPlaylist: 'Pistes',
      tabMore: 'Infos',
      playlistTitle: 'Face A — Liste des pistes',
      tracksCount: (n) => `${n} morceau${n > 1 ? 'x' : ''}`,
      durationLoading: '--:--',
      statusReady: 'Prêt',
      statusLeader: 'Amorce…',
      statusPlaying: 'Lecture',
      statusPaused: 'En pause',
      statusStopped: 'Arrêté',
      statusWinding: 'Bobinage rapide…',
      statusManual: 'Manipulation manuelle',
      statusEnd: 'Fin de la face A',
      playTrackAria: (t, d) => `Lire ${t}, durée ${d}`,
      moreTitle: 'Lot 2 — Cassette · Vinyle · Studio',
      moreLotInfo: 'Un seul moteur audio pilote les trois lecteurs : changez de lecteur à tout moment sans couper la musique ni perdre la position.',
      layoutTitle: 'Format d\'affichage',
      layoutAuto: 'Auto',
      layoutMobile: 'Smartphone',
      layoutTablet: 'Tablette',
      layoutPc: 'PC',
      layoutDetected: (m) => `Format actif : ${m === 'mobile' ? 'Smartphone' : m === 'tablet' ? 'Tablette' : 'PC'}`,
      moreTipTitle: 'Interactions',
      moreTips: [
        'Basculez entre Cassette, Vinyle et Studio sans interrompre le morceau en cours.',
        'Cassette : glissez une bobine au doigt ou à la souris pour manipuler la bande magnétique.',
        'Vinyle : bras articulé, vumètre analogique, aléatoire, répétition et favori.',
        'Studio : spectre LED 6 bandes, égaliseur 5 bandes (±12 dB) et volume rotatif.'
      ],
      audioError: 'Impossible de lire ce fichier audio local.'
    },
    en: {
      dir: 'ltr',
      appTitle: 'ATLAS MUSIC EXPERIENCE — Cassette · Vinyl · Studio',
      backAria: 'Information and display layout',
      playlistAria: 'Show or hide playlist',
      langAria: 'Select language',
      readerMenuAria: 'Select visual player',
      readerCassette: 'Cassette',
      readerVinyl: 'Vinyl',
      readerStudio: 'Studio',
      deckAria: 'Interactive cassette deck — drag a reel to wind or slacken the tape',
      cassetteGripAria: 'Position on Side A (arrows: ±5s, Page: ±30s)',
      labelArtist: 'ARTIST:',
      labelAlbum: 'ALBUM:',
      labelTitle: 'SONG TITLE:',
      labelSide: 'SIDE',
      labelNR: 'NR',
      labelOnOff: 'ON  OFF',
      waveformAria: 'Track waveform and progress scrubber',
      favoriteAdd: 'Add to favorites',
      favoriteRemove: 'Remove from favorites',
      shuffleAria: 'Shuffle playback',
      repeatAria: 'Repeat mode',
      repeatAll: 'Repeat all',
      repeatOne: 'Repeat one',
      repeatNone: 'Repeat off',
      vinylPlatterAria: 'Vinyl turntable — click to play or pause',
      vuAria: 'Analog VU meter',
      eqReset: '0 dB',
      eqResetAria: 'Reset equalizer to 0 dB',
      eqBandAria: (freq) => `${freq} Hz equalizer`,
      knobAria: 'Rotary volume knob',
      rewAria: 'Previous track / Rewind',
      prevAria: 'Previous track',
      playAria: 'Play',
      playingAria: 'Playing',
      pauseAria: 'Pause',
      stopAria: 'Stop and return to track start',
      ffAria: 'Next track / Fast forward',
      nextAria: 'Next track',
      volumeAria: 'Master volume',
      tabPlayer: 'Player',
      tabPlaylist: 'Tracks',
      tabMore: 'More',
      playlistTitle: 'Side A — Tracklist',
      tracksCount: (n) => `${n} track${n > 1 ? 's' : ''}`,
      durationLoading: '--:--',
      statusReady: 'Ready',
      statusLeader: 'Leader…',
      statusPlaying: 'Playing',
      statusPaused: 'Paused',
      statusStopped: 'Stopped',
      statusWinding: 'Fast winding…',
      statusManual: 'Manual reel control',
      statusEnd: 'End of Side A',
      playTrackAria: (t, d) => `Play ${t}, length ${d}`,
      moreTitle: 'Batch 2 — Cassette · Vinyl · Studio',
      moreLotInfo: 'One single audio engine drives all three players: switch readers anytime without cutting audio or losing your exact position.',
      layoutTitle: 'Display layout',
      layoutAuto: 'Auto',
      layoutMobile: 'Smartphone',
      layoutTablet: 'Tablet',
      layoutPc: 'PC',
      layoutDetected: (m) => `Active layout: ${m === 'mobile' ? 'Smartphone' : m === 'tablet' ? 'Tablet' : 'PC'}`,
      moreTipTitle: 'Controls',
      moreTips: [
        'Switch between Cassette, Vinyl, and Studio seamlessly without stopping playback.',
        'Cassette: drag either reel with mouse or touch to wind or slacken the tape.',
        'Vinyl: articulated tonearm, analog VU meter, shuffle, repeat, and favorites.',
        'Studio: 6-band LED spectrum, 5-band EQ (±12 dB), and rotary volume knob.'
      ],
      audioError: 'Unable to play this local audio file.'
    },
    ar: {
      dir: 'rtl',
      appTitle: 'تجربة أطلس الموسيقية — كاسيت · فينيل · استوديو',
      backAria: 'المعلومات ونمط العرض',
      playlistAria: 'إظهار أو إخفاء قائمة المقاطع',
      langAria: 'اختر اللغة',
      readerMenuAria: 'اختيار المشغّل المرئي',
      readerCassette: 'كاسيت',
      readerVinyl: 'فينيل',
      readerStudio: 'استوديو',
      deckAria: 'مشغّل كاسيت تفاعلي — اسحب البكرة لتحريك الشريط أو إرخائه',
      cassetteGripAria: 'الموضع على الوجه أ (الأسهم: ±5 ث، الصفحة: ±30 ث)',
      labelArtist: 'الفنان:',
      labelAlbum: 'الألبوم:',
      labelTitle: 'الأغنية:',
      labelSide: 'الوجه',
      labelNR: 'NR',
      labelOnOff: 'تشغيل  إيقاف',
      waveformAria: 'الموجة الصوتية وشريط التقدم',
      favoriteAdd: 'إضافة إلى المفضلة',
      favoriteRemove: 'إزالة من المفضلة',
      shuffleAria: 'تشغيل عشوائي',
      repeatAria: 'وضع التكرار',
      repeatAll: 'تكرار الكل',
      repeatOne: 'تكرار المقطع',
      repeatNone: 'إيقاف التكرار',
      vinylPlatterAria: 'قرص الفينيل — انقر للتشغيل أو الإيقاف المؤقت',
      vuAria: 'مؤشر مستوى الصوت التناظري VU',
      eqReset: '0 dB',
      eqResetAria: 'إعادة ضبط المعادل إلى 0 dB',
      eqBandAria: (freq) => `معادل التردد ${freq} هرتز`,
      knobAria: 'مقبض الصوت الدوّار',
      rewAria: 'المقطع السابق / ترجيع سريع',
      prevAria: 'المقطع السابق',
      playAria: 'تشغيل',
      playingAria: 'قيد التشغيل',
      pauseAria: 'إيقاف مؤقت',
      stopAria: 'إيقاف والعودة لبداية المقطع',
      ffAria: 'المقطع التالي / تقديم سريع',
      nextAria: 'المقطع التالي',
      volumeAria: 'مستوى الصوت',
      tabPlayer: 'المشغّل',
      tabPlaylist: 'القائمة',
      tabMore: 'المزيد',
      playlistTitle: 'الوجه أ — قائمة المقاطع',
      tracksCount: (n) => `${n} مقاطع`,
      durationLoading: '--:--',
      statusReady: 'جاهز',
      statusLeader: 'بداية الشريط…',
      statusPlaying: 'قيد التشغيل',
      statusPaused: 'متوقف مؤقتاً',
      statusStopped: 'متوقف',
      statusWinding: 'لفّ سريع…',
      statusManual: 'تحكم يدوي بالبكرة',
      statusEnd: 'نهاية الوجه أ',
      playTrackAria: (t, d) => `تشغيل ${t}، المدة ${d}`,
      moreTitle: 'الدفعة الثانية — كاسيت · فينيل · استوديو',
      moreLotInfo: 'محرك صوت واحد موحد يشغّل المشغّلات الثلاثة: انتقل بينها في أي لحظة دون انقطاع الصوت أو فقدان الموضع.',
      layoutTitle: 'نمط العرض',
      layoutAuto: 'تلقائي',
      layoutMobile: 'هاتف',
      layoutTablet: 'لوحي',
      layoutPc: 'حاسوب',
      layoutDetected: (m) => `النمط النشط: ${m === 'mobile' ? 'هاتف' : m === 'tablet' ? 'لوحي' : 'حاسوب'}`,
      moreTipTitle: 'التحكم التفاعلي',
      moreTips: [
        'بدّل بين الكاسيت والفينيل والاستوديو بسلاسة دون إيقاف الموسيقى.',
        'الكاسيت: اسحب أي بكرة بالماوس أو اللمس لتحريك الشريط المغناطيسي.',
        'الفينيل: ذراع تشغيل متحرك ومؤشر VU وعشوائي وتكرار ومفضلة.',
        'الاستوديو: محلل طيف LED بـ 6 نطاقات ومعادل بـ 5 منزلقات ومقبض صوت دوّار.'
      ],
      audioError: 'تعذّر تشغيل هذا الملف الصوتي المحلي.'
    }
  };

  class I18nManager {
    constructor(defaultLang = 'fr') {
      let saved = null;
      try {
        saved = localStorage.getItem('atlas_lang');
      } catch (e) { /* ignore storage errors */ }
      this.lang = DICT[saved] ? saved : (DICT[defaultLang] ? defaultLang : 'fr');
      this.listeners = new Set();
      this.applyDocument();
    }

    getLang() {
      return this.lang;
    }

    getDir() {
      return DICT[this.lang].dir;
    }

    t(key, ...args) {
      const entry = DICT[this.lang]?.[key] ?? DICT.fr[key];
      return typeof entry === 'function' ? entry(...args) : (entry ?? key);
    }

    getTrackText(track, field) {
      if (!track) return '';
      const tr = track.traductions?.[this.lang];
      if (tr && tr[field]) return tr[field];
      return track[field] || '';
    }

    setLang(lang) {
      if (!DICT[lang] || lang === this.lang) return;
      this.lang = lang;
      try {
        localStorage.setItem('atlas_lang', lang);
      } catch (e) { /* ignore */ }
      this.applyDocument();
      this.listeners.forEach((fn) => fn(this.lang));
    }

    applyDocument() {
      const root = document.documentElement;
      root.lang = this.lang;
      root.dir = this.getDir();
      document.title = this.t('appTitle');
    }

    onChange(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }
  }

  window.AtlasI18n = I18nManager;
})();
