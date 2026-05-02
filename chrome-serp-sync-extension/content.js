const SYNC_ENDPOINTS = [
  'http://127.0.0.1:3001/api/external-expansion/sync',
  'http://localhost:3001/api/external-expansion/sync',
];
const QUEUE_ENDPOINTS = [
  'http://127.0.0.1:3001/api/external-expansion/queue',
  'http://localhost:3001/api/external-expansion/queue',
];
const QUEUE_STATE_KEY = 'keywordFactorySerpQueueState';

const normalizeTerm = (value) =>
  String(value || '')
    .replace(/\s[-|–—]\s.*$/g, '')
    .replace(/\b(?:amazon|youtube|facebook|linkedin|pinterest)\b/gi, '')
    .replace(/[^a-zA-Z0-9+./ -]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const getQuery = () => new URLSearchParams(window.location.search).get('q') || '';

const getGoogleSearchUrl = (query) =>
  `https://www.google.com/search?q=${encodeURIComponent(query)}`;

const readQueueState = () => {
  try {
    return JSON.parse(window.localStorage.getItem(QUEUE_STATE_KEY) || '{}');
  } catch (_error) {
    return {};
  }
};

const writeQueueState = (state) => {
  window.localStorage.setItem(QUEUE_STATE_KEY, JSON.stringify(state));
};

const stopQueue = () => {
  writeQueueState({ running: false });
};

const hasQueryOverlap = (term, query) => {
  const lower = term.toLowerCase();
  const queryTokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  return queryTokens.length === 0 || queryTokens.some((token) => lower.includes(token));
};

const isUsefulTerm = (term, query) => {
  const normalized = normalizeTerm(term);
  const words = normalized.split(/\s+/).filter(Boolean);
  return (
    normalized.length >= 4 &&
    words.length >= 2 &&
    words.length <= 10 &&
    !normalized.toLowerCase().includes('google search') &&
    hasQueryOverlap(normalized, query)
  );
};

const titleToPhrases = (title) => {
  const chunks = normalizeTerm(title)
    .split(/\s[-|–—:]\s|[|•]/g)
    .map(normalizeTerm)
    .filter(Boolean);

  return chunks.flatMap((chunk) => {
    const words = chunk.split(/\s+/).filter(Boolean);
    if (words.length <= 5) {
      return [chunk];
    }

    const phrases = [];
    for (let size = 3; size <= 5; size += 1) {
      for (let index = 0; index <= words.length - size; index += 1) {
        phrases.push(words.slice(index, index + size).join(' '));
      }
    }
    return phrases;
  });
};

const addEntry = (entries, seen, keyword, source, seedQuery, extra = {}) => {
  const normalized = normalizeTerm(keyword);
  const key = `${source}::${normalized.toLowerCase()}`;
  if (!isUsefulTerm(normalized, seedQuery) || seen.has(key)) {
    return;
  }

  seen.add(key);
  entries.push({
    keyword: normalized,
    source,
    seedQuery,
    ...extra,
  });
};

const collectSerpEntries = () => {
  const seedQuery = getQuery();
  const entries = [];
  const seen = new Set();

  document.querySelectorAll('h3').forEach((heading) => {
    const rawTitle = normalizeTerm(heading.textContent || '');
    const link = heading.closest('a');
    titleToPhrases(rawTitle).forEach((phrase) => {
      addEntry(entries, seen, phrase, 'google_serp_title', seedQuery, {
        rawTitle,
        url: link?.href || '',
      });
    });
  });

  document.querySelectorAll('a[href*="/search?q="], a[href*="search?q="]').forEach((link) => {
    const text = normalizeTerm(link.textContent || '');
    const href = link.getAttribute('href') || '';
    const queryMatch = href.match(/[?&]q=([^&]+)/);
    const queryText = queryMatch ? decodeURIComponent(queryMatch[1].replace(/\+/g, ' ')) : '';
    const relatedTerm = normalizeTerm(text || queryText);
    if (relatedTerm && relatedTerm.toLowerCase() !== seedQuery.toLowerCase()) {
      addEntry(entries, seen, relatedTerm, 'google_related_search', seedQuery, {
        url: link.href || '',
      });
    }
  });

  return {
    query: seedQuery,
    pageUrl: window.location.href,
    entries,
  };
};

const syncEntries = async () => {
  const payload = collectSerpEntries();
  if (payload.entries.length === 0) {
    return { ok: false, message: '没有读到可同步的 SERP 标题或相关搜索。' };
  }

  let lastError = null;
  for (const endpoint of SYNC_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      return { ok: true, message: `已同步 ${payload.entries.length} 条 SERP / Related。` };
    } catch (error) {
      lastError = error;
    }
  }

  return {
    ok: false,
    message: `同步失败：${lastError?.message || '请确认 npm run sync-server 正在运行。'}`,
  };
};

