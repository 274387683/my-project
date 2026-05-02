import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const dataDir = path.join(repoRoot, '.local-data', 'extension-sync');
const latestBatchPath = path.join(dataDir, 'latest.json');
const latestExternalExpansionPath = path.join(dataDir, 'external-expansion-latest.json');
const externalQueuePath = path.join(dataDir, 'external-expansion-queue.json');
const appBackupDir = path.join(dataDir, 'app-backups');
const latestAppBackupPath = path.join(appBackupDir, 'latest.json');
const aiSettingsPath = path.join(dataDir, 'ai-settings.json');
const port = Number(process.env.SYNC_SERVER_PORT || 3001);

const externalSourceLabels = {
  autocomplete: 'google_autocomplete',
  serp_title: 'google_serp_title',
  related_search: 'google_related_search',
};

const sendJson = (response, statusCode, payload) => {
  response.writeHead(statusCode, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json; charset=utf-8',
  });
  response.end(JSON.stringify(payload));
};

const ensureDataDir = async () => {
  await mkdir(dataDir, { recursive: true });
  await mkdir(appBackupDir, { recursive: true });
};

const readLatestBatch = async () => {
  try {
    const content = await readFile(latestBatchPath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
};

const readLatestExternalExpansionBatch = async () => {
  try {
    const content = await readFile(latestExternalExpansionPath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
};

const readExternalExpansionQueue = async () => {
  try {
    const content = await readFile(externalQueuePath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
};

const readLatestAppBackup = async () => {
  try {
    const content = await readFile(latestAppBackupPath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
};

const readAiSettings = async () => {
  try {
    const content = await readFile(aiSettingsPath, 'utf-8');
    const parsed = JSON.parse(content);
    return {
      provider:
        parsed?.provider === 'gemini' || parsed?.provider === 'openai'
          ? parsed.provider
          : 'openai',
      apiKey: typeof parsed?.apiKey === 'string' ? parsed.apiKey.trim() : '',
      model:
        typeof parsed?.model === 'string' && parsed.model.trim().length > 0
          ? parsed.model.trim()
          : '',
    };
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      return {
        provider: 'openai',
        apiKey: '',
        model: '',
      };
    }
    throw error;
  }
};

const normalizeKeyword = (entry) => {
  if (!entry || typeof entry !== 'object') {
    return null;
  }

  const keyword =
    typeof entry.keyword === 'string'
      ? entry.keyword.trim()
      : '';

  if (!keyword) {
    return null;
  }

  return {
    keyword,
    searchVolume:
      typeof entry.searchVolume === 'string'
        ? entry.searchVolume.trim()
        : typeof entry.volume === 'string'
          ? entry.volume.trim()
          : '',
    competition:
      typeof entry.competition === 'string'
        ? entry.competition.trim()
        : '',
    cpc: typeof entry.cpc === 'string' ? entry.cpc.trim() : 'N/A',
    source: typeof entry.source === 'string' ? entry.source.trim() || 'google_ads' : 'google_ads',
    syncedAt:
      typeof entry.syncedAt === 'string' && entry.syncedAt.trim().length > 0
        ? entry.syncedAt
        : new Date().toISOString(),
  };
};

const normalizeExternalExpansionEntry = (entry) => {
  if (!entry || typeof entry !== 'object') {
    return null;
  }

  const keyword = normalizeExternalTerm(
    typeof entry.keyword === 'string'
      ? entry.keyword
      : typeof entry.title === 'string'
        ? entry.title
        : ''
  );

  if (!keyword) {
    return null;
  }

  const seedQuery =
    typeof entry.seedQuery === 'string' && entry.seedQuery.trim().length > 0
      ? entry.seedQuery.trim()
      : typeof entry.query === 'string'
        ? entry.query.trim()
        : '';

  return {
    keyword,
    source:
      typeof entry.source === 'string' && entry.source.trim().length > 0
        ? entry.source.trim()
        : 'google_serp_title',
    seedQuery,
    rawTitle:
      typeof entry.rawTitle === 'string' && entry.rawTitle.trim().length > 0
        ? entry.rawTitle.trim()
        : undefined,
    url:
      typeof entry.url === 'string' && entry.url.trim().length > 0
        ? entry.url.trim()
        : undefined,
    syncedAt: new Date().toISOString(),
  };
};

const readRequestBody = (request) =>
  new Promise((resolve, reject) => {
    let body = '';
    request.on('data', (chunk) => {
      body += chunk;
    });
    request.on('end', () => {
      resolve(body);
    });
    request.on('error', reject);
  });

const requestTitlePolish = async ({
  provider,
  apiKey,
  model,
  title,
  product,
  requiredPhrases,
  optionalPhrases,
  maxChars,
}) => {
  if (!apiKey) {
    throw new Error(`${provider === 'gemini' ? 'GEMINI_API_KEY' : 'OPENAI_API_KEY'} is not configured.`);
  }

  const requiredList = requiredPhrases.filter(Boolean).join(', ');
  const optionalList = optionalPhrases.filter(Boolean).join(', ');
  const prompt = [
    'Rewrite this Alibaba product title into one readable title.',
    `Current title: ${title}`,
    `Product: ${product}`,
    `Must preserve these required phrases exactly or with natural spacing/casing: ${requiredList || 'none'}.`,
    `If the current title is still short, prioritize adding these related structural phrases when they truly fit: ${optionalList || 'none'}.`,
    `Hard rules: keep the same product meaning, do not add unrelated claims, do not add cheap/best/top quality/free, stay within ${maxChars} characters, improve readability, avoid keyword stuffing, output one title only.`,
    'Return plain text only.',
  ].join('\n');

  let polishedTitle = '';

  if (provider === 'gemini') {
    const targetModel = model || process.env.GEMINI_TITLE_MODEL || 'gemini-2.5-flash';
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: prompt }],
            },
          ],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 120,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini title polish failed with ${response.status}: ${errorText}`);
    }

    const payload = await response.json();
    polishedTitle =
      payload?.candidates?.[0]?.content?.parts
        ?.map((part) => (typeof part?.text === 'string' ? part.text : ''))
        .join(' ')
        .trim() || '';
  } else {
    const targetModel = model || process.env.OPENAI_TITLE_MODEL || 'gpt-5';
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: targetModel,
        input: prompt,
        max_output_tokens: 120,
        text: {
          format: {
            type: 'text',
          },
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OpenAI title polish failed with ${response.status}: ${errorText}`);
    }

    const payload = await response.json();
    polishedTitle =
      typeof payload.output_text === 'string'
        ? payload.output_text.trim()
        : '';
  }

  if (!polishedTitle) {
    throw new Error('AI returned an empty polished title.');
  }

  return polishedTitle;
};

const decodeHtml = (value) =>
  value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(Number(code)));

