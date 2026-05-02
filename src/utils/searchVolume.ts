export interface ParsedSearchVolume {
  value: number | null;
  label: string | null;
}

const compactSpaces = (value: string): string => value.replace(/\s+/g, ' ').trim();

const parseSingleVolumeToken = (rawValue: string): number | null => {
  const normalized = rawValue.replace(/,/g, '').trim().toUpperCase();
  if (!normalized) {
    return null;
  }

  const match = normalized.match(/^(\d+(?:\.\d+)?)([KMB])?$/);
  if (!match) {
    return null;
  }

  const base = Number(match[1]);
  if (!Number.isFinite(base)) {
    return null;
  }

  switch (match[2]) {
    case 'K':
      return Math.round(base * 1_000);
    case 'M':
      return Math.round(base * 1_000_000);
    case 'B':
      return Math.round(base * 1_000_000_000);
    default:
      return Math.round(base);
  }
};

export const parseSearchVolume = (rawValue: string | number | null | undefined): ParsedSearchVolume => {
  if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
    return {
      value: rawValue,
      label: String(rawValue),
    };
  }

  if (typeof rawValue !== 'string') {
    return {
      value: null,
      label: null,
    };
  }

  const label = compactSpaces(rawValue);
  if (!label || label === '-' || label.toLowerCase() === 'n/a') {
    return {
      value: null,
      label: null,
    };
  }

  const rangeParts = label
    .replace(/[–—]/g, '-')
    .split('-')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  if (rangeParts.length === 2) {
    const min = parseSingleVolumeToken(rangeParts[0]);
    const max = parseSingleVolumeToken(rangeParts[1]);
    if (min !== null && max !== null) {
      return {
        value: Math.round((min + max) / 2),
        label,
      };
    }
  }

  return {
    value: parseSingleVolumeToken(label),
    label,
  };
};
