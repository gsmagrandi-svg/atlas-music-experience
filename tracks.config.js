/**
 * ATLAS MUSIC EXPERIENCE — Configuration unique des pistes (N4)
 * -----------------------------------------------------------------------------
 * Modifiez uniquement ce fichier pour ajouter, supprimer ou renommer des pistes.
 * Aucune limite de 7 morceaux : 25 pistes actives ci-dessous.
 * Les morceaux sans pochette dédiée utilisent automatiquement `pochettes/default-atlas-cover.svg`.
 */
(() => {
  const ARTIST = 'ATLAS STUDIO';
  const DEFAULT_COVER = 'default-atlas-cover.svg';
  const ALBUM = {
    ar: 'ألف لون وروح واحدة',
    fr: 'Mille couleurs, une seule âme',
    en: 'A Thousand Colors, One Soul'
  };

  const makeTrack = ({ id, audio, cover, ar, fr, en, defaultTitle }) => ({
    id,
    fichier_audio: `pistes_audio/${audio}`,
    pochette: `pochettes/${cover || DEFAULT_COVER}`,
    titre: defaultTitle || fr || en || ar,
    artiste: ARTIST,
    album: ALBUM.fr,
    traductions: {
      ar: { titre: ar || defaultTitle || fr, artiste: ARTIST, album: ALBUM.ar },
      fr: { titre: fr || defaultTitle || en, artiste: ARTIST, album: ALBUM.fr },
      en: { titre: en || defaultTitle || fr, artiste: ARTIST, album: ALBUM.en }
    }
  });

  window.ATLAS_CONFIG = {
    project: {
      brand: ARTIST,
      album: ALBUM,
      defaultCover: `pochettes/${DEFAULT_COVER}`,
      tapeType: 'D90 · NORMAL BIAS · 120 µs EQ',
      side: 'A',
      defaultLang: 'fr'
    },

    /* Paramètres mécaniques issus de cassette-player.zip */
    cassettePhysics: {
      wind: 1.5,     /* Secondes pour atteindre la piste cible en avance/retour rapide */
      slack: 1.0,    /* Souplesse du mou de bande manipulée à la main (0 à 2) */
      weight: 420,   /* Gravité de la boucle de bande détendue (px/s²) */
      tension: 0.32, /* Temps de remise en tension par l'embrayage (s) */
      coast: 0.14,   /* Inertie libre des bobines (s) */
      light: 1.0     /* Réactivité des reflets sur la coque fumée (0 à 2) */
    },

    /* Liste illimitée de pistes audio (25 pistes reliées à pistes_audio/ et pochettes/) */
    tracks: [
      makeTrack({
        id: 'track-1',
        audio: 'يتنا بيجمعنا.mp3',
        cover: 'يتنا بيجمعنا.jpg',
        defaultTitle: 'يتنا بيجمعنا',
        ar: 'يتنا بيجمعنا',
        fr: 'Notre maison nous rassemble',
        en: 'Our Home Brings Us Together'
      }),
      makeTrack({
        id: 'track-2',
        audio: "I'M STILL HERE.mp3",
        cover: "I'M STILL HERE.jpg",
        defaultTitle: "I'M STILL HERE",
        ar: 'ما زلتُ هنا',
        fr: 'Je suis toujours là',
        en: "I'm Still Here"
      }),
      makeTrack({
        id: 'track-3',
        audio: 'Paper Kite.mp3',
        cover: 'Paper Kite.jpg',
        defaultTitle: 'Paper Kite',
        ar: 'طائرة ورقية',
        fr: 'Cerf-volant de papier',
        en: 'Paper Kite'
      }),
      makeTrack({
        id: 'track-4',
        audio: 'Quand tu danses près de moi.mp3',
        cover: 'When You Dance Close to Me.jpg',
        defaultTitle: 'Quand tu danses près de moi',
        ar: 'عندما ترقصين قربي',
        fr: 'Quand tu danses près de moi',
        en: 'When You Dance Close to Me'
      }),
      makeTrack({
        id: 'track-5',
        audio: 'إنتِ دنيتي.mp3',
        cover: 'إنتِ دنيتي.jpg',
        defaultTitle: 'إنتِ دنيتي',
        ar: 'إنتِ دنيتي',
        fr: 'Tu es mon univers',
        en: 'You Are My World'
      }),
      makeTrack({
        id: 'track-6',
        audio: 'Every Open Door.mp3',
        cover: 'Every Open Door.jpg',
        defaultTitle: 'Every Open Door',
        ar: 'كل باب مفتوح',
        fr: 'Chaque porte ouverte',
        en: 'Every Open Door'
      }),
      makeTrack({
        id: 'track-7',
        audio: 'Nos cœurs se rappellent.mp3',
        cover: 'Nos coeurs se rapellent.jpg',
        defaultTitle: 'Nos cœurs se rappellent',
        ar: 'قلوبنا تتذكر',
        fr: 'Nos cœurs se rappellent',
        en: 'Our Hearts Remember'
      }),
      makeTrack({
        id: 'track-8',
        audio: 'Απόψε πάλι μαζί.mp3',
        cover: 'Απόψε πάλι μαζί.jpg',
        defaultTitle: 'Απόψε πάλι μαζί',
        ar: 'الليلة معاً من جديد',
        fr: 'Ce soir encore ensemble',
        en: 'Tonight Together Again'
      }),
      makeTrack({
        id: 'track-9',
        audio: 'تعالى يا حبيبي.mp3',
        cover: 'تعالى يا حبيبي.jpg',
        defaultTitle: 'تعالى يا حبيبي',
        ar: 'تعالى يا حبيبي',
        fr: 'Viens mon amour',
        en: 'Come My Love'
      }),
      makeTrack({
        id: 'track-10',
        audio: 'خليك قريب_2.mp3',
        cover: 'خليك قريب (2).jpg',
        defaultTitle: 'خليك قريب (2)',
        ar: 'خليك قريب (2)',
        fr: 'Reste près de moi (2)',
        en: 'Stay Close (2)'
      }),
      makeTrack({
        id: 'track-11',
        audio: 'صار الهوى بيتاً لنا.mp3',
        cover: 'صار الهوى بيتاً لنا.jpg',
        defaultTitle: 'صار الهوى بيتاً لنا',
        ar: 'صار الهوى بيتاً لنا',
        fr: "L'amour est devenu notre maison",
        en: 'Love Became Our Home'
      }),
      makeTrack({
        id: 'track-12',
        audio: 'هوانا Yuvamız.mp3',
        cover: 'هوانا Yuvamız.jpg',
        defaultTitle: 'هوانا Yuvamız',
        ar: 'هوانا Yuvamız',
        fr: 'Notre amour Yuvamız',
        en: 'Our Love Yuvamız'
      }),
      makeTrack({
        id: 'track-13',
        audio: 'Danse avec moi, جانِ من.mp3',
        defaultTitle: 'Danse avec moi, جانِ من',
        ar: 'ارقص معي، جانِ من',
        fr: 'Danse avec moi, جانِ من',
        en: 'Dance With Me, Jân-e Man'
      }),
      makeTrack({
        id: 'track-14',
        audio: 'Deux fois le tour du monde final.mp3',
        defaultTitle: 'Deux fois le tour du monde',
        ar: 'حول العالم مرتين',
        fr: 'Deux fois le tour du monde',
        en: 'Twice Around the World'
      }),
      makeTrack({
        id: 'track-15',
        audio: 'Je Choisis Encore Nous.mp3',
        defaultTitle: 'Je Choisis Encore Nous',
        ar: 'أختارنا من جديد',
        fr: 'Je choisis encore nous',
        en: 'I Still Choose Us'
      }),
      makeTrack({
        id: 'track-16',
        audio: 'Viens.mp3',
        defaultTitle: 'Viens',
        ar: 'تعال',
        fr: 'Viens',
        en: 'Come'
      }),
      makeTrack({
        id: 'track-17',
        audio: 'Μία θάλασσα, iki kıyı.mp3',
        defaultTitle: 'Μία θάλασσα, iki kıyı',
        ar: 'بحر واحد، ضفّتان',
        fr: 'Une mer, deux rivages',
        en: 'One Sea, Two Shores'
      }),
      makeTrack({
        id: 'track-18',
        audio: 'أجمل قدر (1).mp3',
        defaultTitle: 'أجمل قدر',
        ar: 'أجمل قدر',
        fr: 'Le plus beau destin',
        en: 'The Sweetest Destiny'
      }),
      makeTrack({
        id: 'track-19',
        audio: 'أحبكبر قدر في حياتي.mp3',
        defaultTitle: 'أكبر قدر في حياتي',
        ar: 'أكبر قدر في حياتي',
        fr: 'Le plus grand destin de ma vie',
        en: 'Greatest Destiny in My Life'
      }),
      makeTrack({
        id: 'track-20',
        audio: 'الحاية اللي ما خلصت.mp3',
        defaultTitle: 'الحكاية اللي ما خلصت',
        ar: 'الحكاية اللي ما خلصت',
        fr: "L'histoire qui n'est jamais finie",
        en: 'The Story That Never Ended'
      }),
      makeTrack({
        id: 'track-21',
        audio: 'خلّينا نرجع.mp3',
        defaultTitle: 'خلّينا نرجع',
        ar: 'خلّينا نرجع',
        fr: 'Revenons ensemble',
        en: 'Let Us Return'
      }),
      makeTrack({
        id: 'track-22',
        audio: 'راجع، راجع وين؟ (1).mp3',
        defaultTitle: 'راجع، راجع وين؟',
        ar: 'راجع، راجع وين؟',
        fr: 'Tu reviens, mais où ?',
        en: 'Coming Back, Where To?'
      }),
      makeTrack({
        id: 'track-23',
        audio: 'سامحيني يا شيري.mp3',
        defaultTitle: 'سامحيني يا شيري',
        ar: 'سامحيني يا شيري',
        fr: 'Pardonne-moi Chérie',
        en: 'Forgive Me Chérie'
      }),
      makeTrack({
        id: 'track-24',
        audio: 'فتح الباب.mp3',
        defaultTitle: 'فتح الباب',
        ar: 'فتح الباب',
        fr: 'La porte s’est ouverte',
        en: 'The Door Opened'
      }),
      makeTrack({
        id: 'track-25',
        audio: 'يلا نغيّر الجو.mp3',
        defaultTitle: 'يلا نغيّر الجو',
        ar: 'يلا نغيّر الجو',
        fr: 'Changeons d’atmosphère',
        en: "Let's Change the Mood"
      })

      /* -----------------------------------------------------------------------
       * 9 pochettes supplémentaires dans pochettes/ (sans fichier .mp3 dans pistes_audio/ pour le moment) :
       * - Toi et Moi.jpg
       * - Ya Rfi' Omre.jpg
       * - إنتَ فرحة أيّامي.jpg
       * - بعدِك أحلى حكاية.jpg
       * - خليك قريب.jpg
       * - دقّي يا دقّة.jpg
       * - ضو البيت.jpg
       * - كل يوم بعيونِك.jpg
       * - يا حبيبي، خلّي إيدك بإيدي.jpg
       * -----------------------------------------------------------------------
       */
    ]
  };
})();
