import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { ChevronDown, ChevronRight, KeyRound, Images, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/auth-context';
import { BrandMark } from '@/components/ui/brand-mark';
import { UserAvatar } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AnimatedThemeToggler } from '@/components/magicui/animated-theme-toggler';
import { cn } from '@/lib/utils';

export interface ShellOutletContext {
  setBreadcrumbLabel: (label: string | null) => void;
}

const NAV_ITEMS = [
  { to: '/albums', label: '相簿', icon: Images, match: (p: string) => p.startsWith('/albums') },
  { to: '/open-api', label: 'Open API', icon: KeyRound, match: (p: string) => p.startsWith('/open-api') },
] as const;

export function AppShell() {
  const { user, loading, logout } = useAuth();
  const location = useLocation();
  const [breadcrumbLabel, setBreadcrumbLabel] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setBreadcrumbLabel(null);
    scrollRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

  const isCreate = location.pathname === '/albums/new';
  const isDetail =
    location.pathname.startsWith('/albums/') &&
    location.pathname !== '/albums/new';

  const subCrumb = isCreate
    ? '新建相簿'
    : isDetail
      ? breadcrumbLabel || '编辑相簿'
      : null;

  const displayName = user?.nickname || user?.username || '管理员';

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      toast.error('退出登录失败，请稍后重试');
      setLoggingOut(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-dvh bg-sidebar p-0 lg:p-2">
        <div className="flex min-h-dvh flex-col bg-background lg:min-h-[calc(100dvh-1rem)] lg:rounded-2xl lg:border lg:border-border lg:shadow-xs">
          <header className="flex h-14 items-center justify-between border-b border-border px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <Skeleton className="h-7 w-7 rounded-lg" />
              <Skeleton className="h-4 w-24" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 w-8 rounded-lg" />
              <Skeleton className="h-8 w-24 rounded-full" />
            </div>
          </header>
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <Skeleton className="h-8 w-32" />
                <Skeleton className="h-9 w-24 rounded-lg" />
              </div>
              <Skeleton className="h-12 w-full rounded-xl" />
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }, (_, i) => (
                  <div
                    key={i}
                    className="overflow-hidden rounded-xl border border-border bg-card"
                  >
                    <Skeleton className="aspect-[16/10] w-full rounded-none" />
                    <div className="space-y-2 p-4">
                      <Skeleton className="h-5 w-2/3" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-sidebar lg:h-dvh lg:overflow-hidden lg:p-2">
      <div className="flex min-h-dvh flex-col bg-background lg:h-full lg:min-h-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-border lg:shadow-xs">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6 lg:static lg:bg-background lg:backdrop-blur-none">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Link
              to="/albums"
              className="pressable inline-flex shrink-0 items-center rounded-lg py-1 pr-1 hover:opacity-85"
            >
              <BrandMark size="sm" />
            </Link>

            <span
              aria-hidden="true"
              className="h-4 w-px shrink-0 bg-border"
            />

            <nav aria-label="主导航" className="flex shrink-0 items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active = item.match(location.pathname);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={cn(
                      'pressable relative inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors',
                      active
                        ? 'text-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="top-nav-active"
                        transition={{ type: 'spring', bounce: 0.15, duration: 0.35 }}
                        className="absolute inset-0 rounded-lg bg-secondary"
                      />
                    )}
                    <Icon
                      className="relative z-10 h-3.5 w-3.5 shrink-0"
                      strokeWidth={1.85}
                    />
                    <span className="relative z-10">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {subCrumb && (
              <div className="hidden min-w-0 items-center gap-1.5 text-sm text-muted-foreground md:flex">
                <ChevronRight
                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="truncate font-medium text-foreground">
                  {subCrumb}
                </span>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <AnimatedThemeToggler />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="pressable inline-flex h-8 cursor-pointer items-center gap-2 rounded-full border border-border bg-card pl-1 pr-2.5 text-sm text-foreground hover:bg-secondary"
                >
                  <UserAvatar
                    src={user.faceUrl}
                    name={displayName}
                    size="sm"
                  />
                  <span className="hidden max-w-[120px] truncate text-xs font-medium sm:inline">
                    {displayName}
                  </span>
                  <ChevronDown
                    className="h-3.5 w-3.5 text-muted-foreground"
                    strokeWidth={1.75}
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
                  <span className="text-sm font-medium text-foreground">
                    {displayName}
                  </span>
                  <span className="font-mono text-xs font-normal text-muted-foreground">
                    @{user.username}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  destructive
                  disabled={loggingOut}
                  onSelect={() => {
                    void handleLogout();
                  }}
                >
                  <LogOut strokeWidth={1.75} />
                  {loggingOut ? '退出中…' : '退出登录'}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <div
          ref={scrollRef}
          className="flex flex-1 flex-col lg:overflow-y-auto"
        >
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <Outlet context={{ setBreadcrumbLabel } satisfies ShellOutletContext} />
          </main>

          <footer className="mt-auto border-t border-border/60 px-4 py-4 text-center text-xs text-muted-foreground">
            Brando Admin · 摄影相簿管理
          </footer>
        </div>
      </div>
    </div>
  );
}
