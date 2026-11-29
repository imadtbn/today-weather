const IMAGE_EXTENSIONS = /\.(?:avif|gif|jpe?g|png|webp)$/i;

export function normalizeImageName(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function imagePriority(filename) {
  if (/\\.webp$/i.test(filename)) return 0;
  if (/\\.avif$/i.test(filename)) return 1;
  if (/\\.jpe?g$/i.test(filename)) return 2;
  if (/\\.png$/i.test(filename)) return 3;
  return 4;
}

/** Resolve an image from the actual images/ directory without relying on case,
 * spaces, apostrophes, hyphens, or the extension stored in the JSON data. */
export function resolveCityImage(city, availableFiles) {
  const files = (availableFiles || []).filter(file => IMAGE_EXTENSIONS.test(file));
  const index = new Map();
  for (const filename of files) {
    const key = normalizeImageName(filename.replace(/\\.[^.]+$/, ''));
    if (!key) continue;
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(filename);
  }

  const configured = String(city?.countryImages || '').replace(/\\\\/g, '/').split('/').pop() || '';
  const keys = [
    configured.replace(/\\.[^.]+$/, ''),
    city?.slug,
    city?.name_en,
    city?.englishName,
    city?.capital,
    city?.name
  ].map(normalizeImageName).filter(Boolean);

  for (const key of [...new Set(keys)]) {
    const matches = index.get(key);
    if (matches?.length) {
      matches.sort((a, b) => imagePriority(a) - imagePriority(b) || a.localeCompare(b));
      return 'images/' + matches[0];
    }
  }
  return null;
}
