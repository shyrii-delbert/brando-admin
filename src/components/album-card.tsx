import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import {
  Calendar,
  CircleDot,
  Eye,
  Image as ImageIcon,
  Pencil,
  SunMedium,
  Trash2,
} from 'lucide-react';
import type { AlbumRes } from '@/typings/albums';
import { getAlbumCoverPhoto, matchImageUrl } from '@/utils/image';
import { MagicCard } from '@/components/magicui/magic-card';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface AlbumCardProps {
  album: AlbumRes;
  onPreview: (album: AlbumRes) => void;
  onRequestDelete: (album: AlbumRes) => void;
}

export function AlbumCard({
  album,
  onPreview,
  onRequestDelete,
}: AlbumCardProps) {
  const cover = getAlbumCoverPhoto(album);
  const coverUrl = cover
    ? matchImageUrl(cover.image, 'higher', '720p')
    : undefined;
  const photoCount = album.photos?.length ?? 0;
  const liveCount = (album.photos ?? []).filter((p) =>
    Boolean(p.image?.livePhoto?.videoPath)
  ).length;
  const hdrCount = (album.photos ?? []).filter((p) =>
    Boolean(p.image?.hdr?.format)
  ).length;
  const dateLabel = dayjs(album.date).isValid()
    ? dayjs(album.date).format('YYYY/MM/DD')
    : album.date;

  return (
    <MagicCard className="transition-[transform,border-color,box-shadow] duration-200 ease-[var(--ease-out)] [@media(hover:hover)_and_(pointer:fine)]:hover:-translate-y-0.5">
      <article className="flex h-full flex-col">
        {/* Cover */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-muted">
          <Link
            to={`/albums/${album.id}`}
            className="block h-full w-full focus-visible:outline-none"
          >
            {coverUrl ? (
              <img
                src={coverUrl}
                alt={`${album.mainArea} ${album.subArea}`}
                loading="lazy"
                className="sdr-limit h-full w-full object-cover transition-transform duration-300 ease-[var(--ease-out)] [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[1.03]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted-foreground/50">
                <ImageIcon className="h-8 w-8" strokeWidth={1.5} />
              </div>
            )}
          </Link>

          {/* Subtle photo count chip */}
          <span className="pointer-events-none absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-md bg-zinc-950/65 px-2 py-0.5 text-[11px] font-medium text-zinc-100 backdrop-blur-xs tabular-nums">
            {liveCount > 0 && (
              <CircleDot
                className="h-3 w-3 text-zinc-100"
                strokeWidth={2}
                aria-label={`含 ${liveCount} 张实况照片`}
              />
            )}
            {hdrCount > 0 && (
              <SunMedium
                className="h-3 w-3 text-zinc-100"
                strokeWidth={2}
                aria-label={`含 ${hdrCount} 张 HDR 照片`}
              />
            )}
            {photoCount} 张
          </span>

          {/* Quick Lightbox Preview trigger */}
          {photoCount > 0 && (
            <button
              type="button"
              onClick={() => onPreview(album)}
              aria-label={`预览 ${album.mainArea} 照片`}
              className="pressable absolute right-2.5 bottom-2.5 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-950/70 px-2.5 text-xs font-medium text-zinc-100 opacity-100 backdrop-blur-xs transition-opacity duration-150 hover:bg-zinc-950/90 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
              看图
            </button>
          )}
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col p-4">
          <Link to={`/albums/${album.id}`} className="group/title block min-w-0">
            <h2 className="truncate text-base font-semibold tracking-tight text-foreground transition-colors group-hover/title:text-foreground/80">
              {album.mainArea}
            </h2>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">
              {album.subArea}
            </p>
          </Link>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-3">
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
              <Calendar className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              {dateLabel}
            </span>

            <div className="flex items-center gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    to={`/albums/${album.id}`}
                    aria-label={`编辑 ${album.mainArea}`}
                    className="pressable inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </Link>
                </TooltipTrigger>
                <TooltipContent>编辑相簿</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => onRequestDelete(album)}
                    aria-label={`删除 ${album.mainArea}`}
                    className="pressable inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </TooltipTrigger>
                <TooltipContent>删除相簿</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </div>
      </article>
    </MagicCard>
  );
}
