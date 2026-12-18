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

function formatOneDecimalTrimmed(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function formatFNumber(val?: string): string {
  const s = cleanStr(val);
  if (!s) return '';
  const num = Number(s.replace(/^[fƒ][\s/]*/i, '').trim());
  if (Number.isFinite(num) && num > 0) {
    return `f/${formatOneDecimalTrimmed(num)}`;
  }
  return s;
}

function formatFocalLength(val?: string): string {
  const s = cleanStr(val);
  if (!s) return '';
  const num = Number(s.replace(/\s*mm$/i, '').trim());
  if (Number.isFinite(num) && num > 0) {
    return `${Math.round(num)}mm`;
  }
  return s;
}

function formatExposureTime(val?: string): string {
  const s = cleanStr(val);
  if (!s) return '';
  const stripped = s.replace(/\s*s$/i, '').trim();
  const fracMatch = stripped.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  let num: number;
  if (fracMatch) {
    const numerator = Number(fracMatch[1]);
    const denominator = Number(fracMatch[2]);
    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
      return s;
    }
    if (Math.abs(numerator - 1) < 1e-6 && Math.abs(denominator - Math.round(denominator)) < 1e-6 && denominator >= 2) {
      return `1/${Math.round(denominator)}s`;
    }
    num = numerator / denominator;
  } else {
    num = Number(stripped);
  }
  if (!Number.isFinite(num) || num <= 0) return s;
  if (num < 1) {
    const inv = 1 / num;
    const denom = Math.round(inv);
    if (denom >= 2 && (num < 0.35 || Math.abs(inv - denom) / inv < 0.08)) {
      return `1/${denom}s`;
    }
  }
  return `${formatOneDecimalTrimmed(num)}s`;
}

function formatEv(val?: string): string {
  const s = cleanStr(val);
  if (!s) return '';

  const existingFrac = s.match(/^([+-]?)(\d+\s+)?(\d+\/\d+)\s*(?:ev)?$/i);
  if (existingFrac) {
    const sign = existingFrac[1];
    const whole = existingFrac[2] ? `${existingFrac[2].trim()} ` : '';
    return `${sign}${whole}${existingFrac[3]} ev`;
  }

  const num = Number(s.replace(/\s*ev$/i, '').trim());
  if (!Number.isFinite(num)) return s;

  const abs = Math.abs(num);
  if (abs < 0.05) return '0 ev';

  const sign = num > 0 ? '+' : '-';
  const whole = Math.floor(abs);
  const frac = abs - whole;

  if (frac < 0.05) return `${sign}${whole} ev`;
  if (1 - frac < 0.05) return `${sign}${whole + 1} ev`;

  const wholePrefix = whole > 0 ? `${whole} ` : '';
  if (Math.abs(frac - 1 / 3) <= 0.05) return `${sign}${wholePrefix}1/3 ev`;
  if (Math.abs(frac - 0.5) <= 0.05) return `${sign}${wholePrefix}1/2 ev`;
  if (Math.abs(frac - 2 / 3) <= 0.05) return `${sign}${wholePrefix}2/3 ev`;

  return `${sign}${formatOneDecimalTrimmed(abs)} ev`;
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

  const ev = formatEv(exif.ev);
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
