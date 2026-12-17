import { cn } from '@/lib/utils';

interface BrandMarkProps {
  showText?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export function BrandMark({
  showText = true,
  size = 'sm',
  className,
}: BrandMarkProps) {
  const boxClass = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const textClass = size === 'sm' ? 'text-sm' : 'text-[15px]';

  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-lg bg-foreground text-background',
          boxClass
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-4 w-4"
          aria-hidden="true"
        >
          <path
            d="M7.5 5.5H6a1.5 1.5 0 0 0-1.5 1.5v1.5M16.5 5.5H18A1.5 1.5 0 0 1 19.5 7v1.5M19.5 15.5V17a1.5 1.5 0 0 1-1.5 1.5h-1.5M7.5 18.5H6A1.5 1.5 0 0 1 4.5 17v-1.5"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.9" />
        </svg>
      </span>
      {showText && (
        <span
          className={cn(
            'font-semibold tracking-[-0.03em] text-foreground',
            textClass
          )}
        >
          Brando
        </span>
      )}
    </span>
  );
}
