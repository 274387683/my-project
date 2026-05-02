export const EXTERNAL_EXPANSION_HANDOFF_KEY = 'keywordScoring.externalExpansionKeywords';

export const readExternalExpansionHandoff = (): string[] => {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(EXTERNAL_EXPANSION_HANDOFF_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  } catch (_error) {
    return [];
  }
};

export const writeExternalExpansionHandoff = (keywords: string[]) => {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(EXTERNAL_EXPANSION_HANDOFF_KEY, JSON.stringify(keywords));
};

export const clearExternalExpansionHandoff = () => {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.removeItem(EXTERNAL_EXPANSION_HANDOFF_KEY);
};
