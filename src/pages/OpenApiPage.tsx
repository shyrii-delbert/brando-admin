import { useCallback, useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  KeyRound,
  Plus,
  ShieldAlert,
  Terminal,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { createApiKey, getApiKeys, revokeApiKey } from '@/api/api-keys';
import { extractErrorMessage } from '@/api/request';
import type { ApiKeyItem, ApiKeyScope } from '@/typings/api-keys';
import { BlurFade } from '@/components/magicui/blur-fade';
import { ShineBorder } from '@/components/magicui/shine-border';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const SCOPE_OPTIONS: ReadonlyArray<{
  id: ApiKeyScope;
  label: string;
  desc: string;
}> = [
  {
    id: 'albums:read',
    label: '读取相簿与照片',
    desc: '列出相簿、查看相簿详情、照片 EXIF 与实况视频信息',
  },
  {
    id: 'albums:write',
    label: '上传照片与管理相簿',
    desc: '上传图片/实况照片、新建相簿、编辑与追加照片（含读取权限）',
  },
  {
    id: 'albums:delete',
    label: '删除相簿',
    desc: '允许通过 Open API 永久删除相簿，建议仅在需要时开启',
  },
];

const EXPIRY_OPTIONS = [
  { label: '永不过期', days: 0 },
  { label: '30 天', days: 30 },
  { label: '90 天', days: 90 },
  { label: '1 年', days: 365 },
] as const;

function formatAbsolute(iso: string): string {
  const d = dayjs(iso);
  return d.isValid() ? d.format('YYYY/MM/DD HH:mm') : iso;
}

function formatRelative(iso: string): string {
  const d = dayjs(iso);
  if (!d.isValid()) return iso;
  const diffMin = Math.floor((Date.now() - d.valueOf()) / 60000);
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin} 分钟前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} 小时前`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} 天前`;
  return d.format('YYYY/MM/DD');
}

