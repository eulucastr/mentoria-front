import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { cn } from '@/lib/utils';

/** Text that turns into an input when the pencil is clicked. Enter or blur saves, Esc cancels. */
export function EditableName({
  value,
  onSave,
  className,
}: {
  value: string;
  onSave: (name: string) => void;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const save = () => {
    const name = draft.trim();
    if (name && name !== value) onSave(name);
    setEditing(false);
  };

  if (editing) {
    return (
      <Input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save();
          if (e.key === 'Escape') setEditing(false);
        }}
        className="h-7"
      />
    );
  }

  return (
    <div className="group/name flex min-w-0 items-center gap-1">
      <span className={cn('truncate', className)}>{value}</span>
      <Button
        size="icon-xs"
        variant="ghost"
        className="opacity-0 group-hover/name:opacity-100 focus-visible:opacity-100"
        title="Renomear"
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
      >
        <Pencil />
      </Button>
    </div>
  );
}
