import { useState } from 'react';
import { Badge } from '@/components/atoms/badge';
import { useCatalogBoardByName } from '@/lib/catalog';
import { cn } from '@/lib/utils';

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2)).toUpperCase();
}

/**
 * A banca's logo filling its tile edge to edge (crops are square), or its initials when there is none.
 * White shows only through transparent parts, since logos are usually made for a light background.
 */
export function BoardLogo({ name, logoUrl, className }: { name: string; logoUrl?: string; className?: string }) {
  // Remember which URL failed, so a new logo gets its own chance to load.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = !!logoUrl && failedUrl !== logoUrl;
  return (
    <span
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md text-[10px] font-semibold',
        showImage ? 'bg-white' : 'bg-muted text-muted-foreground',
        className,
      )}
      title={name}
    >
      {showImage ? (
        <img
          src={logoUrl}
          alt={`Logo ${name}`}
          className="block size-full object-cover"
          onError={() => setFailedUrl(logoUrl ?? null)}
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}

/** A user's exam banca (free text): its name, with the catalog banca's logo when the name matches one. */
export function BoardBadge({ name }: { name: string }) {
  const board = useCatalogBoardByName(name);
  if (!name.trim()) return null;
  return (
    <span className="flex items-center gap-1.5">
      {board?.logo_url && <BoardLogo name={board.name} logoUrl={board.logo_url} className="size-5" />}
      <Badge variant="secondary">{name}</Badge>
    </span>
  );
}