const stripTags = (value) => decodeHtml(value.replace(/<[^>]*>/g, ' '));

const normalizeExternalTerm = (value) =>
  decodeHtml(value)
    .replace(/\s[-|–—]\s.*$/g, '')
    .replace(/\b(?:amazon|youtube|facebook|linkedin|pinterest)\b/gi, '')
    .replace(/[^a-zA-Z0-9+./ -]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const isUsefulExternalTerm = (term, seedQuery = '') => {
  const normalized = normalizeExternalTerm(term);
  const lower = normalized.toLowerCase();
  const seedTokens = seedQuery.toLowerCase().split(/\s+/).filter(Boolean);
  const hasSeedOverlap = seedTokens.some((token) => lower.includes(token));
  const wordCount = lower.split(/\s+/).filter(Boolean).length;

  return (
    normalized.length >= 4 &&
    wordCount >= 2 &&
    wordCount <= 9 &&
    !lower.includes('google search') &&
    !lower.startsWith('http') &&
    (hasSeedOverlap || seedTokens.length === 0)
  );
};

const addExternalEntry = (entries, seen, keyword, source, seedQuery, extra = {}) => {
  const normalizedKeyword = normalizeExternalTerm(keyword);
  const key = normalizedKeyword.toLowerCase();
  if (!isUsefulExternalTerm(normalizedKeyword, seedQuery) || seen.has(key)) {
    return;
  }

  seen.add(key);
  entries.push({
    keyword: normalizedKeyword,
    source: externalSourceLabels[source] || source,
    seedQuery,
    ...extra,
  });
};

const fetchAutocomplete = async (query) => {
  const url = `https://suggestqueries.google.com/complete/search?client=firefox&hl=en&q=${encodeURIComponent(
    query
  )}`;
  const response = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124 Safari/537.36',
    },
  });
  if (!response.ok) {
    throw new Error(`Autocomplete failed with ${response.status}`);
  }
  const payload = await response.json();
  return Array.isArray(payload?.[1]) ? payload[1] : [];
};

