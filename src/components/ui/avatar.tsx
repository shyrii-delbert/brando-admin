import { useState } from 'react';
import { cn } from '@/lib/utils';

interface UserAvatarProps {
  src?: string;
  name?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function UserAvatar({
  src,
  name,
  size = 'sm',
  className,
}: UserAvatarProps) {
  const [failed, setFailed] = useState(false);
  const initial = (name?.trim()?.[0] ?? 'U').toUpperCase();
  const sizeClass = size === 'sm' ? 'h-6 w-6 text-xs' : 'h-8 w-8 text-sm';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name ?? 'avatar'}
        onError={() => setFailed(true)}
        className={cn(
          'shrink-0 rounded-full border border-border object-cover',
          sizeClass,
          className
        )}
      />
    );
  }

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-accent font-medium text-accent-foreground select-none',
        sizeClass,
        className
      )}
    >
      {initial}
    </span>
  );
}
