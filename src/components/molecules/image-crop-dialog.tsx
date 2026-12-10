import { useState } from 'react';
import Cropper, { type Area } from 'react-easy-crop';
import { Dialog } from '@base-ui/react/dialog';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '@/components/atoms/button';

/** Side of the square image the crop produces, in pixels. */
const OUTPUT_SIZE = 512;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;

/** Draws the chosen square of the image onto a canvas as a PNG; areas outside the image stay transparent. */
async function cropToPng(src: string, area: Area, fileName: string): Promise<File> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = OUTPUT_SIZE;
  canvas.height = OUTPUT_SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  const scale = OUTPUT_SIZE / area.width;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, -area.x * scale, -area.y * scale, image.naturalWidth * scale, image.naturalHeight * scale);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Cropping the image failed');
  return new File([blob], `${fileName.replace(/\.[^.]+$/, '') || 'imagem'}.png`, { type: 'image/png' });
}

/**
 * Square crop of an image: drag to place it, zoom with the slider or the mouse wheel. Zooming out below 1
 * fits a wide logo inside the square with transparent space around it.
 */
export function ImageCropDialog({
  file,
  title = 'Cortar imagem',
  onApply,
  onUseOriginal,
  onCancel,
}: {
  /** The image to crop; the dialog is open while it is set. */
  file: { name: string; url: string } | null;
  title?: string;
  onApply: (cropped: File) => void;
  /** Keeps the image as it is. */
  onUseOriginal: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog.Root open={file !== null} onOpenChange={(open) => !open && onCancel()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/60 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 flex w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-xl bg-popover p-4 text-sm text-popover-foreground shadow-lg ring-1 ring-foreground/10 transition duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0">
          {/* Remount for every image, so position and zoom start fresh. */}
          {file && (
            <CropBody
              key={file.url}
              file={file}
              title={title}
              onApply={onApply}
              onUseOriginal={onUseOriginal}
              onCancel={onCancel}
            />
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CropBody({
  file,
  title,
  onApply,
  onUseOriginal,
  onCancel,
}: {
  file: { name: string; url: string };
  title: string;
  onApply: (cropped: File) => void;
  onUseOriginal: () => void;
  onCancel: () => void;
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');

  const apply = async () => {
    if (!area) return;
    setWorking(true);
    setError('');
    try {
      onApply(await cropToPng(file.url, area, file.name));
    } catch (e) {
      console.error(e);
      setError('Não foi possível cortar a imagem. Tente outra imagem ou use sem cortar.');
    } finally {
      setWorking(false);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-1">
        <Dialog.Title className="text-base font-medium">{title}</Dialog.Title>
        <Dialog.Description className="text-muted-foreground">
          Arraste para posicionar e use o zoom para ajustar. O resultado é um quadrado de {OUTPUT_SIZE}×{OUTPUT_SIZE}{' '}
          pixels.
        </Dialog.Description>
      </div>

      {/* Checkerboard behind, so transparent areas are visible. */}
      <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-[conic-gradient(#e5e5e5_25%,#fff_0_50%,#e5e5e5_0_75%,#fff_0)] bg-[length:16px_16px]">
        <Cropper
          image={file.url}
          crop={crop}
          zoom={zoom}
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
          aspect={1}
          restrictPosition={false}
          objectFit="contain"
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={(_, pixels) => setArea(pixels)}
        />
      </div>

      <div className="flex items-center gap-3">
        <ZoomOut className="size-4 shrink-0 text-muted-foreground" />
        <input
          type="range"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          aria-label="Zoom"
          className="flex-1 accent-primary"
        />
        <ZoomIn className="size-4 shrink-0 text-muted-foreground" />
      </div>

      {error && <p className="text-destructive">{error}</p>}

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={working}>
          Cancelar
        </Button>
        <Button type="button" variant="outline" onClick={onUseOriginal} disabled={working}>
          Usar sem cortar
        </Button>
        <Button type="button" onClick={apply} disabled={!area || working}>
          {working ? 'Cortando…' : 'Aplicar'}
        </Button>
      </div>
    </>
  );
}
