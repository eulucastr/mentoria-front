import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';

/** Single-input form for quickly adding a named item (topic, discipline). */
export function AddNameForm({
  placeholder,
  onAdd,
}: {
  placeholder: string;
  onAdd: (name: string) => void;
}) {
  const [name, setName] = useState('');

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onAdd(trimmed);
    setName('');
  };

  return (
    <div className="flex items-center gap-2">
      <Input
        value={name}
        placeholder={placeholder}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          // Enter adds without submitting any surrounding form.
          if (e.key === 'Enter') {
            e.preventDefault();
            submit();
          }
        }}
      />
      <Button type="button" size="icon" variant="outline" onClick={submit} title="Adicionar" disabled={!name.trim()}>
        <Plus />
      </Button>
    </div>
  );
}
