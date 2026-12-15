/**
 * Noel An Lành — Personalization Module
 * Encodes/decodes custom per-recipient wishes into a compact URL parameter (?d=...)
 * using diff-only JSON + deflate-raw compression (with UTF-8 Base64URL fallback).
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

  async function compressBytes(bytes) {
    if (typeof CompressionStream === 'undefined') return null;
    try {
      const stream = new Blob([bytes])
        .stream()
        .pipeThrough(new CompressionStream('deflate-raw'));
      const buffer = await new Response(stream).arrayBuffer();
      return new Uint8Array(buffer);
    } catch (_) {
      return null;
    }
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
   * Builds a minimal diff object comparing customData against DEFAULT_WISHES
   * and encodes it into a compact URL-safe string.
   */
  async function encodeWishes(customData) {
    if (!customData || typeof customData !== 'object') return '';

    const diff = {};
    for (const key of ALLOWED_KEYS) {
      if (typeof customData[key] !== 'string') continue;
      const value = customData[key].trim();
      if (value && value !== DEFAULT_WISHES[key]) {
        diff[key] = value;
      }
    }

    if (Object.keys(diff).length === 0) return '';

    const json = JSON.stringify(diff);
    const rawBytes = new TextEncoder().encode(json);
    const uncompressed = 'u:' + bytesToBase64Url(rawBytes);

    const compressedBytes = await compressBytes(rawBytes);
    if (compressedBytes) {
      const compressed = 'z:' + bytesToBase64Url(compressedBytes);
      return compressed.length < uncompressed.length ? compressed : uncompressed;
    }

    return uncompressed;
  }

  /**
   * Decodes a ?d=... payload back into a sanitized partial wishes object.
   * Returns null on empty or malformed input.
   */
  async function decodeWishes(encoded) {
    if (!encoded || typeof encoded !== 'string') return null;

    try {
      let bytes = null;
      if (encoded.startsWith('z:')) {
        const compressed = base64UrlToBytes(encoded.slice(2));
        bytes = await decompressBytes(compressed);
      } else if (encoded.startsWith('u:')) {
        bytes = base64UrlToBytes(encoded.slice(2));
      } else {
        bytes = base64UrlToBytes(encoded);
      }

      if (!bytes) return null;

      const json = new TextDecoder().decode(bytes);
      const parsed = JSON.parse(json);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return null;
      }

      const sanitized = {};
      for (const key of ALLOWED_KEYS) {
        if (typeof parsed[key] === 'string' && parsed[key].trim()) {
          sanitized[key] = parsed[key].trim();
        }
      }
      return sanitized;
    } catch (_) {
      return null;
    }
  }

  function getEncodedParam() {
    try {
      return new URLSearchParams(window.location.search).get('d') || '';
    } catch (_) {
      return '';
    }
  }

  async function applyCardPersonalization() {
    const rawParam = getEncodedParam();
    if (!rawParam) return;

    const cardLink = document.getElementById('card-link');
    if (cardLink) {
      cardLink.setAttribute('href', './greeting.html?d=' + encodeURIComponent(rawParam));
    }

    const data = await decodeWishes(rawParam);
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
    const rawParam = getEncodedParam();
    if (!rawParam) return;

    const data = await decodeWishes(rawParam);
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
    encodeWishes,
    decodeWishes,
    getEncodedParam,
    applyCardPersonalization,
    applyGreetingPersonalization,
  };
})(window);
