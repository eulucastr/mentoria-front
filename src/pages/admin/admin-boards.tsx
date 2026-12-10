import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Crop, ImageUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/atoms/button';
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { Checkbox } from '@/components/atoms/checkbox';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/atoms/sheet';
import { BoardLogo } from '@/components/molecules/board-logo';
import { ImageCropDialog } from '@/components/molecules/image-crop-dialog';
import {
  deleteCatalogBoard,
  getBoardExams,
  getCatalogBoard,
  LOGO_TYPES,
  logoFileError,
  saveCatalogBoard,
  useCatalog,
} from '@/lib/catalog';
import { sameName } from '@/lib/catalog-import';
import type { CatalogBoard } from '@/types/catalog';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Admin: the catalog's bancas, with logo and exams. */
export function AdminBoardsPage() {
  const { data, status } = useCatalog();
  // null: closed; 'new': creating; a banca: editing it.
  const [editing, setEditing] = useState<CatalogBoard | 'new' | null>(null);
  const withoutBoard = data.exams.filter((e) => !e.board_id).length;

  const remove = (board: CatalogBoard) => {
    const exams = getBoardExams(data, board.id).length;
    const message =
      `Excluir a banca "${board.name}"?` +
      (exams ? ` ${plural(exams, 'concurso fica', 'concursos ficam')} sem banca.` : '');
    if (window.confirm(message)) void deleteCatalogBoard(board.id);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-medium">Bancas</h1>
          <p className="text-sm text-muted-foreground">
            O logo e o nome aparecem para os usuários nos modelos de concurso e nos concursos deles com a mesma banca.
          </p>
        </div>
        <Button onClick={() => setEditing('new')}>
          <Plus /> Nova banca
        </Button>
      </div>

      {status !== 'ready' ? (
        <p className={status === 'error' ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
          {status === 'error' ? 'Não foi possível carregar o catálogo.' : 'Carregando...'}
        </p>
      ) : data.boards.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma banca cadastrada ainda.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.boards.map((board) => {
            const exams = getBoardExams(data, board.id);
            return (
              <Card key={board.id}>
                <CardHeader className="grid-cols-[auto_1fr_auto] items-center gap-x-3">
                  <BoardLogo name={board.name} logoUrl={board.logo_url} className="row-span-2 size-12 text-sm" />
                  <CardTitle>{board.name}</CardTitle>
                  <CardDescription className="col-start-2 line-clamp-2">
                    {exams.length ? exams.map((e) => e.name).join(' · ') : 'Nenhum concurso'}
                  </CardDescription>
                  <CardAction className="row-span-2 flex gap-1">
                    <Button variant="ghost" size="icon-sm" title="Editar" onClick={() => setEditing(board)}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon-sm" title="Excluir" onClick={() => remove(board)}>
                      <Trash2 />
                    </Button>
                  </CardAction>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}
      {status === 'ready' && withoutBoard > 0 && (
        <p className="text-sm text-muted-foreground">
          {plural(withoutBoard, 'concurso está', 'concursos estão')} sem banca.
        </p>
      )}

      <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <SheetContent className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
          {editing !== null && (
            <BoardForm board={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function BoardForm({ board, onDone }: { board?: CatalogBoard; onDone: () => void }) {
  const { data } = useCatalog();
  const fileInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(board?.name ?? '');
  const [examIds, setExamIds] = useState<Set<string>>(
    () => new Set(board ? getBoardExams(data, board.id).map((e) => e.id) : []),
  );
  // undefined: keep; null: remove; a file: replace.
  const [logo, setLogo] = useState<{ file: File | null; preview: string } | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  const trimmed = name.trim();
  const duplicate = data.boards.some((b) => b.id !== board?.id && sameName(b.name, trimmed));
  const shownLogo = logo ? logo.preview : (board?.logo_url ?? '');

  // The picked image before cropping, kept so it can be cropped again.
  const [source, setSource] = useState<{ file: File; name: string; url: string } | null>(null);
  const [cropping, setCropping] = useState(false);

  const pickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    // Only the type here: the size limit applies to what is uploaded, and a crop makes large images small.
    if (!LOGO_TYPES.includes(file.type)) {
      toast.error('Use uma imagem PNG, JPG ou WebP.');
      return;
    }
    if (source) URL.revokeObjectURL(source.url);
    setSource({ file, name: file.name, url: URL.createObjectURL(file) });
    setCropping(true);
  };

  const chooseLogo = (file: File) => {
    if (logo?.preview) URL.revokeObjectURL(logo.preview);
    setLogo({ file, preview: URL.createObjectURL(file) });
    setCropping(false);
  };

  const keepOriginal = () => {
    if (!source) return;
    const error = logoFileError(source.file);
    if (error) {
      toast.error(`${error} Corte a imagem para reduzi-la.`);
      return;
    }
    chooseLogo(source.file);
  };

  const toggle = (id: string, checked: boolean) =>
    setExamIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!trimmed || duplicate) return;
    setSaving(true);
    await saveCatalogBoard(board?.id ?? null, {
      name: trimmed,
      examIds: [...examIds],
      logo: logo === undefined ? undefined : logo.file,
    });
    if (logo?.preview) URL.revokeObjectURL(logo.preview);
    setSaving(false);
    onDone();
  };

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>{board ? 'Editar banca' : 'Nova banca'}</SheetTitle>
        <SheetDescription>Nome, logo e os concursos do catálogo organizados por esta banca.</SheetDescription>
      </SheetHeader>

      <div className="flex flex-col gap-5 px-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="board-name">Nome</Label>
          <Input
            id="board-name"
            required
            autoFocus
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Cebraspe, FGV, FCC"
            aria-invalid={duplicate}
          />
          {duplicate && <span className="text-sm text-destructive">Já existe uma banca com este nome.</span>}
        </div>

        <div className="flex flex-col gap-2">
          <Label>Logo</Label>
          <div className="flex flex-wrap items-center gap-4">
            <BoardLogo name={trimmed || '?'} logoUrl={shownLogo} className="size-16 text-base" />
            <input ref={fileInput} type="file" accept={LOGO_TYPES.join(',')} hidden onChange={pickFile} />
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => fileInput.current?.click()}>
                  <ImageUp /> {shownLogo ? 'Trocar logo' : 'Enviar logo'}
                </Button>
                {source && logo?.file && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => setCropping(true)}>
                    <Crop /> Cortar de novo
                  </Button>
                )}
                {shownLogo && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (logo?.preview) URL.revokeObjectURL(logo.preview);
                      setLogo(board?.logo_url ? { file: null, preview: '' } : undefined);
                    }}
                  >
                    <Trash2 /> Remover
                  </Button>
                )}
              </div>
              <span className="text-xs text-muted-foreground">
                PNG, JPG ou WebP. Você corta em quadrado antes de salvar; fundo branco ou transparente funciona melhor.
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label>Concursos</Label>
          {data.exams.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum concurso no catálogo ainda.</p>
          ) : (
            <div className="flex flex-col gap-2 rounded-lg border p-3">
              {data.exams.map((exam) => {
                const current = getCatalogBoard(data, exam.board_id);
                const elsewhere = current && current.id !== board?.id ? current : null;
                return (
                  <label key={exam.id} className="flex items-center gap-2 text-sm">
                    <Checkbox checked={examIds.has(exam.id)} onCheckedChange={(checked) => toggle(exam.id, checked)} />
                    <span className="font-medium">{exam.name}</span>
                    {elsewhere && (
                      <span className="text-xs text-muted-foreground">
                        {examIds.has(exam.id) ? `sai de ${elsewhere.name}` : `hoje em ${elsewhere.name}`}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          )}
          <span className="text-xs text-muted-foreground">
            Cada concurso tem uma banca: marcar um concurso de outra banca o move para esta.
          </span>
        </div>
      </div>

      <ImageCropDialog
        file={cropping && source ? source : null}
        title="Cortar logo"
        onApply={chooseLogo}
        onUseOriginal={keepOriginal}
        onCancel={() => setCropping(false)}
      />

      <SheetFooter className="mt-auto">
        <Button type="submit" disabled={!trimmed || duplicate || saving}>
          {saving ? 'Salvando…' : board ? 'Salvar' : 'Criar banca'}
        </Button>
      </SheetFooter>
    </form>
  );
}