const fetchQueue = async () => {
  let lastError = null;
  for (const endpoint of QUEUE_ENDPOINTS) {
    try {
      const response = await fetch(endpoint);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const payload = await response.json();
      return payload.queue;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('Unable to load queue.');
};

const navigateToQueueIndex = (queue, index) => {
  const query = queue?.queries?.[index];
  if (!query) {
    return false;
  }
  window.location.href = getGoogleSearchUrl(query);
  return true;
};

const continueQueueIfRunning = async (status) => {
  const state = readQueueState();
  if (!state.running || state.processing) {
    return;
  }

  let queue;
  try {
    queue = await fetchQueue();
  } catch (error) {
    status.textContent = `队列读取失败：${error?.message || 'unknown'}`;
    stopQueue();
    return;
  }

  const queries = Array.isArray(queue?.queries) ? queue.queries : [];
  const index = Number(state.index || 0);
  if (queries.length === 0 || index >= queries.length) {
    status.textContent = '队列完成';
    stopQueue();
    return;
  }

  const currentQuery = getQuery();
  const targetQuery = queries[index];
  if (currentQuery.toLowerCase() !== targetQuery.toLowerCase()) {
    status.textContent = `跳转 ${index + 1}/${queries.length}`;
    navigateToQueueIndex(queue, index);
    return;
  }

  writeQueueState({ ...state, processing: true });
  const delayMs = Number(queue.delayMs || 5000);
  status.textContent = `等待页面稳定 ${index + 1}/${queries.length}`;

  window.setTimeout(async () => {
    const result = await syncEntries();
    const nextIndex = index + 1;
    if (!result.ok) {
      status.textContent = result.message;
      writeQueueState({ running: true, processing: false, index });
      return;
    }

    if (nextIndex >= queries.length) {
      status.textContent = `队列完成，同步 ${index + 1}/${queries.length}`;
      stopQueue();
      return;
    }

    writeQueueState({ running: true, processing: false, index: nextIndex });
    status.textContent = `已同步 ${index + 1}/${queries.length}，跳下一个`;
    navigateToQueueIndex(queue, nextIndex);
  }, delayMs);
};

const installPanel = () => {
  if (document.getElementById('keyword-factory-serp-sync')) {
    return;
  }

  if (!/\/search($|\?)/.test(window.location.pathname + window.location.search)) {
    return;
  }

  const panel = document.createElement('div');
  panel.id = 'keyword-factory-serp-sync';
  panel.style.cssText = [
    'position:fixed',
    'right:18px',
    'bottom:88px',
    'z-index:2147483647',
    'display:flex',
    'align-items:center',
    'gap:8px',
    'padding:10px',
    'border:1px solid #90cdf4',
    'border-radius:999px',
    'background:#ebf8ff',
    'box-shadow:0 12px 28px rgba(15,23,42,.18)',
    'font:13px/1.4 Arial,sans-serif',
    'color:#2c5282',
  ].join(';');

  const makeButton = (text) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.style.cssText = [
    'border:0',
    'border-radius:999px',
    'background:#2b6cb0',
    'color:white',
    'font-weight:700',
    'padding:8px 12px',
    'cursor:pointer',
  ].join(';');
    return button;
  };

  const button = makeButton('同步SERP到工厂');
  const queueButton = makeButton('开始队列');
  const stopButton = makeButton('停止');
  stopButton.style.background = '#c53030';

  const status = document.createElement('span');
  status.textContent = 'Ready';
  status.style.cssText = 'max-width:220px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';

  button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = '同步中...';
    status.textContent = '读取页面标题';
    const result = await syncEntries();
    status.textContent = result.message;
    button.textContent = '同步SERP到工厂';
    button.disabled = false;
  });

  queueButton.addEventListener('click', async () => {
    try {
      const queue = await fetchQueue();
      if (!Array.isArray(queue?.queries) || queue.queries.length === 0) {
        status.textContent = '队列为空，请先在 App 发送当前批';
        return;
      }
      writeQueueState({ running: true, processing: false, index: Number(queue.startIndex || 0) });
      status.textContent = `队列开始：${queue.queries.length} 个`;
      navigateToQueueIndex(queue, Number(queue.startIndex || 0));
    } catch (error) {
      status.textContent = `队列失败：${error?.message || 'unknown'}`;
    }
  });

  stopButton.addEventListener('click', () => {
    stopQueue();
    status.textContent = '队列已停止';
  });

  panel.append(button, queueButton, stopButton, status);
  document.documentElement.appendChild(panel);
  continueQueueIfRunning(status);
};

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'SYNC_CURRENT_SERP') {
    syncEntries().then(sendResponse);
    return true;
  }

  if (message?.type === 'START_SERP_QUEUE') {
    fetchQueue()
      .then((queue) => {
        if (!Array.isArray(queue?.queries) || queue.queries.length === 0) {
          sendResponse({ ok: false, message: '队列为空，请先在 App 发送当前批。' });
          return;
        }

        writeQueueState({ running: true, processing: false, index: Number(queue.startIndex || 0) });
        navigateToQueueIndex(queue, Number(queue.startIndex || 0));
        sendResponse({ ok: true, message: `队列开始：${queue.queries.length} 个 query。` });
      })
      .catch((error) => {
        sendResponse({ ok: false, message: `队列失败：${error?.message || 'unknown'}` });
      });
    return true;
  }

  if (message?.type === 'STOP_SERP_QUEUE') {
    stopQueue();
    sendResponse({ ok: true, message: '队列已停止。' });
    return false;
  }

  return false;
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', installPanel, { once: true });
} else {
  installPanel();
}

window.addEventListener('load', installPanel, { once: true });
