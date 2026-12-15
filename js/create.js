/**
 * Noel An Lành — Card Creator Controller (create.html)
 * Generates ultra-short cloud links (?id=abc123) on Netlify,
 * with automatic fallback to ?d=u:... when used locally via file://.
 */
(function () {
  const HISTORY_KEY = 'noel_an_lanh_created_cards_v2';
  const MAX_HISTORY = 30;

  const { DEFAULT_WISHES, encodeWishes, createShortCard } = window.ChristmasPersonalize;
  const FIELD_KEYS = Object.keys(DEFAULT_WISHES);

  const form = document.getElementById('wish-form');
  const urlOutput = document.getElementById('generated-url');
  const urlStats = document.getElementById('url-stats');
  const btnCopy = document.getElementById('btn-copy');
  const btnCopyLabel = document.getElementById('btn-copy-label');
  const btnReset = document.getElementById('btn-reset');
  const btnPreviewCard = document.getElementById('btn-preview-card');
  const btnPreviewGreeting = document.getElementById('btn-preview-greeting');
  const previewRecipient = document.getElementById('preview-recipient');
  const previewRecipientName = document.getElementById('preview-recipient-name');
  const previewTitle = document.getElementById('preview-title');
  const historyList = document.getElementById('history-list');
  const historyEmpty = document.getElementById('history-empty');
  const btnClearHistory = document.getElementById('btn-clear-history');

  let currentShortId = '';
  let currentEncoded = '';
  let currentCardUrl = '';
  let updateCounter = 0;

  function buildUrl(page, queryKey, queryVal) {
    const isFile = window.location.protocol === 'file:';
    const target = page === 'card' ? (isFile ? './index.html' : './') : './greeting.html';
    const base = new URL(target, window.location.href);
    base.search = queryVal ? '?' + queryKey + '=' + encodeURIComponent(queryVal) : '';
    base.hash = '';
    return base.toString();
  }

  function populateForm(data) {
    for (const key of FIELD_KEYS) {
      const input = form.elements.namedItem(key);
      if (input) {
        input.value = typeof data[key] === 'string' ? data[key] : DEFAULT_WISHES[key];
      }
    }
  }

  function readFormData() {
    const data = {};
    for (const key of FIELD_KEYS) {
      const input = form.elements.namedItem(key);
      data[key] = input ? input.value : '';
    }
    return data;
  }

  function countChangedFields(data) {
    let count = 0;
    for (const key of FIELD_KEYS) {
      const val = (data[key] || '').trim();
      if (val && val !== DEFAULT_WISHES[key]) count++;
    }
    return count;
  }

  function applyDisplayedLinks(key, val, changedCount, isShort) {
    currentCardUrl = buildUrl('card', key, val);
    const greetingUrl = buildUrl('greeting', key, val);

    urlOutput.value = currentCardUrl;
    btnPreviewCard.href = currentCardUrl;
    btnPreviewGreeting.href = greetingUrl;

    if (changedCount === 0) {
      urlStats.textContent = 'Mặc định';
    } else if (isShort) {
      urlStats.textContent = 'Link ngắn • ' + changedCount + ' mục tùy chỉnh';
    } else {
      urlStats.textContent = changedCount + ' mục tùy chỉnh (bấm nút dưới để tạo link ngắn)';
    }
  }

  async function refreshOutput() {
    const token = ++updateCounter;
    currentShortId = ''; // Invalidate old short ID whenever form changes
    const data = readFormData();

    const name = data.n.trim();
    if (name) {
      previewRecipientName.textContent = name;
      previewRecipient.hidden = false;
    } else {
      previewRecipient.hidden = true;
    }
    previewTitle.textContent = data.ht.trim() || DEFAULT_WISHES.ht;

    const encoded = await encodeWishes(data);
    if (token !== updateCounter) return;

    currentEncoded = encoded;
    const changedCount = countChangedFields(data);
    applyDisplayedLinks('d', encoded, changedCount, false);
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveHistory(items) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, MAX_HISTORY)));
    } catch (_) {}
  }

  function addHistoryEntry(data, url, shortId, encoded) {
    const items = loadHistory();
    const label = data.n.trim() || 'Thiệp không tên';
    const entry = {
      id: Date.now().toString(36),
      label,
      url,
      shortId: shortId || '',
      encoded: encoded || '',
      data,
      createdAt: new Date().toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      }),
    };

    const dedupeKey = shortId || encoded;
    const filtered = items.filter((item) => (item.shortId || item.encoded) !== dedupeKey);
    filtered.unshift(entry);
    saveHistory(filtered);
    renderHistory();
  }

  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return;
      } catch (_) {}
    }
    urlOutput.focus();
    urlOutput.select();
    document.execCommand('copy');
  }

  function renderHistory() {
    const items = loadHistory();
    historyList.textContent = '';

    if (!items.length) {
      historyEmpty.hidden = false;
      historyList.hidden = true;
      btnClearHistory.hidden = true;
      return;
    }

    historyEmpty.hidden = true;
    historyList.hidden = false;
    btnClearHistory.hidden = false;

    items.forEach((item) => {
      const li = document.createElement('li');
      li.className =
        'rounded bg-light-primary-container/70 border border-light-outline-variant/60 px-3 py-2.5 flex items-center justify-between gap-2';

      const info = document.createElement('div');
      info.className = 'min-w-0';

      const title = document.createElement('p');
      title.className = 'text-xs font-semibold text-light-primary truncate';
      title.textContent = item.label;

      const meta = document.createElement('p');
      meta.className = 'text-[11px] text-light-on-surface-variant/80';
      meta.textContent = item.shortId ? item.createdAt + ' • ?id=' + item.shortId : item.createdAt;

      info.appendChild(title);
      info.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'flex items-center gap-1 shrink-0';

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.title = 'Sao chép link';
      copyBtn.className =
        'p-1.5 rounded bg-light-surface-variant hover:bg-light-surface-container-high text-light-primary transition-colors cursor-pointer';
      copyBtn.innerHTML = '<span class="material-symbols-outlined text-sm">content_copy</span>';
      copyBtn.addEventListener('click', async () => {
        const targetUrl = item.shortId
          ? buildUrl('card', 'id', item.shortId)
          : buildUrl('card', 'd', item.encoded);
        await copyText(targetUrl);
        copyBtn.innerHTML = '<span class="material-symbols-outlined text-sm text-light-tertiary">check</span>';
        setTimeout(() => {
          copyBtn.innerHTML = '<span class="material-symbols-outlined text-sm">content_copy</span>';
        }, 1500);
      });

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.title = 'Tải lại để chỉnh sửa';
      editBtn.className =
        'p-1.5 rounded bg-light-surface-variant hover:bg-light-surface-container-high text-light-primary transition-colors cursor-pointer';
      editBtn.innerHTML = '<span class="material-symbols-outlined text-sm">edit</span>';
      editBtn.addEventListener('click', () => {
        populateForm(item.data || DEFAULT_WISHES);
        refreshOutput();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.title = 'Xóa khỏi lịch sử';
      delBtn.className =
        'p-1.5 rounded hover:bg-light-error-container text-light-outline hover:text-light-error transition-colors cursor-pointer';
      delBtn.innerHTML = '<span class="material-symbols-outlined text-sm">delete</span>';
      delBtn.addEventListener('click', () => {
        const next = loadHistory().filter((entry) => entry.id !== item.id);
        saveHistory(next);
        renderHistory();
      });

      actions.appendChild(copyBtn);
      actions.appendChild(editBtn);
      actions.appendChild(delBtn);

      li.appendChild(info);
      li.appendChild(actions);
      historyList.appendChild(li);
    });
  }

  function initTrackOptions() {
    const select = form.elements.namedItem('m');
    const playlist = window.ChristmasMusic && window.ChristmasMusic.PLAYLIST;
    if (!select || !Array.isArray(playlist)) return;

    playlist.forEach((track) => {
      const opt = document.createElement('option');
      opt.value = track.id;
      opt.textContent = track.title + ' — ' + track.artist;
      select.appendChild(opt);
    });
  }

  // Event listeners
  form.addEventListener('input', refreshOutput);
  form.addEventListener('change', refreshOutput);

  btnReset.addEventListener('click', () => {
    populateForm(DEFAULT_WISHES);
    refreshOutput();
  });

  btnCopy.addEventListener('click', async () => {
    const data = readFormData();
    const changedCount = countChangedFields(data);

    if (changedCount === 0) {
      await copyText(currentCardUrl);
      btnCopyLabel.textContent = 'Đã sao chép link mặc định!';
      setTimeout(() => {
        btnCopyLabel.textContent = 'Tạo link ngắn & sao chép';
      }, 1800);
      return;
    }

    btnCopy.disabled = true;
    btnCopyLabel.textContent = 'Đang tạo link ngắn...';

    try {
      let shortId = currentShortId;
      if (!shortId) {
        shortId = await createShortCard(data);
        currentShortId = shortId || '';
      }

      if (shortId) {
        applyDisplayedLinks('id', shortId, changedCount, true);
        await copyText(currentCardUrl);
        addHistoryEntry(data, currentCardUrl, shortId, currentEncoded);
        btnCopyLabel.textContent = 'Đã tạo & sao chép link ngắn!';
      } else {
        // Offline / file:// fallback
        const encoded = await encodeWishes(data);
        currentEncoded = encoded;
        applyDisplayedLinks('d', encoded, changedCount, false);
        await copyText(currentCardUrl);
        addHistoryEntry(data, currentCardUrl, '', encoded);
        btnCopyLabel.textContent = 'Đã sao chép link!';
      }
    } finally {
      btnCopy.disabled = false;
      setTimeout(() => {
        btnCopyLabel.textContent = 'Tạo link ngắn & sao chép';
      }, 2000);
    }
  });

  btnClearHistory.addEventListener('click', () => {
    saveHistory([]);
    renderHistory();
  });

  // Initial setup
  initTrackOptions();
  populateForm(DEFAULT_WISHES);
  refreshOutput();
  renderHistory();
})();
