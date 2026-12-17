import { useEffect, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Image as ImageIcon,
  Pause,
  Play,
  Star,
  SunMedium,
  X,
} from 'lucide-react';
import type { ImageExif, ImageModel } from '@/typings/images';
import { formatExifEntries, hasExifData } from '@/utils/exif';
import { matchImageUrl } from '@/utils/image';
import { cn } from '@/lib/utils';

export interface LightboxPhoto {
  key: string;
  title?: string;
  description?: string;
  isPost?: boolean;
  image?: ImageModel;
  previewUrl?: string;
  exif?: ImageExif | null;
}

interface PhotoLightboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  photos: LightboxPhoto[];
  initialIndex?: number;
  albumTitle?: string;
}

function getDisplayUrl(photo: LightboxPhoto, prefer: '480p' | '1080p'): string {
  if (photo.image) {
    return matchImageUrl(photo.image, 'higher', prefer);
  }
  return photo.previewUrl ?? '';
}

export function PhotoLightbox({
  open,
  onOpenChange,
  photos,
  initialIndex = 0,
  albumTitle,
}: PhotoLightboxProps) {
  const [index, setIndex] = useState(initialIndex);
  const [playingLive, setPlayingLive] = useState(false);

  useEffect(() => {
    if (open) {
      setIndex(
        Math.min(Math.max(0, initialIndex), Math.max(0, photos.length - 1))
      );
      setPlayingLive(false);
    }
  }, [open, initialIndex, photos.length]);

  useEffect(() => {
    setPlayingLive(false);
  }, [index]);

  useEffect(() => {
    if (!open || photos.length <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIndex((i) => (i - 1 + photos.length) % photos.length);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIndex((i) => (i + 1) % photos.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, photos.length]);

  const current = photos[index];
  const livePhoto = current?.image?.livePhoto ?? null;
  const hdr = current?.image?.hdr ?? null;
  const exif = current?.exif ?? current?.image?.exif ?? null;
  const exifEntries = formatExifEntries(exif);
  const rawExifAvailable = hasExifData(exif);
  const fullUrl = current ? getDisplayUrl(current, '1080p') : '';

  const goPrev = () => {
    if (photos.length <= 1) return;
    setIndex((i) => (i - 1 + photos.length) % photos.length);
  };

  const goNext = () => {
    if (photos.length <= 1) return;
    setIndex((i) => (i + 1) % photos.length);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-overlay fixed inset-0 z-50 bg-zinc-950/90 backdrop-blur-sm data-[state=closed]:pointer-events-none" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="dialog-content fixed inset-2 z-[51] flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 text-zinc-50 shadow-2xl focus:outline-none sm:inset-4 lg:inset-6"
        >
          <DialogPrimitive.Title className="sr-only">
            {current?.title || albumTitle || '照片预览'}
          </DialogPrimitive.Title>

          {/* Top bar */}
          <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4">
            <div className="flex min-w-0 items-center gap-2.5 text-sm">
              {albumTitle && (
                <span className="truncate font-medium text-zinc-100">
                  {albumTitle}
                </span>
              )}
              <span className="shrink-0 font-mono text-xs text-zinc-400 tabular-nums">
                {photos.length > 0 ? `${index + 1} / ${photos.length}` : '0 / 0'}
              </span>
              {current?.isPost && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-zinc-100">
                  <Star className="h-3 w-3 fill-current" />
                  封面
                </span>
              )}
              {hdr?.format && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-100">
                  <SunMedium className="h-3 w-3" strokeWidth={2} />
                  HDR
                </span>
              )}
              {livePhoto?.videoPath && (
                <button
                  type="button"
                  onClick={() => setPlayingLive((v) => !v)}
                  className={cn(
                    'pressable inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors',
                    playingLive
                      ? 'border-white bg-white text-zinc-950'
                      : 'border-white/20 bg-white/10 text-zinc-100 hover:bg-white/20'
                  )}
                >
                  {playingLive ? (
                    <Pause className="h-3 w-3 fill-current" />
                  ) : (
                    <Play className="h-3 w-3 fill-current" />
                  )}
                  {playingLive ? '停止实况' : '播放实况'}
                </button>
              )}
            </div>

            <DialogPrimitive.Close
              aria-label="关闭预览"
              className="pressable inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-zinc-50"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </DialogPrimitive.Close>
          </div>

          {/* Main stage + EXIF side panel */}
          {current ? (
            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
              {/* Image / Live Video Canvas */}
              <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black/40 p-4 sm:p-6">
                {playingLive && livePhoto?.videoPath ? (
                  <video
                    key={livePhoto.videoPath}
                    src={livePhoto.videoPath}
                    poster={fullUrl || undefined}
                    autoPlay
                    playsInline
                    controls
                    onEnded={() => setPlayingLive(false)}
                    className="max-h-full max-w-full rounded-lg object-contain"
                  />
                ) : fullUrl ? (
                  <img
                    key={current.key}
                    src={fullUrl}
                    alt={current.title || '照片'}
                    className="max-h-full max-w-full rounded-lg object-contain select-none"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-zinc-500">
                    <ImageIcon className="h-10 w-10" strokeWidth={1.5} />
                    <span className="text-xs">暂无图片预览</span>
                  </div>
                )}

                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label="上一张"
                      className="pressable absolute top-1/2 left-3 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-zinc-900/75 text-zinc-100 backdrop-blur-xs hover:bg-zinc-800/90 sm:left-5"
                    >
                      <ChevronLeft className="h-5 w-5" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      aria-label="下一张"
                      className="pressable absolute top-1/2 right-3 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-zinc-900/75 text-zinc-100 backdrop-blur-xs hover:bg-zinc-800/90 sm:right-5"
                    >
                      <ChevronRight className="h-5 w-5" strokeWidth={1.75} />
                    </button>
                  </>
                )}
              </div>

              {/* Info & EXIF Panel */}
              <aside className="flex max-h-[38vh] w-full shrink-0 flex-col overflow-y-auto border-t border-white/10 bg-zinc-950 p-4 sm:p-5 lg:max-h-none lg:w-80 lg:border-t-0 lg:border-l">
                <div className="space-y-1.5">
                  <h3 className="text-base font-semibold tracking-tight text-zinc-50">
                    {current.title?.trim() || '未命名照片'}
                  </h3>
                  {current.description?.trim() && (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap text-zinc-400">
                      {current.description}
                    </p>
                  )}
                </div>

                {(livePhoto?.videoPath || hdr?.format) && (
                  <div className="mt-4 space-y-2">
                    {livePhoto?.videoPath && (
                      <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-zinc-300">
                          <CircleDot className="h-3.5 w-3.5" strokeWidth={2} />
                          实况照片
                        </span>
                        <span className="font-mono text-zinc-400">
                          {livePhoto.mime === 'video/quicktime' ? 'MOV' : 'MP4'}
                        </span>
                      </div>
                    )}
                    {hdr?.format && (
                      <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-zinc-300">
                          <SunMedium className="h-3.5 w-3.5" strokeWidth={2} />
                          HDR
                        </span>
                        <span className="font-mono text-zinc-400 tabular-nums">
                          {hdr.format === 'ultrahdr' ? 'Ultra HDR' : hdr.format}
                          {hdr.headroom && hdr.headroom > 1
                            ? ` · ${hdr.headroom.toFixed(1)}×`
                            : ''}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-5 border-t border-white/10 pt-4">
                  <div className="mb-3 flex items-center gap-1.5 text-xs font-medium tracking-wider text-zinc-400 uppercase">
                    <Camera className="h-3.5 w-3.5" strokeWidth={1.75} />
                    拍摄参数 (EXIF)
                  </div>

                  {exifEntries.length > 0 ? (
                    <dl className="divide-y divide-white/8 text-xs">
                      {exifEntries.map((item) => (
                        <div
                          key={item.label}
                          className="flex items-baseline justify-between gap-3 py-2"
                        >
                          <dt className="shrink-0 text-zinc-400">
                            {item.label}
                          </dt>
                          <dd
                            className={cn(
                              'truncate text-right text-zinc-100',
                              item.mono && 'font-mono tabular-nums'
                            )}
                            title={item.value}
                          >
                            {item.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="text-xs text-zinc-500">无可用 EXIF 信息</p>
                  )}

                  {rawExifAvailable && (
                    <details className="group mt-4 rounded-lg border border-white/10 bg-white/[0.03]">
                      <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-xs text-zinc-400 select-none hover:text-zinc-200">
                        <span>原始 JSON</span>
                        <ChevronDown className="h-3.5 w-3.5 transition-transform duration-150 group-open:rotate-180" />
                      </summary>
                      <pre className="max-h-48 overflow-auto border-t border-white/10 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
                        {JSON.stringify(exif, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              </aside>
            </div>
          ) : null}

          {/* Bottom filmstrip */}
          {photos.length > 1 && (
            <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-t border-white/10 bg-zinc-950/90 px-4 py-2.5">
              {photos.map((photo, idx) => {
                const thumb = getDisplayUrl(photo, '480p');
                const active = idx === index;
                return (
                  <button
                    key={photo.key}
                    type="button"
                    onClick={() => setIndex(idx)}
                    aria-label={`查看第 ${idx + 1} 张照片`}
                    className={cn(
                      'relative h-12 w-16 shrink-0 cursor-pointer overflow-hidden rounded-md border transition-opacity duration-150',
                      active
                        ? 'border-white opacity-100 ring-2 ring-white/30'
                        : 'border-white/10 opacity-50 hover:opacity-85'
                    )}
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={photo.title || ''}
                        loading="lazy"
                        className="sdr-limit h-full w-full object-cover"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-zinc-900">
                        <ImageIcon className="h-4 w-4 text-zinc-600" />
                      </span>
                    )}
                    {photo.image?.livePhoto?.videoPath && (
                      <CircleDot
                        className="absolute right-1 bottom-1 h-3 w-3 text-white drop-shadow"
                        strokeWidth={2.2}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
