/**
 * Noel An Lành — Personalization Module
 * Supports ultra-short cloud links (?id=abc123 via Netlify Blobs)
 * with automatic fallback to universal UTF-8 Base64URL (?d=u:...) for local/offline use.
 */
(function (global) {
  const DEFAULT_WISHES = Object.freeze({
    n: '',
    ht: 'Chúc Giáng Sinh An Lành & Ấm Áp',
    hl: '',
    s1t: 'Mừng Chúa Giáng sinh',
    s1b: 'Mong rằng mùa đông này luôn có thật nhiều tiếng cười, những cái ôm thật chặt và những buổi tối bình yên bên những người thương yêu nhất.',
    s2t: 'Ánh sáng hy vọng cho năm mới',
    s2b: 'Nguyện cầu ánh sao Giáng sinh dịu dàng soi rọi mọi nẻo đường, mang đến niềm tin, sự bình tâm và những khởi đầu thật đẹp cho chặng đường phía trước.',
    s3t: 'Một mùa Noel trọn vẹn yêu thương',
    s3b: 'Cảm ơn vì đã luôn ở bên, sẻ chia và đồng hành qua bao khoảnh khắc đáng nhớ. Chúc bạn một mùa Giáng sinh thật khỏe mạnh, an nhiên và một năm mới rạng rỡ niềm vui.',
    f: 'Noel An Lành 2026 — Gửi trọn yêu thương đến mọi nhà.',
    m: '',
  });

  const ALLOWED_KEYS = Object.keys(DEFAULT_WISHES);
  const CACHE_PREFIX = 'noel_card_cache_';
  let cachedPromise = null;

  function buildDiff(customData) {
    if (!customData || typeof customData !== 'object') return {};
    const diff = {};
    for (const key of ALLOWED_KEYS) {
      if (typeof customData[key] !== 'string') continue;
      const value = customData[key].trim();
      if (value && value !== DEFAULT_WISHES[key]) {
        diff[key] = value;
      }
    }
    return diff;
  }

  function sanitizeObject(parsed) {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const sanitized = {};
    for (const key of ALLOWED_KEYS) {
      if (typeof parsed[key] === 'string' && parsed[key].trim()) {
        sanitized[key] = parsed[key].trim();
      }
    }
    return Object.keys(sanitized).length > 0 ? sanitized : null;
  }

  function bytesToBase64Url(bytes) {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, chunk);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToBytes(str) {
    const base64 = str.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (base64.length % 4)) % 4;
    const padded = base64 + '='.repeat(padLength);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  async function decompressBytes(bytes) {
    if (typeof DecompressionStream === 'undefined') return null;
    try {
      const stream = new Blob([bytes])
        .stream()
        .pipeThrough(new DecompressionStream('deflate-raw'));
      const buffer = await new Response(stream).arrayBuffer();
      return new Uint8Array(buffer);
    } catch (_) {
      return null;
    }
  }

  /**
   * Encodes custom fields using universal UTF-8 Base64URL (works on all browsers & WebViews).
   */
  async function encodeWishes(customData) {
    const diff = buildDiff(customData);
    if (Object.keys(diff).length === 0) return '';
    const rawBytes = new TextEncoder().encode(JSON.stringify(diff));
    return 'u:' + bytesToBase64Url(rawBytes);
  }

  /**
   * Decodes ?d=... payload (supports both universal u: and legacy z:).
   */
  async function decodeWishes(encoded) {
    if (!encoded || typeof encoded !== 'string') return null;
    try {
      let bytes = null;
      if (encoded.startsWith('z:')) {
        bytes = await decompressBytes(base64UrlToBytes(encoded.slice(2)));
      } else if (encoded.startsWith('u:')) {
        bytes = base64UrlToBytes(encoded.slice(2));
      } else {
        bytes = base64UrlToBytes(encoded);
      }
      if (!bytes) return null;
      const parsed = JSON.parse(new TextDecoder().decode(bytes));
      return sanitizeObject(parsed);
    } catch (_) {
      return null;
    }
  }

  /**
   * Saves custom wishes to Netlify Blobs and returns a 6-char short ID.
   * Returns null if running locally (file://) or if the API is unavailable.
   */
  async function createShortCard(customData) {
    if (window.location.protocol === 'file:') return null;
    const diff = buildDiff(customData);
    if (Object.keys(diff).length === 0) return null;

    try {
      const res = await fetch('/.netlify/functions/card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(diff),
      });
      if (!res.ok) return null;
      const payload = await res.json();
      if (payload && payload.id) {
        try {
          sessionStorage.setItem(CACHE_PREFIX + payload.id, JSON.stringify(diff));
        } catch (_) {}
        return payload.id;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  async function fetchShortCard(id) {
    if (!id) return null;
    try {
      const cached = sessionStorage.getItem(CACHE_PREFIX + id);
      if (cached) {
        const parsed = sanitizeObject(JSON.parse(cached));
        if (parsed) return parsed;
      }
    } catch (_) {}

    if (window.location.protocol === 'file:') return null;

    try {
      const res = await fetch('/.netlify/functions/card?id=' + encodeURIComponent(id), {
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const payload = await res.json();
      const sanitized = sanitizeObject(payload && payload.data);
      if (sanitized) {
        try {
          sessionStorage.setItem(CACHE_PREFIX + id, JSON.stringify(sanitized));
        } catch (_) {}
      }
      return sanitized;
    } catch (_) {
      return null;
    }
  }

  function getUrlParams() {
    try {
      const params = new URLSearchParams(window.location.search);
      return {
        id: (params.get('id') || '').trim(),
        d: (params.get('d') || '').trim(),
      };
    } catch (_) {
      return { id: '', d: '' };
    }
  }

  function getEncodedParam() {
    return getUrlParams().d;
  }

  function loadCurrentWishes() {
    if (cachedPromise) return cachedPromise;
    cachedPromise = (async () => {
      const { id, d } = getUrlParams();
      if (id) {
        const fromCloud = await fetchShortCard(id);
        if (fromCloud) return fromCloud;
      }
      if (d) {
        return decodeWishes(d);
      }
      return null;
    })();
    return cachedPromise;
  }

  async function applyCardPersonalization() {
    const { id, d } = getUrlParams();
    const cardLink = document.getElementById('card-link');
    if (cardLink) {
      if (id) {
        cardLink.setAttribute('href', './greeting.html?id=' + encodeURIComponent(id));
      } else if (d) {
        cardLink.setAttribute('href', './greeting.html?d=' + encodeURIComponent(d));
      }
    }

    if (!id && !d) return;

    const data = await loadCurrentWishes();
    if (!data || !data.n) return;

    const badge = document.getElementById('recipient-badge');
    const nameEl = document.getElementById('recipient-name');
    if (badge && nameEl) {
      nameEl.textContent = data.n;
      badge.hidden = false;
    }

    document.title = 'Thiệp Giáng Sinh gửi ' + data.n + ' — Noel An Lành';
  }

  async function applyGreetingPersonalization() {
    const { id, d } = getUrlParams();
    if (!id && !d) return;

    const data = await loadCurrentWishes();
    if (!data) return;

    if (data.n) {
      document.title = 'Chúc Giáng Sinh ' + data.n + ' — Noel An Lành';
      const recipientBadge = document.getElementById('greeting-recipient');
      const recipientName = document.getElementById('greeting-recipient-name');
      if (recipientBadge && recipientName) {
        recipientName.textContent = data.n;
        recipientBadge.hidden = false;
      }
    }

    const fields = document.querySelectorAll('[data-wish-field]');
    fields.forEach((el) => {
      const key = el.getAttribute('data-wish-field');
      if (key && data[key]) {
        el.textContent = data[key];
        if (el.hidden) {
          el.hidden = false;
        }
      }
    });
  }

  function autoInit() {
    const page = document.body && document.body.dataset ? document.body.dataset.page : '';
    if (page === 'card') {
      applyCardPersonalization();
    } else if (page === 'greeting') {
      applyGreetingPersonalization();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInit);
  } else {
    autoInit();
  }

  global.ChristmasPersonalize = {
    DEFAULT_WISHES,
    buildDiff,
    encodeWishes,
    decodeWishes,
    createShortCard,
    fetchShortCard,
    getUrlParams,
    getEncodedParam,
    loadCurrentWishes,
    applyCardPersonalization,
    applyGreetingPersonalization,
  };
})(window);
