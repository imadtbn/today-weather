import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeImageName, resolveCityImage } from '../scripts/world-capital-images.mjs';

const ROOT = join(fileURLToPath(new URL('..', import.meta.url)));
const cities = JSON.parse(readFileSync(join(ROOT, 'data/world-capitals.json'), 'utf8'));
const imageFiles = readdirSync(join(ROOT, 'images'));
const uploadedCapitalImages = [
  'Abuja.jpg', 'Addis Ababa.jpg', 'Bamako.jpg', 'Dodoma.jpg', 'Harare.jpg',
  'Juba.jpg', 'Kampala.jpg', 'Kigali.jpg', 'Maputo.jpg', "N'Djamena.jpg",
  'Nairobi.jpg', 'Niamey.jpg', 'Ouagadougou.jpg', 'Yamoussoukro.jpg'
];

test('world capitals source contains all 195 records', () => {
  assert.equal(cities.length, 195);
  assert.equal(new Set(cities.map(city => city.slug)).size, 195, 'world capital slugs must be unique');
});

test('every configured world-capital image path resolves to a real file', () => {
  const configured = cities.filter(city => city.countryImages);
  const invalid = configured.filter(city => !resolveCityImage(city, imageFiles));
  assert.deepEqual(invalid.map(city => ({ slug: city.slug, path: city.countryImages })), []);
  for (const city of configured) {
    const resolved = resolveCityImage(city, imageFiles);
    assert.ok(resolved && existsSync(join(ROOT, resolved)), `Missing image for ${city.slug}: ${city.countryImages}`);
  }
});

test('all manually uploaded world-capital photos are discovered and resolve to an existing preferred image', () => {
  for (const filename of uploadedCapitalImages) {
    const uploadedPath = join(ROOT, 'images', filename);
    assert.ok(imageFiles.includes(filename), `Expected uploaded file images/${filename}`);
    assert.ok(existsSync(uploadedPath), `Uploaded image does not exist: images/${filename}`);

    const stem = filename.replace(/\.[^.]+$/, '');
    const city = cities.find(item => normalizeImageName(item.slug) === normalizeImageName(stem));
    assert.ok(city, `No world-capital record matches uploaded image ${filename}`);

    const resolved = resolveCityImage(city, imageFiles);
    assert.ok(resolved, `Resolver did not find an image for ${city.slug}`);
    assert.ok(existsSync(join(ROOT, resolved)), `Resolved image does not exist for ${city.slug}: ${resolved}`);

    const resolvedFilename = resolved.split('/').pop();
    const resolvedStem = resolvedFilename.replace(/\.[^.]+$/, '');
    assert.ok(
      normalizeImageName(resolvedStem) === normalizeImageName(stem),
      `Resolved image name does not match ${city.slug}: ${resolved}`
    );
    assert.match(resolvedFilename, /\.(?:avif|gif|jpe?g|png|webp)$/i);
  }
});

test('future uploads resolve across case, spaces, apostrophes, hyphens and extensions', () => {
  const futureFiles = ['New Capital.webp', "King's-Landing.JPG", 'Upper City.png'];
  assert.equal(resolveCityImage({ slug: 'new-capital' }, futureFiles), 'images/New Capital.webp');
  assert.equal(resolveCityImage({ slug: 'kings-landing' }, futureFiles), "images/King's-Landing.JPG");
  assert.equal(resolveCityImage({ countryImages: '/today-weather/images/UPPER-CITY.jpg' }, futureFiles), 'images/Upper City.png');
});

test('missing images are identified for fallback reporting rather than treated as valid paths', () => {
  const missing = cities.filter(city => !resolveCityImage(city, imageFiles));
  assert.ok(missing.length > 0, 'The audit should surface capitals that still need photos');
  console.log(`World-capital image audit: ${cities.length} cities, ${cities.length - missing.length} matched images, ${missing.length} fallback images`);
});
