import { useState, type KeyboardEvent } from 'react';
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { Checkbox } from '@/components/atoms/checkbox';
import type { Topic } from '@/lib/study-store';
import { cn } from '@/lib/utils';

const screenReaderInstructions = {
  draggable: 'Use as setas para cima e para baixo para mover o tópico, ou arraste com o mouse.',
};

/** A discipline's topics in an exam form: tick to include them, drag the handle or press its arrow keys to reorder. */
export function ExamTopicList({
  topics,
  excluded,
  onToggle,
  onReorder,
}: {
  topics: Topic[];
  excluded: Set<string>;
  onToggle: (topicId: string, included: boolean) => void;
  onReorder: (topicIds: string[]) => void;
}) {
  // No dnd-kit KeyboardSensor: it listens on document, and the Sheet's Base UI popup stops arrow keys from getting there.
  const sensors = useSensors(useSensor(PointerSensor));
  const [moveAnnouncement, setMoveAnnouncement] = useState('');
  const ids = topics.map((topic) => topic.id);
  const nameOf = (id: UniqueIdentifier) => topics.find((topic) => topic.id === id)?.name ?? '';

  const announcements: Announcements = {
    onDragStart: ({ active }) => `${nameOf(active.id)} selecionado.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} sobre a posição ${ids.indexOf(String(over.id)) + 1}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `${nameOf(active.id)} movido para a posição ${ids.indexOf(String(over.id)) + 1}.` : undefined,
    onDragCancel: ({ active }) => `Movimento de ${nameOf(active.id)} cancelado.`,
  };

  const moveBy = (id: string, delta: number) => {
    const from = ids.indexOf(id);
    const to = from + delta;
    if (to < 0 || to >= ids.length) return;
    onReorder(arrayMove(ids, from, to));
    setMoveAnnouncement(`${nameOf(id)} movido para a posição ${to + 1} de ${ids.length}.`);
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onReorder(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };

  return (
    <DndContext
      sensors={sensors}
      modifiers={[restrictToVerticalAxis]}
      accessibility={{ announcements, screenReaderInstructions }}
      onDragEnd={handleDragEnd}
    >
      <p className="sr-only" aria-live="polite">
        {moveAnnouncement}
      </p>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className="flex flex-col gap-1">
          {topics.map((topic) => (
            <ExamTopicRow
              key={topic.id}
              topic={topic}
              included={!excluded.has(topic.id)}
              onToggle={(included) => onToggle(topic.id, included)}
              onMove={(delta) => moveBy(topic.id, delta)}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function ExamTopicRow({
  topic,
  included,
  onToggle,
  onMove,
}: {
  topic: Topic;
  included: boolean;
  onToggle: (included: boolean) => void;
  onMove: (delta: number) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: topic.id,
  });

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const delta = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!delta) return;
    event.preventDefault();
    const handle = event.currentTarget;
    onMove(delta);
    // Moving the row in the DOM can drop focus, and the next press needs it.
    requestAnimationFrame(() => handle.focus());
  };

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('flex items-center gap-1 rounded-md bg-popover', isDragging && 'relative z-10 shadow-md')}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        onKeyDown={handleKeyDown}
        title="Arraste ou use as setas para reordenar"
        aria-label={`Reordenar ${topic.name}`}
        className="shrink-0 cursor-grab touch-none rounded p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing"
      >
        <GripVertical className="size-4" />
      </button>
      <label className={cn('flex min-w-0 flex-1 items-center gap-2 py-0.5', !included && 'text-muted-foreground')}>
        <Checkbox checked={included} onCheckedChange={onToggle} />
        {topic.name}
      </label>
    </li>
  );
}
