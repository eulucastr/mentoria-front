import { ToggleGroup, ToggleGroupItem } from '@/components/atoms/toggle-group';
import type { Importance } from '@/types/study-plan';

const LEVELS: Importance[] = [1, 2, 3, 4, 5];
const LABELS: Record<Importance, string> = {
  1: 'Muito baixa',
  2: 'Baixa',
  3: 'Média',
  4: 'Alta',
  5: 'Muito alta',
};

/** Picks a discipline's importance in the plan, from 1 to 5. */
export function ImportancePicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Importance;
  onChange: (value: Importance) => void;
}) {
  return (
    <div className="flex items-center gap-3">
      <ToggleGroup
        multiple={false}
        variant="outline"
        size="sm"
        spacing={1}
        aria-label={`Importância de ${label}`}
        value={[String(value)]}
        onValueChange={(next) => {
          if (next[0]) onChange(Number(next[0]) as Importance);
        }}
      >
        {LEVELS.map((level) => (
          <ToggleGroupItem
            key={level}
            value={String(level)}
            title={LABELS[level]}
            className="w-8 tabular-nums aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            {level}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <span className="hidden w-20 text-xs text-muted-foreground sm:inline">{LABELS[value]}</span>
    </div>
  );
}
