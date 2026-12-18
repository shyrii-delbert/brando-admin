import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import dayjs from 'dayjs';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  ArrowLeft,
  ImagePlus,
  Loader2,
  Save,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  createAlbum,
  deleteAlbum,
  getAlbumDetail,
  updateAlbum,
  uploadImage,
} from '@/api/albums';
import { extractErrorMessage } from '@/api/request';
import { matchImageUrl } from '@/utils/image';
import { createConcurrencyQueue } from '@/utils/upload-queue';
import type { ShellOutletContext } from '@/layouts/AppShell';
import {
  SortablePhotoItem,
  type EditorPhoto,
} from '@/components/sortable-photo-item';
import {
  PhotoLightbox,
  type LightboxPhoto,
} from '@/components/photo-lightbox';
import { BlurFade } from '@/components/magicui/blur-fade';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label, Textarea } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const ACCEPTED_TYPES = '.jpg,.jpeg,.png,.webp,.bmp,.gif,.heic,.heif';
const ACCEPTED_EXT_RE = /\.(jpe?g|png|webp|bmp|gif|heic|heif)$/i;

function generateClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `photo-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function isSupportedImageFile(file: File): boolean {
  if (file.type && /^image\/(jpeg|png|webp|bmp|gif|heic|heif)$/i.test(file.type)) {
    return true;
  }
  return ACCEPTED_EXT_RE.test(file.name);
}

interface FieldErrors {
  mainArea?: string;
  subArea?: string;
  date?: string;
  captionTitle?: string;
  photos?: string;
  photoTitles: Record<string, string>;
}

const emptyErrors: FieldErrors = { photoTitles: {} };

export function AlbumEditorPage({ mode }: { mode: 'create' | 'edit' }) {
  const { albumId } = useParams<{ albumId: string }>();
  const navigate = useNavigate();
  const { setBreadcrumbLabel } = useOutletContext<ShellOutletContext>();

  const [loadingDetail, setLoadingDetail] = useState(mode === 'edit');
  const [loadError, setLoadError] = useState<string | null>(null);

  const [mainArea, setMainArea] = useState('');
  const [subArea, setSubArea] = useState('');
  const [date, setDate] = useState(() => dayjs().format('YYYY-MM-DD'));
  const [unifiedCaption, setUnifiedCaption] = useState(false);
  const [captionTitle, setCaptionTitle] = useState('');
  const [captionDescription, setCaptionDescription] = useState('');
  const [photos, setPhotos] = useState<EditorPhoto[]>([]);
  const [isDirty, setIsDirty] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>(emptyErrors);
  const [saving, setSaving] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadQueueRef = useRef(createConcurrencyQueue(3));
  const abortMapRef = useRef<Map<string, AbortController>>(new Map());
  const blobUrlsRef = useRef<Set<string>>(new Set());

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Cleanup all abort controllers & blob URLs on unmount
  useEffect(() => {
    const abortMap = abortMapRef.current;
    const blobUrls = blobUrlsRef.current;
    return () => {
      abortMap.forEach((ctrl) => ctrl.abort());
      abortMap.clear();
      blobUrls.forEach((url) => URL.revokeObjectURL(url));
      blobUrls.clear();
    };
  }, []);

  // Load album detail when editing
  useEffect(() => {
    if (mode !== 'edit' || !albumId) {
      setLoadingDetail(false);
      return;
    }

    let cancelled = false;
    setLoadingDetail(true);
    setLoadError(null);

    (async () => {
      try {
        const album = await getAlbumDetail(albumId);
        if (cancelled) return;
        setMainArea(album.mainArea ?? '');
        setSubArea(album.subArea ?? '');
        setUnifiedCaption(Boolean(album.unifiedCaption));
        setCaptionTitle(album.captionTitle ?? '');
        setCaptionDescription(album.captionDescription ?? '');
        setDate(
          dayjs(album.date).isValid()
            ? dayjs(album.date).format('YYYY-MM-DD')
            : dayjs().format('YYYY-MM-DD')
        );
        setBreadcrumbLabel(album.mainArea || '编辑相簿');

        const mapped: EditorPhoto[] = (album.photos ?? []).map((p) => ({
          clientId: p.id || generateClientId(),
          imageId: p.image.id,
          image: p.image,
          previewUrl: matchImageUrl(p.image, 'higher', '480p'),
          isBlobUrl: false,
          title: p.title ?? '',
          description: p.description ?? '',
          isPost: Boolean(p.isPost),
          uploadStatus: 'done',
          uploadProgress: 100,
        }));

        // Ensure at least one cover if backend had none
        if (mapped.length > 0 && !mapped.some((p) => p.isPost)) {
          mapped[0].isPost = true;
        }

        setPhotos(mapped);
        setIsDirty(false);
      } catch (err) {
        if (cancelled) return;
        setLoadError(extractErrorMessage(err, '加载相簿详情失败'));
      } finally {
        if (!cancelled) setLoadingDetail(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mode, albumId, setBreadcrumbLabel]);

  const uploadingCount = useMemo(
    () => photos.filter((p) => p.uploadStatus === 'uploading').length,
    [photos]
  );
  const failedCount = useMemo(
    () => photos.filter((p) => p.uploadStatus === 'error').length,
    [photos]
  );

  // Browser refresh / tab close guard
  useEffect(() => {
    if (!isDirty && uploadingCount === 0) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty, uploadingCount]);

  const startUploadForPhoto = useCallback((clientId: string, file: File) => {
    const prevCtrl = abortMapRef.current.get(clientId);
    if (prevCtrl) prevCtrl.abort();

    const controller = new AbortController();
    abortMapRef.current.set(clientId, controller);

    setPhotos((prev) =>
      prev.map((p) =>
        p.clientId === clientId
          ? {
              ...p,
              uploadStatus: 'uploading',
              uploadProgress: 0,
              uploadError: undefined,
            }
          : p
      )
    );

    void uploadQueueRef.current(async () => {
      if (controller.signal.aborted) return;
      try {
        const { imageId, image } = await uploadImage(
          file,
          (percent) => {
            setPhotos((prev) =>
              prev.map((p) =>
                p.clientId === clientId ? { ...p, uploadProgress: percent } : p
              )
            );
          },
          controller.signal
        );
        if (controller.signal.aborted) return;
        setPhotos((prev) =>
          prev.map((p) =>
            p.clientId === clientId
              ? {
                  ...p,
                  imageId,
                  image: image ?? p.image,
                  uploadStatus: 'done',
                  uploadProgress: 100,
                  uploadError: undefined,
                }
              : p
          )
        );
      } catch (err) {
        if (controller.signal.aborted) return;
        const msg = extractErrorMessage(err, '上传失败');
        setPhotos((prev) =>
          prev.map((p) =>
            p.clientId === clientId
              ? {
                  ...p,
                  uploadStatus: 'error',
                  uploadError: msg,
                }
              : p
          )
        );
      } finally {
        if (abortMapRef.current.get(clientId) === controller) {
          abortMapRef.current.delete(clientId);
        }
      }
    });
  }, []);

  const handleFilesAdded = useCallback(
    (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const unsupported: string[] = [];
      const validFiles: File[] = [];
      for (const file of files) {
        if (isSupportedImageFile(file)) {
          validFiles.push(file);
        } else {
          unsupported.push(file.name);
        }
      }

      if (unsupported.length > 0) {
        toast.warning(`已跳过不支持的文件格式：${unsupported.slice(0, 3).join('、')}`);
      }
      if (validFiles.length === 0) return;

      const toUpload: Array<{ clientId: string; file: File }> = [];

      setPhotos((prev) => {
        const existingFingerprints = new Set(
          prev
            .filter((p) => p.file)
            .map((p) => `${p.file!.name}:${p.file!.size}:${p.file!.lastModified}`)
        );
        const hasCover = prev.some((p) => p.isPost);
        const created: EditorPhoto[] = [];

        for (const file of validFiles) {
          const fp = `${file.name}:${file.size}:${file.lastModified}`;
          if (existingFingerprints.has(fp)) continue;
          existingFingerprints.add(fp);

          const clientId = generateClientId();
          const previewUrl = URL.createObjectURL(file);
          blobUrlsRef.current.add(previewUrl);

          const item: EditorPhoto = {
            clientId,
            file,
            previewUrl,
            isBlobUrl: true,
            title: '',
            description: '',
            isPost: !hasCover && created.length === 0,
            uploadStatus: 'uploading',
            uploadProgress: 0,
          };
          created.push(item);
          toUpload.push({ clientId, file });
        }

        if (created.length === 0) return prev;
        return [...prev, ...created];
      });

      if (toUpload.length > 0) {
        setIsDirty(true);
        setErrors((prev) => ({ ...prev, photos: undefined }));
        for (const item of toUpload) {
          startUploadForPhoto(item.clientId, item.file);
        }
      }
    },
    [startUploadForPhoto]
  );

  const handleUpdatePhoto = useCallback(
    (
      clientId: string,
      patch: Partial<Pick<EditorPhoto, 'title' | 'description'>>
    ) => {
      setIsDirty(true);
      setPhotos((prev) =>
        prev.map((p) => (p.clientId === clientId ? { ...p, ...patch } : p))
      );
      if (patch.title !== undefined && patch.title.trim()) {
        setErrors((prev) => {
          if (!prev.photoTitles[clientId]) return prev;
          const nextTitles = { ...prev.photoTitles };
          delete nextTitles[clientId];
          return { ...prev, photoTitles: nextTitles };
        });
      }
    },
    []
  );

  const handleSetCover = useCallback((clientId: string) => {
    setIsDirty(true);
    setPhotos((prev) =>
      prev.map((p) => ({ ...p, isPost: p.clientId === clientId }))
    );
  }, []);

  const handleRemovePhoto = useCallback((clientId: string) => {
    const ctrl = abortMapRef.current.get(clientId);
    if (ctrl) {
      ctrl.abort();
      abortMapRef.current.delete(clientId);
    }

    setIsDirty(true);
    setPhotos((prev) => {
      const target = prev.find((p) => p.clientId === clientId);
      if (target?.isBlobUrl) {
        URL.revokeObjectURL(target.previewUrl);
        blobUrlsRef.current.delete(target.previewUrl);
      }
      const next = prev.filter((p) => p.clientId !== clientId);
      if (next.length > 0 && !next.some((p) => p.isPost)) {
        next[0] = { ...next[0], isPost: true };
      }
      return next;
    });
  }, []);

  const handleRetryUpload = useCallback(
    (clientId: string) => {
      const target = photos.find((p) => p.clientId === clientId);
      if (!target?.file) return;
      startUploadForPhoto(clientId, target.file);
    },
    [photos, startUploadForPhoto]
  );

  const handleMovePhoto = useCallback((fromIndex: number, toIndex: number) => {
    setIsDirty(true);
    setPhotos((prev) => {
      if (toIndex < 0 || toIndex >= prev.length) return prev;
      return arrayMove(prev, fromIndex, toIndex);
    });
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setIsDirty(true);
    setPhotos((prev) => {
      const oldIndex = prev.findIndex((p) => p.clientId === active.id);
      const newIndex = prev.findIndex((p) => p.clientId === over.id);
      if (oldIndex < 0 || newIndex < 0) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  }, []);

  const handleCaptionModeChange = useCallback(
    (nextUnified: boolean) => {
      if (nextUnified === unifiedCaption) return;
      setUnifiedCaption(nextUnified);
      setIsDirty(true);

      if (nextUnified && !captionTitle.trim() && !captionDescription.trim()) {
        const source = photos.find((p) => p.isPost) ?? photos[0];
        if (source) {
          if (source.title) setCaptionTitle(source.title);
          if (source.description) setCaptionDescription(source.description);
        }
      }

      setErrors((prev) =>
        nextUnified
          ? { ...prev, photoTitles: {} }
          : { ...prev, captionTitle: undefined }
      );
    },
    [unifiedCaption, captionTitle, captionDescription, photos]
  );

  const handleBack = () => {
    if (isDirty || uploadingCount > 0) {
      setLeaveDialogOpen(true);
    } else {
      navigate('/albums');
    }
  };

  const handleSave = async () => {
    if (saving) return;

    const nextErrors: FieldErrors = { photoTitles: {} };
    if (!mainArea.trim()) nextErrors.mainArea = '请输入主标题';
    if (!subArea.trim()) nextErrors.subArea = '请输入副标题';
    if (!date || !dayjs(date).isValid()) nextErrors.date = '请选择有效日期';
    if (photos.length === 0) nextErrors.photos = '请至少上传一张照片';

    if (unifiedCaption) {
      if (!captionTitle.trim()) {
        nextErrors.captionTitle = '请填写统一主文案';
      }
    } else {
      for (const photo of photos) {
        if (!photo.title.trim()) {
          nextErrors.photoTitles[photo.clientId] = '请填写照片标题';
        }
      }
    }

    const hasFieldErrors =
      Boolean(
        nextErrors.mainArea ||
          nextErrors.subArea ||
          nextErrors.date ||
          nextErrors.captionTitle ||
          nextErrors.photos
      ) || Object.keys(nextErrors.photoTitles).length > 0;

    setErrors(nextErrors);

    if (hasFieldErrors) {
      const firstBadPhotoId = Object.keys(nextErrors.photoTitles)[0];
      if (firstBadPhotoId) {
        document
          .querySelector(`[data-photo-id="${firstBadPhotoId}"]`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      toast.error('请先补全标红的必填项');
      return;
    }

    if (uploadingCount > 0) {
      toast.info(`还有 ${uploadingCount} 张照片正在上传，请稍候`);
      return;
    }

    if (failedCount > 0) {
      toast.error(`有 ${failedCount} 张照片上传失败，请重试或移除后再保存`);
      return;
    }

    if (photos.some((p) => !p.imageId)) {
      toast.error('部分照片尚未获取到图片 ID，请重新上传');
      return;
    }

    const coverCount = photos.filter((p) => p.isPost).length;
    if (coverCount !== 1) {
      toast.error('请为相簿指定一张封面照片');
      return;
    }

    const payload = {
      mainArea: mainArea.trim(),
      subArea: subArea.trim(),
      date: dayjs(date).toISOString(),
      unifiedCaption,
      captionTitle: captionTitle.trim(),
      captionDescription: captionDescription.trim(),
      photos: photos.map((p) => ({
        imageId: p.imageId!,
        title: p.title.trim(),
        description: p.description.trim(),
        isPost: p.isPost,
      })),
    };

    setSaving(true);
    try {
      if (mode === 'create') {
        await createAlbum(payload);
        toast.success('相簿已创建');
      } else if (albumId) {
        await updateAlbum(albumId, payload);
        toast.success('修改已保存');
      }
      setIsDirty(false);
      navigate('/albums');
    } catch (err) {
      toast.error(
        extractErrorMessage(err, mode === 'create' ? '创建相簿失败' : '保存失败')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!albumId || deleting) return;
    setDeleting(true);
    try {
      await deleteAlbum(albumId);
      toast.success('相簿已删除');
      setDeleteDialogOpen(false);
      setIsDirty(false);
      navigate('/albums');
    } catch (err) {
      toast.error(extractErrorMessage(err, '删除相簿失败'));
    } finally {
      setDeleting(false);
    }
  };

  const lightboxPhotos = useMemo<LightboxPhoto[]>(
    () =>
      photos.map((p) => ({
        key: p.clientId,
        title: unifiedCaption ? captionTitle : p.title,
        description: unifiedCaption ? captionDescription : p.description,
        isPost: p.isPost,
        image: p.image,
        previewUrl: p.previewUrl,
      })),
    [photos, unifiedCaption, captionTitle, captionDescription]
  );

  if (loadingDetail) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-9 w-28" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <Skeleton className="h-72 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
          <div className="space-y-3 lg:col-span-8">
            <Skeleton className="h-40 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card px-6 py-16 text-center">
        <p className="text-sm font-medium text-foreground">{loadError}</p>
        <div className="mt-4 flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate('/albums')}>
            返回相簿列表
          </Button>
          <Button size="sm" onClick={() => window.location.reload()}>
            重试
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top sticky action bar */}
      <BlurFade duration={0.2}>
        <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={handleBack}
              aria-label="返回相簿列表"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            </Button>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {mode === 'create'
                  ? '新建相簿'
                  : mainArea.trim() || '编辑相簿'}
              </h1>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                <span>{photos.length} 张照片</span>
                {uploadingCount > 0 && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      {uploadingCount} 张上传中
                    </span>
                  </>
                )}
                {failedCount > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-destructive">
                      {failedCount} 张上传失败
                    </span>
                  </>
                )}
                {isDirty && uploadingCount === 0 && failedCount === 0 && (
                  <>
                    <span>·</span>
                    <span>未保存</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={handleBack}>
              取消
            </Button>
            <Button
              type="button"
              loading={saving}
              disabled={uploadingCount > 0}
              onClick={handleSave}
            >
              <Save className="h-4 w-4" strokeWidth={1.75} />
              {mode === 'create' ? '创建相簿' : '保存修改'}
            </Button>
          </div>
        </div>
      </BlurFade>

      {/* Main two-column workspace */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Metadata & Dropzone */}
        <aside className="space-y-4 lg:sticky lg:top-6 lg:col-span-4">
          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              基本信息
            </h2>

            <div className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="album-main-area" required>
                  标题
                </Label>
                <Input
                  id="album-main-area"
                  value={mainArea}
                  onChange={(e) => {
                    setMainArea(e.target.value);
                    setIsDirty(true);
                    if (errors.mainArea) {
                      setErrors((prev) => ({ ...prev, mainArea: undefined }));
                    }
                  }}
                  error={Boolean(errors.mainArea)}
                  placeholder="如：深圳"
                />
                <FieldError message={errors.mainArea} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="album-sub-area" required>
                  副标题
                </Label>
                <Input
                  id="album-sub-area"
                  value={subArea}
                  onChange={(e) => {
                    setSubArea(e.target.value);
                    setIsDirty(true);
                    if (errors.subArea) {
                      setErrors((prev) => ({ ...prev, subArea: undefined }));
                    }
                  }}
                  error={Boolean(errors.subArea)}
                  placeholder="如：深圳湾公园"
                />
                <FieldError message={errors.subArea} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="album-date" required>
                  拍摄日期
                </Label>
                <Input
                  id="album-date"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setIsDirty(true);
                    if (errors.date) {
                      setErrors((prev) => ({ ...prev, date: undefined }));
                    }
                  }}
                  error={Boolean(errors.date)}
                  className="tabular-nums"
                />
                <FieldError message={errors.date} />
              </div>

              <div className="space-y-1.5 border-t border-border/70 pt-4">
                <Label>文案模式</Label>
                <div
                  role="radiogroup"
                  aria-label="文案模式"
                  className="grid grid-cols-2 rounded-lg bg-muted p-1"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!unifiedCaption}
                    onClick={() => handleCaptionModeChange(false)}
                    className={cn(
                      'cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium transition-[background-color,color,box-shadow] duration-150',
                      !unifiedCaption
                        ? 'bg-background text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    单图文案
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={unifiedCaption}
                    onClick={() => handleCaptionModeChange(true)}
                    className={cn(
                      'cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium transition-[background-color,color,box-shadow] duration-150',
                      unifiedCaption
                        ? 'bg-background text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    统一文案
                  </button>
                </div>
              </div>

              {unifiedCaption && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="album-caption-title" required>
                      主文案
                    </Label>
                    <Input
                      id="album-caption-title"
                      value={captionTitle}
                      onChange={(e) => {
                        setCaptionTitle(e.target.value);
                        setIsDirty(true);
                        if (errors.captionTitle) {
                          setErrors((prev) => ({
                            ...prev,
                            captionTitle: undefined,
                          }));
                        }
                      }}
                      error={Boolean(errors.captionTitle)}
                      placeholder="整本相簿共用的主文案"
                    />
                    <FieldError message={errors.captionTitle} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="album-caption-description">副文案</Label>
                    <Textarea
                      id="album-caption-description"
                      value={captionDescription}
                      onChange={(e) => {
                        setCaptionDescription(e.target.value);
                        setIsDirty(true);
                      }}
                      placeholder="整本相簿共用的补充描述（可选）"
                      className="min-h-[88px]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Upload Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragOver(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              if (e.dataTransfer.files?.length) {
                handleFilesAdded(e.dataTransfer.files);
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={cn(
              'pressable flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-7 text-center transition-colors',
              isDragOver
                ? 'border-foreground bg-secondary/80'
                : errors.photos
                  ? 'border-destructive bg-destructive/5'
                  : 'border-border bg-card hover:border-foreground/30 hover:bg-muted/40'
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPTED_TYPES}
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  handleFilesAdded(e.target.files);
                }
                e.target.value = '';
              }}
            />
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-foreground shadow-xs">
              <UploadCloud className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <p className="mt-3 text-sm font-medium text-foreground">
              点击或拖入照片上传
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              支持 JPG、PNG、WebP、HEIC、GIF 及实况照片，选后自动并发上传
            </p>
            <FieldError message={errors.photos} className="mt-2" />
          </div>

          {/* Delete album action in edit mode */}
          {mode === 'edit' && albumId && (
            <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    删除相簿
                  </p>
                  <p className="text-xs text-muted-foreground">
                    移除此相簿及其照片关联
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setDeleteDialogOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  删除
                </Button>
              </div>
            </div>
          )}
        </aside>

        {/* Right: Photo list */}
        <section className="space-y-3 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              照片编排
              <span className="ml-2 font-normal text-muted-foreground tabular-nums">
                ({photos.length})
              </span>
            </h2>

            {photos.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" strokeWidth={1.75} />
                添加照片
              </Button>
            )}
          </div>

          {photos.length === 0 ? (
            <div className="flex min-h-[280px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-muted/50 text-muted-foreground">
                <ImagePlus className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <p className="mt-4 text-sm font-medium text-foreground">
                暂无照片
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                从左侧上传区域选择或拖入图片，拖动左侧手柄可自由排序
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-4"
                onClick={() => fileInputRef.current?.click()}
              >
                选择照片
              </Button>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={photos.map((p) => p.clientId)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-3">
                  {photos.map((photo, index) => (
                    <SortablePhotoItem
                      key={photo.clientId}
                      photo={photo}
                      index={index}
                      total={photos.length}
                      titleError={
                        unifiedCaption ? undefined : errors.photoTitles[photo.clientId]
                      }
                      hideCaptionInputs={unifiedCaption}
                      onUpdate={handleUpdatePhoto}
                      onSetCover={handleSetCover}
                      onRemove={handleRemovePhoto}
                      onRetryUpload={handleRetryUpload}
                      onMove={handleMovePhoto}
                      onPreview={setLightboxIndex}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </section>
      </div>

      {/* Lightbox */}
      <PhotoLightbox
        open={lightboxIndex !== null}
        onOpenChange={(open) => {
          if (!open) setLightboxIndex(null);
        }}
        photos={lightboxPhotos}
        initialIndex={lightboxIndex ?? 0}
        albumTitle={
          mainArea.trim()
            ? `${mainArea.trim()}${subArea.trim() ? ` · ${subArea.trim()}` : ''}`
            : undefined
        }
      />

      {/* Unsaved leave confirm dialog */}
      <Dialog open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>放弃未保存的更改？</DialogTitle>
            <DialogDescription>
              {uploadingCount > 0
                ? `还有 ${uploadingCount} 张照片正在上传，离开将中止上传并丢弃未保存的编辑。`
                : '离开此页面将丢弃尚未保存的修改。'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setLeaveDialogOpen(false)}
            >
              继续编辑
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setLeaveDialogOpen(false);
                navigate('/albums');
              }}
            >
              确认离开
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete album dialog */}
      <Dialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteDialogOpen(false);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除这个相簿？</DialogTitle>
            <DialogDescription>
              删除「{mainArea || '未命名相簿'}」后无法恢复。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteDialogOpen(false)}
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