export function OpenApiPage() {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<ApiKeyScope[]>([
    'albums:read',
    'albums:write',
  ]);
  const [expiryDays, setExpiryDays] = useState<number>(90);
  const [submitting, setSubmitting] = useState(false);

  const [createdKey, setCreatedKey] = useState<ApiKeyItem | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const apiOrigin = API_END_POINT || window.location.origin;
  const openApiSpecUrl = `${apiOrigin}/api/openapi/v1/openapi.json`;

  const loadKeys = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getApiKeys();
      setKeys(list);
    } catch (err) {
      toast.error(extractErrorMessage(err, '加载 API 密钥失败'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadKeys();
  }, [loadKeys]);

  const toggleScope = (scopeId: ApiKeyScope) => {
    setScopes((prev) =>
      prev.includes(scopeId)
        ? prev.filter((s) => s !== scopeId)
        : [...prev, scopeId]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error('请输入密钥名称');
      return;
    }
    if (scopes.length === 0) {
      toast.error('请至少勾选一项权限');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createApiKey({
        name: trimmed,
        scopes,
        ...(expiryDays > 0 ? { expires_in_days: expiryDays } : {}),
      });
      setCreatedKey(created);
      setKeys((prev) => [{ ...created, secret_key: undefined }, ...prev]);
      setCreateOpen(false);
      setName('');
      setScopes(['albums:read', 'albums:write']);
      setExpiryDays(90);
      toast.success('API 密钥已创建，请立即保存 Secret Key');
    } catch (err) {
      toast.error(extractErrorMessage(err, '创建密钥失败'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (id: string) => {
    setRevokingId(id);
    try {
      await revokeApiKey(id);
      const nowIso = new Date().toISOString();
      setKeys((prev) =>
        prev.map((k) =>
          k.id === id ? { ...k, status: 'revoked', revoked_at: nowIso } : k
        )
      );
      setConfirmId(null);
      toast.success('API 密钥已吊销');
    } catch (err) {
      toast.error(extractErrorMessage(err, '吊销密钥失败'));
    } finally {
      setRevokingId(null);
    }
  };

  const curlExample = createdKey?.secret_key
    ? `curl -u "${createdKey.access_key}:${createdKey.secret_key}" -F "image=@photo.jpg" "${apiOrigin}/api/openapi/v1/images"`
    : '';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <BlurFade duration={0.2}>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Open API
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            生成个人访问密钥，授权脚本或 AI Agent 上传照片与管理相簿
          </p>
        </div>
      </BlurFade>

      <BlurFade yOffset={6} duration={0.2} className="space-y-5">
        {/* Compact OpenAPI endpoint bar */}
        <section className="flex flex-col gap-3 rounded-xl border border-border bg-card px-5 py-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 text-foreground">
              <Terminal className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">OpenAPI 文档</p>
              <code className="block truncate font-mono text-xs text-muted-foreground">
                {openApiSpecUrl}
              </code>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <CopyButton value={openApiSpecUrl} label="复制地址" size="sm" />
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              新建密钥
            </Button>
          </div>
        </section>

        {/* One-time Secret Key reveal banner */}
        <AnimatePresence>
          {createdKey?.secret_key && (
            <motion.section
              initial={{ opacity: 0, y: -6, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="relative overflow-hidden rounded-xl bg-zinc-950 p-5 text-zinc-100 shadow-sm"
            >
              <ShineBorder
                shineColor={['#a1a1aa', '#ffffff', '#71717a']}
                borderWidth={1}
              />
              <div className="relative z-10 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {createdKey.name} 已创建
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        Secret Key 仅此一次完整展示，关闭后无法再次查看。
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setCreatedKey(null)}
                    className="h-7 px-2 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white"
                  >
                    已保存
                  </Button>
                </div>

                <div className="space-y-2.5 rounded-lg border border-zinc-800 bg-zinc-900/80 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="shrink-0 font-mono text-zinc-400">AK</span>
                    <code className="truncate font-mono text-zinc-100">
                      {createdKey.access_key}
                    </code>
                    <CopyButton
                      value={createdKey.access_key}
                      size="icon"
                      className="h-7 w-7 shrink-0 border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-zinc-800 pt-2.5">
                    <span className="shrink-0 font-mono text-zinc-400">SK</span>
                    <code className="truncate font-mono text-amber-300">
                      {createdKey.secret_key}
                    </code>
                    <CopyButton
                      value={createdKey.secret_key}
                      size="icon"
                      className="h-7 w-7 shrink-0 border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-zinc-800 pt-2.5">
                    <span className="shrink-0 font-mono text-zinc-400">curl</span>
                    <code className="truncate font-mono text-zinc-300">
                      {curlExample}
                    </code>
                    <CopyButton
                      value={curlExample}
                      size="icon"
                      className="h-7 w-7 shrink-0 border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
                    />
                  </div>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Existing API Keys list */}
        <section className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              个人访问密钥 (AK / SK)
            </h2>
            {!loading && (
              <span className="text-xs tabular-nums text-muted-foreground">
                有效 {keys.filter((k) => k.status === 'active').length} / 共{' '}
                {keys.length}
              </span>
            )}
          </div>

          {loading ? (
            <div className="divide-y divide-border px-6">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-4 py-4"
                >
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3 w-56" />
                  </div>
                  <Skeleton className="h-8 w-16 rounded-lg" />
                </div>
              ))}
            </div>
          ) : keys.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-muted/50 text-muted-foreground">
                <KeyRound className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <p className="mt-3 text-sm font-medium text-foreground">
                暂无个人 API 密钥
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                创建 AK/SK 后，可让 AI Agent 通过 OpenAPI 自动上传照片与整理相簿。
              </p>
              <Button
                size="sm"
                onClick={() => setCreateOpen(true)}
                className="mt-4"
              >
                <Plus className="h-3.5 w-3.5" />
                创建第一个密钥
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {keys.map((key) => {
                const isActive = key.status === 'active';
                const isConfirming = confirmId === key.id;
                const isRevoking = revokingId === key.id;
                return (
                  <li
                    key={key.id}
                    className={cn(
                      'flex flex-col gap-3 px-6 py-4 transition-colors hover:bg-muted/35 sm:flex-row sm:items-center sm:justify-between',
                      !isActive && 'opacity-65'
                    )}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={cn(
                            'h-1.5 w-1.5 shrink-0 rounded-full',
                            key.status === 'active'
                              ? 'bg-emerald-500'
                              : key.status === 'expired'
                                ? 'bg-amber-500'
                                : 'bg-zinc-400'
                          )}
                        />
                        <p className="truncate text-sm font-medium text-foreground">
                          {key.name}
                        </p>
                        <span className="text-xs text-muted-foreground">
                          {key.status === 'active'
                            ? '生效中'
                            : key.status === 'expired'
                              ? '已过期'
                              : '已吊销'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <code className="rounded border border-border/80 bg-muted/50 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                          {key.access_key}
                        </code>
                        <CopyButton
                          value={key.access_key}
                          size="icon"
                          className="h-5 w-5 border-0 bg-transparent hover:bg-muted"
                        />
                        <span>·</span>
                        <span className="font-mono text-[11px]">
                          {key.scopes.join(', ')}
                        </span>
                      </div>

                      <p className="text-xs tabular-nums text-muted-foreground/80">
                        创建于 {formatAbsolute(key.created_at)}
                        {' · '}
                        {key.last_used_at
                          ? `最近使用 ${formatRelative(key.last_used_at)}`
                          : '尚未使用'}
                        {key.expires_at
                          ? ` · 过期 ${formatAbsolute(key.expires_at)}`
                          : ' · 永不过期'}
                      </p>
                    </div>

                    {isActive && (
                      <div className="flex shrink-0 items-center justify-end gap-2">
                        {isConfirming ? (
                          <>
                            <Button
                              size="sm"
                              variant="destructive"
                              loading={isRevoking}
                              onClick={() => handleRevoke(key.id)}
                            >
                              确认吊销
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={isRevoking}
                              onClick={() => setConfirmId(null)}
                            >
                              取消
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmId(key.id)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>吊销</span>
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </BlurFade>

      {/* Create Key Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>创建个人 API 密钥</DialogTitle>
            <DialogDescription>
              使用 HTTP Basic Auth（AK:SK）或 X-Access-Key / X-Secret-Key 调用 OpenAPI。
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="api-key-name" required>
                名称
              </Label>
              <Input
                id="api-key-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：AI Agent 自动传图"
                maxLength={64}
                autoFocus
                required
              />
            </div>

            <div className="space-y-2">
              <Label>权限范围</Label>
              <div className="space-y-2">
                {SCOPE_OPTIONS.map((opt) => {
                  const checked = scopes.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleScope(opt.id)}
                      className={cn(
                        'flex w-full cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors',
                        checked
                          ? 'border-foreground/40 bg-muted/50'
                          : 'border-border hover:bg-muted/30'
                      )}
                    >
                      <span
                        className={cn(
                          'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                          checked
                            ? 'border-foreground bg-foreground text-background'
                            : 'border-muted-foreground/40'
                        )}
                      >
                        {checked && (
                          <Check className="h-3 w-3" strokeWidth={2.5} />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">
                          {opt.label}{' '}
                          <code className="font-mono text-[11px] font-normal text-muted-foreground">
                            {opt.id}
                          </code>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {opt.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label>有效期</Label>
              <div className="grid grid-cols-4 gap-2">
                {EXPIRY_OPTIONS.map((opt) => (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => setExpiryDays(opt.days)}
                    className={cn(
                      'pressable cursor-pointer rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors',
                      expiryDays === opt.days
                        ? 'border-foreground bg-foreground text-background'
                        : 'border-border bg-card text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                取消
              </Button>
              <Button type="submit" loading={submitting}>
                生成 AK / SK
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
