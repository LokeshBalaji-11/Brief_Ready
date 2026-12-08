import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface SkeletonBlockProps {
  lines?: number;
  showHeader?: boolean;
  className?: string;
}

export function SkeletonBlock({
  lines = 3,
  showHeader = true,
  className,
}: SkeletonBlockProps) {
  return (
    <div
      aria-busy="true"
      className={cn('space-y-3 rounded-lg border border-border bg-surface p-5', className)}
    >
      {showHeader ? (
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      ) : null}
      <div className="space-y-2">
        {Array.from({ length: lines }).map((_, idx) => (
          <Skeleton
            key={idx}
            className={cn('h-4', idx === lines - 1 ? 'w-3/4' : 'w-full')}
          />
        ))}
      </div>
    </div>
  );
}
