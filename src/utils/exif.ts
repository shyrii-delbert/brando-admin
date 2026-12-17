import dayjs from 'dayjs';
import type { ImageExif } from '@/typings/images';

export interface ExifEntry {
  label: string;
  value: string;
  mono?: boolean;
}

function cleanStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function formatCamera(manufacturer?: string, model?: string): string {
  const mfg = cleanStr(manufacturer);
  const mdl = cleanStr(model);
  if (!mfg && !mdl) return '';
  if (!mfg) return mdl;
  if (!mdl) return mfg;
  if (mdl.toLowerCase().startsWith(mfg.toLowerCase())) {
    return mdl;
  }
  return `${mfg} ${mdl}`;
}

function formatFNumber(val?: string): string {
  const s = cleanStr(val);
  if (!s) return '';
  if (/^[fƒ]\//i.test(s)) return s;
  return `f/${s}`;
}

function formatFocalLength(val?: string): string {
  const s = cleanStr(val);
  if (!s) return '';
  if (/mm$/i.test(s)) return s;
  return `${s}mm`;
}

function formatExposureTime(val?: string): string {
  const s = cleanStr(val);
  if (!s) return '';
  if (/s$/i.test(s)) return s;
  const num = Number(s);
  if (Number.isFinite(num) && num > 0 && num < 1) {
    const denom = Math.round(1 / num);
    if (denom > 1) return `1/${denom}s`;
  }
  return `${s}s`;
}

function formatIso(val?: string): string {
  const s = cleanStr(val);
  if (!s) return '';
  if (/^iso\s*/i.test(s)) return s.toUpperCase();
  return `ISO ${s}`;
}

function formatDateTime(val?: string): string {
  const s = cleanStr(val);
  if (!s) return '';
  const normalized = s.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3');
  const parsed = dayjs(normalized);
  return parsed.isValid() ? parsed.format('YYYY/MM/DD HH:mm:ss') : s;
}

export function formatExifEntries(exif?: ImageExif | null): ExifEntry[] {
  if (!exif) return [];
  const entries: ExifEntry[] = [];

  const camera = formatCamera(exif.manufacturer, exif.model);
  if (camera) entries.push({ label: '相机', value: camera });

  const lens = cleanStr(exif.lens);
  if (lens) entries.push({ label: '镜头', value: lens });

  const focal = formatFocalLength(exif.focalLength);
  if (focal) entries.push({ label: '焦距', value: focal, mono: true });

  const aperture = formatFNumber(exif.fNumber);
  if (aperture) entries.push({ label: '光圈', value: aperture, mono: true });

  const shutter = formatExposureTime(exif.exposureTime);
  if (shutter) entries.push({ label: '快门', value: shutter, mono: true });

  const iso = formatIso(exif.iso);
  if (iso) entries.push({ label: '感光度', value: iso, mono: true });

  const ev = cleanStr(exif.ev);
  if (ev) entries.push({ label: '曝光补偿', value: ev, mono: true });

  const dt = formatDateTime(exif.dateTime);
  if (dt) entries.push({ label: '拍摄时间', value: dt, mono: true });

  if (
    typeof exif.gpsLatitude === 'number' &&
    typeof exif.gpsLongitude === 'number' &&
    Number.isFinite(exif.gpsLatitude) &&
    Number.isFinite(exif.gpsLongitude)
  ) {
    entries.push({
      label: '坐标',
      value: `${exif.gpsLatitude.toFixed(5)}, ${exif.gpsLongitude.toFixed(5)}`,
      mono: true,
    });
  }

  return entries;
}

export function hasExifData(exif?: ImageExif | null): boolean {
  if (!exif || typeof exif !== 'object') return false;
  return Object.values(exif).some(
    (v) => v !== null && v !== undefined && String(v).trim() !== ''
  );
}