const fetchSerpHtml = async (query, start = 0) => {
  const url = `https://www.google.com/search?q=${encodeURIComponent(
    query
  )}&hl=en&gl=us&pws=0&num=10${start > 0 ? `&start=${start}` : ''}`;
  const response = await fetch(url, {
    headers: {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124 Safari/537.36',
    },
  });
  if (!response.ok) {
    throw new Error(`SERP fetch failed with ${response.status}`);
  }
  return response.text();
};

const extractSerpTitles = (html) => {
  const titles = [];
  const h3Regex = /<h3[^>]*>([\s\S]*?)<\/h3>/gi;
  let match;
  while ((match = h3Regex.exec(html)) !== null) {
    const title = normalizeExternalTerm(stripTags(match[1]));
    if (title) {
      titles.push(title);
    }
  }
  return titles;
};

const titleToPhrases = (title) => {
  const chunks = title
    .split(/\s[-|–—:]\s|[|•]/g)
    .map(normalizeExternalTerm)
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

const extractRelatedSearches = (html, seedQuery) => {
  const related = [];
  const seen = new Set();
  const hrefRegex = /\/search\?q=([^"&]+)[^"]*/gi;
  let match;
  while ((match = hrefRegex.exec(html)) !== null) {
    const term = normalizeExternalTerm(decodeURIComponent(match[1].replace(/\+/g, ' ')));
    const key = term.toLowerCase();
    if (key && key !== seedQuery.toLowerCase() && !seen.has(key)) {
      seen.add(key);
      related.push(term);
    }
  }
  return related;
};

const scrapeExternalExpansion = async ({ queries, sources, maxQueries }) => {
  const safeQueries = Array.isArray(queries)
    ? queries.map((query) => String(query || '').trim()).filter(Boolean).slice(0, maxQueries || 10)
    : [];
  const safeSources = new Set(
    Array.isArray(sources) && sources.length > 0
      ? sources
      : ['autocomplete', 'serp_title', 'related_search']
  );
  const entries = [];
  const seen = new Set();
  const errors = [];

  for (const query of safeQueries) {
    try {
      if (safeSources.has('autocomplete')) {
        const suggestions = await fetchAutocomplete(query);
        suggestions.forEach((suggestion) =>
          addExternalEntry(entries, seen, suggestion, 'autocomplete', query)
        );
      }

      if (safeSources.has('serp_title') || safeSources.has('related_search')) {
        const html = await fetchSerpHtml(query, 0);

        if (safeSources.has('serp_title')) {
          extractSerpTitles(html).slice(0, 10).forEach((title) => {
            titleToPhrases(title).forEach((phrase) =>
              addExternalEntry(entries, seen, phrase, 'serp_title', query, { rawTitle: title })
            );
          });
        }

        if (safeSources.has('related_search')) {
          extractRelatedSearches(html, query).forEach((relatedTerm) =>
            addExternalEntry(entries, seen, relatedTerm, 'related_search', query)
          );
        }
      }
    } catch (error) {
      errors.push({
        query,
        error: error instanceof Error ? error.message : 'Unknown scrape error.',
      });
    }
  }

  return {
    count: entries.length,
    entries,
    errors,
  };
};

const server = createServer(async (request, response) => {
  if (!request.url) {
    sendJson(response, 400, { error: 'Missing request URL.' });
    return;
  }

  const url = new URL(request.url, `http://localhost:${port}`);

  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    response.end();
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/extension/latest') {
    const latestBatch = await readLatestBatch();
    sendJson(response, 200, {
      batch: latestBatch,
    });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/extension/sync') {
    readRequestBody(request).then(async (body) => {
      try {
        const payload = body ? JSON.parse(body) : {};
        const keywords = Array.isArray(payload.keywords)
          ? payload.keywords.map(normalizeKeyword).filter(Boolean)
          : [];

        if (keywords.length === 0) {
          sendJson(response, 400, { error: 'No valid keywords received.' });
          return;
        }

        const batch = {
          count: keywords.length,
          source: 'google_ads_extension',
          receivedAt: new Date().toISOString(),
          keywords,
        };

        await ensureDataDir();
        await writeFile(latestBatchPath, JSON.stringify(batch, null, 2), 'utf-8');
        sendJson(response, 200, {
          ok: true,
          count: keywords.length,
          batch,
        });
      } catch (error) {
        sendJson(response, 500, {
          error: error instanceof Error ? error.message : 'Unknown sync error.',
        });
      }
    });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/external-expansion/scrape') {
    try {
      const body = await readRequestBody(request);
      const payload = body ? JSON.parse(body) : {};
      const result = await scrapeExternalExpansion({
        queries: payload.queries,
        sources: payload.sources,
        maxQueries: Number(payload.maxQueries || 10),
      });
      sendJson(response, 200, {
        ok: true,
        ...result,
      });
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown external expansion error.',
      });
    }
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/external-expansion/latest') {
    const latestBatch = await readLatestExternalExpansionBatch();
    sendJson(response, 200, {
      batch: latestBatch,
    });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/external-expansion/sync') {
    try {
      const body = await readRequestBody(request);
      const payload = body ? JSON.parse(body) : {};
      const entries = Array.isArray(payload.entries)
        ? payload.entries.map(normalizeExternalExpansionEntry).filter(Boolean)
        : [];

      if (entries.length === 0) {
        sendJson(response, 400, { error: 'No valid external expansion entries received.' });
        return;
      }

      const batch = {
        count: entries.length,
        source: 'google_serp_extension',
        query: typeof payload.query === 'string' ? payload.query.trim() : '',
        pageUrl: typeof payload.pageUrl === 'string' ? payload.pageUrl.trim() : '',
        receivedAt: new Date().toISOString(),
        entries,
      };

      await ensureDataDir();
      await writeFile(latestExternalExpansionPath, JSON.stringify(batch, null, 2), 'utf-8');
      sendJson(response, 200, {
        ok: true,
        count: entries.length,
        batch,
      });
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown external sync error.',
      });
    }
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/external-expansion/queue') {
    const queue = await readExternalExpansionQueue();
    sendJson(response, 200, {
      queue,
    });
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/app-backup/latest') {
    const backup = await readLatestAppBackup();
    sendJson(response, 200, {
      backup,
    });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/app-backup/save') {
    try {
      const body = await readRequestBody(request);
      const payload = body ? JSON.parse(body) : {};
      const bundle = payload.bundle;

      if (!bundle || typeof bundle !== 'object') {
        sendJson(response, 400, { error: 'No valid app data bundle received.' });
        return;
      }

      const savedAt = new Date().toISOString();
      const backup = {
        savedAt,
        reason: typeof payload.reason === 'string' ? payload.reason : 'manual',
        bundle,
      };
      const fileSafeTimestamp = savedAt.replace(/[:.]/g, '-');
      const timestampedBackupPath = path.join(appBackupDir, `backup-${fileSafeTimestamp}.json`);

      await ensureDataDir();
      await writeFile(latestAppBackupPath, JSON.stringify(backup, null, 2), 'utf-8');
      await writeFile(timestampedBackupPath, JSON.stringify(backup, null, 2), 'utf-8');
      sendJson(response, 200, {
        ok: true,
        savedAt,
        latestPath: latestAppBackupPath,
      });
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown app backup error.',
      });
    }
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/external-expansion/queue') {
    try {
      const body = await readRequestBody(request);
      const payload = body ? JSON.parse(body) : {};
      const queries = Array.isArray(payload.queries)
        ? payload.queries.map((query) => String(query || '').trim()).filter(Boolean)
        : [];

      if (queries.length === 0) {
        sendJson(response, 400, { error: 'No valid queue queries received.' });
        return;
      }

      const queue = {
        count: queries.length,
        queries,
        startIndex: Number(payload.startIndex || 0),
        delayMs: Number(payload.delayMs || 5000),
        createdAt: new Date().toISOString(),
      };

      await ensureDataDir();
      await writeFile(externalQueuePath, JSON.stringify(queue, null, 2), 'utf-8');
      sendJson(response, 200, {
        ok: true,
        queue,
      });
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown queue sync error.',
      });
    }
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/title-polish') {
    try {
      const settings = await readAiSettings();
      const body = await readRequestBody(request);
      const payload = body ? JSON.parse(body) : {};
      const title = typeof payload.title === 'string' ? payload.title.trim() : '';
      const product = typeof payload.product === 'string' ? payload.product.trim() : '';
      const requiredPhrases = Array.isArray(payload.requiredPhrases)
        ? payload.requiredPhrases.map((item) => String(item || '').trim()).filter(Boolean)
        : [];
      const optionalPhrases = Array.isArray(payload.optionalPhrases)
        ? payload.optionalPhrases.map((item) => String(item || '').trim()).filter(Boolean)
        : [];
      const maxChars = Number(payload.maxChars || 128);

      if (!title) {
        sendJson(response, 400, { error: 'Missing title to polish.' });
        return;
      }

      const polishedTitle = await requestTitlePolish({
        provider: settings.provider,
        apiKey: settings.apiKey,
        model: settings.model,
        title,
        product,
        requiredPhrases,
        optionalPhrases,
        maxChars,
      });

      sendJson(response, 200, {
        ok: true,
        polishedTitle,
        model: settings.model || (settings.provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-5'),
        provider: settings.provider,
      });
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown title polish error.',
      });
    }
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/title-polish-config') {
    try {
      const settings = await readAiSettings();
      sendJson(response, 200, {
        provider: settings.provider,
        model:
          settings.model ||
          (settings.provider === 'gemini'
            ? process.env.GEMINI_TITLE_MODEL || 'gemini-2.5-flash'
            : process.env.OPENAI_TITLE_MODEL || 'gpt-5'),
        hasApiKey: settings.apiKey.length > 0,
      });
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown config load error.',
      });
    }
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/title-polish-config') {
    try {
      const body = await readRequestBody(request);
      const payload = body ? JSON.parse(body) : {};
      const provider =
        payload.provider === 'gemini' || payload.provider === 'openai'
          ? payload.provider
          : 'openai';
      const apiKey = typeof payload.apiKey === 'string' ? payload.apiKey.trim() : '';
      const model = typeof payload.model === 'string' ? payload.model.trim() : '';

      await ensureDataDir();
      await writeFile(
        aiSettingsPath,
        JSON.stringify(
          {
            provider,
            apiKey,
            model,
            updatedAt: new Date().toISOString(),
          },
          null,
          2
        ),
        'utf-8'
      );

      sendJson(response, 200, {
        ok: true,
        provider,
        model:
          model ||
          (provider === 'gemini'
            ? process.env.GEMINI_TITLE_MODEL || 'gemini-2.5-flash'
            : process.env.OPENAI_TITLE_MODEL || 'gpt-5'),
        hasApiKey: apiKey.length > 0,
      });
    } catch (error) {
      sendJson(response, 500, {
        error: error instanceof Error ? error.message : 'Unknown config save error.',
      });
    }
    return;
  }

  sendJson(response, 404, { error: 'Not found.' });
});

server.listen(port, async () => {
  await ensureDataDir();
  console.log(`Keyword sync server listening on http://localhost:${port}`);
});
