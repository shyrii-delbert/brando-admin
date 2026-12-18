import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { deleteAlbum, getAlbums } from '@/api/albums';
import { extractErrorMessage } from '@/api/request';
import type { AlbumRes } from '@/typings/albums';
import { AlbumCard } from '@/components/album-card';
import {
  PhotoLightbox,
  type LightboxPhoto,
} from '@/components/photo-lightbox';
import { BlurFade } from '@/components/magicui/blur-fade';
import { Ripple } from '@/components/magicui/ripple';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const PAGE_SIZE = 12;

export function AlbumsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const appliedQuery = searchParams.get('q') ?? '';
  const appliedStartDate = searchParams.get('start') ?? '';
  const appliedEndDate = searchParams.get('end') ?? '';
  const pageParam = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  const [draftQuery, setDraftQuery] = useState(appliedQuery);
  const [draftStartDate, setDraftStartDate] = useState(appliedStartDate);
  const [draftEndDate, setDraftEndDate] = useState(appliedEndDate);

  const [albums, setAlbums] = useState<AlbumRes[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [previewAlbum, setPreviewAlbum] = useState<AlbumRes | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AlbumRes | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setDraftQuery(appliedQuery);
    setDraftStartDate(appliedStartDate);
    setDraftEndDate(appliedEndDate);
  }, [appliedQuery, appliedStartDate, appliedEndDate]);

  const hasFilters = Boolean(appliedQuery || appliedStartDate || appliedEndDate);
  const hasDraftInput = Boolean(draftQuery || draftStartDate || draftEndDate);

  const updateParams = useCallback(
    (next: { q?: string; start?: string; end?: string; page?: number }) => {
      const params = new URLSearchParams();
      if (next.q?.trim()) params.set('q', next.q.trim());
      if (next.start) params.set('start', next.start);
      if (next.end) params.set('end', next.end);
      if (next.page && next.page > 1) params.set('page', String(next.page));
      setSearchParams(params);
    },
    [setSearchParams]
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const res = await getAlbums({
          query: appliedQuery || undefined,
          start_date: appliedStartDate || undefined,
          end_date: appliedEndDate || undefined,
          page,
          page_size: PAGE_SIZE,
        });
        if (cancelled) return;
        const list = res.albums ?? [];
        const totalCount = res.total ?? 0;

        if (page > 1 && list.length === 0 && totalCount > 0) {
          updateParams({
            q: appliedQuery,
            start: appliedStartDate,
            end: appliedEndDate,
            page: page - 1,
          });
          return;
        }

        setAlbums(list);
        setTotal(totalCount);
      } catch (err) {
        if (cancelled) return;
        setError(extractErrorMessage(err, '加载相簿失败'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [appliedQuery, appliedStartDate, appliedEndDate, page, reloadTick, updateParams]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftStartDate && draftEndDate && draftStartDate > draftEndDate) {
      toast.error('开始日期不能晚于结束日期');
      return;
    }
    updateParams({
      q: draftQuery,
      start: draftStartDate,
      end: draftEndDate,
      page: 1,
    });
  };

  const handleReset = () => {
    setDraftQuery('');
    setDraftStartDate('');
    setDraftEndDate('');
    setSearchParams(new URLSearchParams());
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await deleteAlbum(deleteTarget.id);
      toast.success(`已删除「${deleteTarget.mainArea}」`);
      setDeleteTarget(null);
      setReloadTick((n) => n + 1);
    } catch (err) {
      toast.error(extractErrorMessage(err, '删除相簿失败'));
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const lightboxPhotos = useMemo<LightboxPhoto[]>(() => {
    if (!previewAlbum) return [];
    const useUnified = Boolean(previewAlbum.unifiedCaption);
    return (previewAlbum.photos ?? []).map((p, idx) => ({
      key: p.id || `${p.image.id}-${idx}`,
      title: useUnified ? (previewAlbum.captionTitle ?? '') : p.title,
      description: useUnified
        ? (previewAlbum.captionDescription ?? '')
        : p.description,
      isPost: p.isPost,
      image: p.image,
    }));
  }, [previewAlbum]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <BlurFade duration={0.2}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-baseline gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              相簿
            </h1>
            {!loading && !error && (
              <span className="text-sm text-muted-foreground tabular-nums">
                共 {total} 本
              </span>
            )}
          </div>

          <Button asChild>
            <Link to="/albums/new">
              <Plus className="h-4 w-4" strokeWidth={1.85} />
              新建相簿
            </Link>
          </Button>
        </div>
      </BlurFade>

      {/* Filter bar */}
      <form
        onSubmit={handleFilterSubmit}
        className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-xs lg:flex-row lg:items-center"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.75}
          />
          <Input
            value={draftQuery}
            onChange={(e) => setDraftQuery(e.target.value)}
            placeholder="搜索地点或标题…"
            className="pr-8 pl-9"
          />
          {draftQuery && (
            <button
              type="button"
              onClick={() => setDraftQuery('')}
              aria-label="清空搜索词"
              className="absolute top-1/2 right-2 inline-flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <Input
            type="date"
            aria-label="开始日期"
            value={draftStartDate}
            onChange={(e) => setDraftStartDate(e.target.value)}
            className="w-full tabular-nums sm:w-40"
          />
          <span className="hidden text-xs text-muted-foreground sm:inline">
            至
          </span>
          <Input
            type="date"
            aria-label="结束日期"
            value={draftEndDate}
            onChange={(e) => setDraftEndDate(e.target.value)}
            className="w-full tabular-nums sm:w-40"
          />
        </div>

        <div className="flex items-center gap-2">
          <Button type="submit" variant="secondary" className="flex-1 lg:flex-none">
            查询
          </Button>
          {(hasFilters || hasDraftInput) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="h-9 px-2.5"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
              重置
            </Button>
          )}
        </div>
      </form>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-xl border border-border bg-card"
            >
              <Skeleton className="aspect-[16/10] w-full rounded-none" />
              <div className="space-y-2.5 p-4">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
                <div className="flex items-center justify-between pt-3">
                  <Skeleton className="h-3.5 w-20" />
                  <Skeleton className="h-6 w-14" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card px-6 py-16 text-center">
          <p className="text-sm font-medium text-foreground">{error}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => setReloadTick((n) => n + 1)}
          >
            重新加载
          </Button>
        </div>
      ) : albums.length === 0 ? (
        hasFilters ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card px-6 py-16 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-muted/50 text-muted-foreground">
              <Search className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <h2 className="mt-4 text-base font-semibold text-foreground">
              没有匹配的相簿
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              试试调整关键字或日期范围
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-5"
              onClick={handleReset}
            >
              清空筛选
            </Button>
          </div>
        ) : (
          <div className="relative flex min-h-[320px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <Ripple mainCircleSize={160} numCircles={5} />
            <div className="relative z-10 flex flex-col items-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-background text-foreground shadow-xs">
                <Camera className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <h2 className="mt-4 text-base font-semibold text-foreground">
                还没有相簿
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                创建第一本相簿并上传照片
              </p>
              <Button asChild className="mt-5">
                <Link to="/albums/new">
                  <Plus className="h-4 w-4" strokeWidth={1.85} />
                  新建相簿
                </Link>
              </Button>
            </div>
          </div>
        )
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {albums.map((album, idx) => (
              <BlurFade key={album.id} delay={Math.min(idx * 0.035, 0.18)}>
                <AlbumCard
                  album={album}
                  onPreview={setPreviewAlbum}
                  onRequestDelete={setDeleteTarget}
                />
              </BlurFade>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border/70 pt-4">
              <span className="text-xs text-muted-foreground tabular-nums">
                第 {page} / {totalPages} 页
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() =>
                    updateParams({
                      q: appliedQuery,
                      start: appliedStartDate,
                      end: appliedEndDate,
                      page: page - 1,
                    })
                  }
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
                  上一页
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() =>
                    updateParams({
                      q: appliedQuery,
                      start: appliedStartDate,
                      end: appliedEndDate,
                      page: page + 1,
                    })
                  }
                >
                  下一页
                  <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Quick Lightbox */}
      <PhotoLightbox
        open={Boolean(previewAlbum)}
        onOpenChange={(open) => {
          if (!open) setPreviewAlbum(null);
        }}
        photos={lightboxPhotos}
        albumTitle={
          previewAlbum
            ? `${previewAlbum.mainArea} · ${previewAlbum.subArea}`
            : undefined
        }
      />

      {/* Delete confirmation dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除相簿？</DialogTitle>
            <DialogDescription>
              将永久删除「{deleteTarget?.mainArea} · {deleteTarget?.subArea}」及其中的{' '}
              {deleteTarget?.photos?.length ?? 0} 张照片记录，此操作无法撤销。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              取消
            </Button>
            <Button
              variant="destructive"
              loading={deleting}
              onClick={handleConfirmDelete}
            >
              确认删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
