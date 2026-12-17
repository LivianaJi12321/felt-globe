// Turning a file from the user's computer into something we can store.
import exifr from '../vendor/exifr.js';
import { analyze } from './analyze.js';

/** Where the photo was taken, from its hidden EXIF data. The date is not read: the user chooses it. */
async function readGps(file) {
  const gps = await exifr.gps(file).catch(() => null);
  const valid = gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude) && (gps.latitude || gps.longitude);
  return valid ? { lat: gps.latitude, lon: gps.longitude } : null;
}

function shrink(bitmap, maxSide, quality) {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('encode failed'))), 'image/jpeg', quality));
}

/**
 * Returns { gps, kind, palette, name, blob, thumb }. Throws if the browser can't open the image
 * (typically HEIC outside Safari). Re-encoding also strips the hidden GPS data from the saved copy.
 * kind comes from analyze.js and decides the shape of this photo's floor. palette is saved but not used at the moment:
 * floors get random colours (see floors.js).
 */
export async function processPhoto(file) {
  const gps = await readGps(file);
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    return {
      gps,
      ...analyze(bitmap),
      name: file.name.replace(/\.[^.]+$/, ''),
      blob: await shrink(bitmap, 2000, 0.86),
      thumb: await shrink(bitmap, 520, 0.8),
    };
  } finally {
    bitmap.close();
  }
}
