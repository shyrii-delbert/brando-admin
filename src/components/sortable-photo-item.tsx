import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CircleDot,
  Expand,
  FileImage,
  GripVertical,
  Loader2,
  RefreshCw,
  Star,
  SunMedium,
  Trash2,
} from 'lucide-react';
import type { ImageModel } from '@/typings/images';
import { Input, Textarea } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface EditorPhoto {
  clientId: string;
  imageId?: string;
  image?: ImageModel;
  file?: File;
  previewUrl: string;
  isBlobUrl: boolean;
  title: string;
  description: string;
  isPost: boolean;
  uploadStatus: 'idle' | 'uploading' | 'done' | 'error';
  uploadProgress: number;
  uploadError?: string;
}

interface SortablePhotoItemProps {
  photo: EditorPhoto;
  index: number;
  total: number;
  titleError?: string;
  hideCaptionInputs?: boolean;
  onUpdate: (
    clientId: string,
    patch: Partial<Pick<EditorPhoto, 'title' | 'description'>>
  ) => void;
  onSetCover: (clientId: string) => void;
  onRemove: (clientId: string) => void;
  onRetryUpload: (clientId: string) => void;
  onMove: (fromIndex: number, toIndex: number) => void;
  onPreview: (index: number) => void;
}

export function SortablePhotoItem({
  photo,
  index,
  total,
  titleError,
  hideCaptionInputs = false,
  onUpdate,
  onSetCover,
  onRemove,
  onRetryUpload,
  onMove,
  onPreview,
}: SortablePhotoItemProps) {
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const isLivePhoto = Boolean(photo.image?.livePhoto?.videoPath);
  const isHDR = Boolean(photo.image?.hdr?.format);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: photo.clientId });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isUploading = photo.uploadStatus === 'uploading';
  const isError = photo.uploadStatus === 'error';

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-photo-id={photo.clientId}
      className={cn(
        'group relative rounded-xl border bg-card transition-[border-color,box-shadow] duration-150',
        isDragging
          ? 'z-30 border-foreground/30 shadow-xl ring-2 ring-ring/15'
          : titleError || isError
            ? 'border-destructive/60 shadow-xs'
            : photo.isPost
              ? 'border-foreground/25 shadow-xs'
              : 'border-border shadow-xs hover:border-foreground/15'
      )}
    >
      <div
        className={cn(
          'flex flex-col gap-3.5 p-3.5 sm:flex-row',
          hideCaptionInputs ? 'sm:items-center' : 'sm:items-start'
        )}
      >
        {/* Left: Drag handle + Thumbnail */}
        <div className="flex shrink-0 items-start gap-2.5">
          <div className="flex flex-col items-center gap-1 pt-0.5">
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label="拖拽排序"
              className="inline-flex h-8 w-6 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground active:cursor-grabbing"
            >
              <GripVertical className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {String(index + 1).padStart(2, '0')}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onPreview(index)}
            className="group/thumb relative h-28 w-36 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-border bg-muted focus-visible:outline-none sm:h-32 sm:w-40"
          >
            {imgFailed ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 px-2 text-center text-muted-foreground">
                <FileImage className="h-5 w-5" strokeWidth={1.6} />
                <span className="max-w-full truncate text-[11px] font-medium">
                  {photo.file?.name || '预览不可用'}
                </span>
                <span className="text-[10px] text-muted-foreground/80">
                  上传后由服务端转码
                </span>
              </div>
            ) : (
              <img
                src={photo.previewUrl}
                alt={photo.title || `照片 ${index + 1}`}
                loading="lazy"
                onError={() => setImgFailed(true)}
                className="sdr-limit h-full w-full object-cover transition-transform duration-200 ease-[var(--ease-out)] [@media(hover:hover)_and_(pointer:fine)]:group-hover/thumb:scale-[1.03]"
              />
            )}

            {/* Hover expand affordance */}
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition-[background-color,opacity] duration-150 group-hover/thumb:bg-black/30 group-hover/thumb:opacity-100">
              <Expand className="h-4 w-4" strokeWidth={2} />
            </span>

            {/* Cover, Live Photo & HDR indicators */}
            <div className="pointer-events-none absolute top-1.5 left-1.5 flex flex-wrap items-center gap-1">
              {photo.isPost && (
                <span className="inline-flex items-center gap-1 rounded-md bg-zinc-950/80 px-1.5 py-0.5 text-[11px] font-medium text-zinc-50 backdrop-blur-xs">
                  <Star className="h-2.5 w-2.5 fill-current" />
                  封面
                </span>
              )}
              {isLivePhoto && (
                <span className="inline-flex items-center gap-1 rounded-md bg-zinc-950/80 px-1.5 py-0.5 text-[11px] font-medium text-zinc-50 backdrop-blur-xs">
                  <CircleDot className="h-2.5 w-2.5" strokeWidth={2} />
                  实况
                </span>
              )}
              {isHDR && (
                <span className="inline-flex items-center gap-1 rounded-md bg-zinc-950/80 px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-50 backdrop-blur-xs">
                  <SunMedium className="h-2.5 w-2.5" strokeWidth={2} />
                  HDR
                </span>
              )}
            </div>

            {/* Upload progress overlay */}
            {isUploading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-zinc-950/65 px-3 text-white backdrop-blur-[1px]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="font-mono text-xs tabular-nums">
                  {photo.uploadProgress}%
                </span>
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/25">
                  <div
                    className="h-full rounded-full bg-white transition-[width] duration-150"
                    style={{ width: `${photo.uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {isError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-destructive/80 px-2 text-center text-white backdrop-blur-[1px]">
                <AlertCircle className="h-4 w-4" />
                <span className="text-[11px] font-medium">上传失败</span>
              </div>
            )}
          </button>
        </div>

        {/* Right: Form inputs + action toolbar */}
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          {!hideCaptionInputs && (
            <>
              <div className="space-y-1">
                <Input
                  value={photo.title}
                  onChange={(e) =>
                    onUpdate(photo.clientId, { title: e.target.value })
                  }
                  error={Boolean(titleError)}
                  placeholder="照片标题（必填）"
                  aria-label={`第 ${index + 1} 张照片标题`}
                />
                {titleError && (
                  <p role="alert" className="text-xs text-destructive">
                    {titleError}
                  </p>
                )}
              </div>

              <Textarea
                value={photo.description}
                onChange={(e) =>
                  onUpdate(photo.clientId, { description: e.target.value })
                }
                placeholder="补充描述、拍摄心情或故事（可选）"
                aria-label={`第 ${index + 1} 张照片描述`}
                className="min-h-[60px]"
              />
            </>
          )}

          {/* Status & Actions row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSetCover(photo.clientId)}
                className={cn(
                  'pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors',
                  photo.isPost
                    ? 'border-foreground/20 bg-foreground text-background'
                    : 'border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground'
                )}
              >
                <Star
                  className={cn('h-3 w-3', photo.isPost && 'fill-current')}
                  strokeWidth={1.75}
                />
                {photo.isPost ? '当前封面' : '设为封面'}
              </button>

              {isUploading && (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  上传中 {photo.uploadProgress}%
                </span>
              )}

              {photo.uploadStatus === 'done' && photo.file && (
                <span className="inline-flex items-center gap-1 text-xs text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  已上传
                </span>
              )}

              {isError && (
                <div className="inline-flex items-center gap-1.5">
                  <span
                    className="max-w-[180px] truncate text-xs text-destructive"
                    title={photo.uploadError}
                  >
                    {photo.uploadError || '上传失败'}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => onRetryUpload(photo.clientId)}
                  >
                    <RefreshCw className="h-3 w-3" strokeWidth={1.75} />
                    重试
                  </Button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => onMove(index, index - 1)}
                    aria-label="上移"
                    className="pressable inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </TooltipTrigger>
                <TooltipContent>上移</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    disabled={index === total - 1}
                    onClick={() => onMove(index, index + 1)}
                    aria-label="下移"
                    className="pressable inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </TooltipTrigger>
                <TooltipContent>下移</TooltipContent>
              </Tooltip>

              {confirmingRemove ? (
                <div className="ml-1 flex items-center gap-1">
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => onRemove(photo.clientId)}
                  >
                    确认移除
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setConfirmingRemove(false)}
                  >
                    取消
                  </Button>
                </div>
              ) : (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => setConfirmingRemove(true)}
                      aria-label="移除照片"
                      className="pressable ml-0.5 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>移除照片</TooltipContent>
                </Tooltip>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
