/**
 * Noel An Lành — Fixed Playlist Music Player (Gold/Bronze Spinning Vinyl Disc)
 * Chỉ hiển thị trên trang greeting.html dưới dạng đĩa vàng đồng xoay.
 * Để thêm bài hát mới: chép file .mp3 vào thư mục assets/audio/
 * và thêm 1 mục mới vào mảng PLAYLIST bên dưới.
 */
(function (global) {
  const PLAYLIST = [
    {
      id: 'tieng-muon-thien-than',
      title: 'Tiếng Muôn Thiên Thần',
      artist: 'Pianist Kim Duyên (Piano Cover)',
      file: 'Tiếng Muôn Thiên Thần Pianist Kim Duyên Piano Cover Thánh Ca Giáng Sinh Music No.mp3',
    },
    // Ví dụ thêm bài hát mới:
    // {
    //   id: 'dem-thanh-vo-cung',
    //   title: 'Đêm Thánh Vô Cùng',
    //   artist: 'Piano Giáng Sinh',
    //   file: 'dem-thanh-vo-cung.mp3',
    // },
  ];

  function getTrackSrc(track) {
    return './assets/audio/' + encodeURIComponent(track.file);
  }

  function findTrackIndexById(id) {
    if (!id) return 0;
    const idx = PLAYLIST.findIndex((t) => t.id === id);
    return idx >= 0 ? idx : 0;
  }

  async function initGreetingPlayer() {
    if (!PLAYLIST.length) return;
    const root = document.getElementById('music-player');
    const btnToggle = document.getElementById('music-toggle');
    const discEl = document.getElementById('music-disc');
    if (!root || !btnToggle || !discEl) return;

    // Determine initial track from personalized ?d=... if present
    let currentIndex = 0;
    if (global.ChristmasPersonalize) {
      const encoded = global.ChristmasPersonalize.getEncodedParam();
      if (encoded) {
        const data = await global.ChristmasPersonalize.decodeWishes(encoded);
        if (data && data.m) {
          currentIndex = findTrackIndexById(data.m);
        }
      }
    }

    const audio = new Audio();
    audio.preload = 'auto';
    audio.volume = 0.65;
    let isPlaying = false;
    let userPaused = false;
    let awaitingGesture = false;

    function updateUI() {
      if (isPlaying) {
        discEl.classList.remove('is-paused');
        btnToggle.classList.remove('is-muted', 'animate-music-pulse');
        btnToggle.setAttribute('aria-label', 'Tạm dừng nhạc nền Giáng sinh');
      } else {
        discEl.classList.add('is-paused');
        btnToggle.classList.toggle('is-muted', userPaused);
        btnToggle.classList.toggle('animate-music-pulse', awaitingGesture && !userPaused);
        btnToggle.setAttribute('aria-label', 'Phát nhạc nền Giáng sinh');
      }
    }

    function loadTrack(index, shouldPlay) {
      currentIndex = (index + PLAYLIST.length) % PLAYLIST.length;
      audio.src = getTrackSrc(PLAYLIST[currentIndex]);
      audio.load();
      updateUI();
      if (shouldPlay) {
        attemptPlay();
      }
    }

    async function attemptPlay() {
      try {
        await audio.play();
        isPlaying = true;
        awaitingGesture = false;
        updateUI();
      } catch (_) {
        isPlaying = false;
        awaitingGesture = true;
        updateUI();
      }
    }

    function togglePlay() {
      if (isPlaying) {
        userPaused = true;
        awaitingGesture = false;
        audio.pause();
        isPlaying = false;
        updateUI();
      } else {
        userPaused = false;
        attemptPlay();
      }
    }

    audio.addEventListener('ended', () => {
      if (PLAYLIST.length > 1) {
        loadTrack(currentIndex + 1, true);
      } else {
        audio.currentTime = 0;
        attemptPlay();
      }
    });

    audio.addEventListener('pause', () => {
      isPlaying = false;
      updateUI();
    });

    audio.addEventListener('play', () => {
      isPlaying = true;
      awaitingGesture = false;
      updateUI();
    });

    btnToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePlay();
    });

    // Unlock autoplay on first user gesture anywhere on the page if browser blocked initial play
    function handleFirstGesture(e) {
      if (root.contains(e.target)) return;
      if (awaitingGesture && !userPaused && !isPlaying) {
        attemptPlay();
      }
    }

    document.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    document.addEventListener('keydown', handleFirstGesture, { passive: true });

    loadTrack(currentIndex, true);
  }

  function autoInit() {
    const page = document.body && document.body.dataset ? document.body.dataset.page : '';
    if (page === 'greeting') {
      initGreetingPlayer();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInit);
  } else {
    autoInit();
  }

  global.ChristmasMusic = {
    PLAYLIST,
    getTrackSrc,
    findTrackIndexById,
  };
})(window);
