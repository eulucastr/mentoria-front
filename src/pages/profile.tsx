import { useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { Camera, KeyRound, Mail, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/atoms/avatar';
import { Badge } from '@/components/atoms/badge';
import { Button } from '@/components/atoms/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/atoms/card';
import { Checkbox } from '@/components/atoms/checkbox';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { TimerSettingsButton } from '@/components/molecules/timer-settings-sheet';
import { useAuth } from '@/contexts/auth-context';
import { useUserProfile } from '@/hooks/use-user-profile';
import { AVATAR_TYPES, avatarFileError, removeAvatar, uploadAvatar } from '@/lib/avatar';
import { rankingName, setDisplayName, setFullName, setHideRankingAvatar, useProfile } from '@/lib/profile';

const PROVIDER_LABELS: Record<string, string> = { google: 'Google', email: 'E-mail' };
const MIN_PASSWORD = 8;

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters
    .map((word) => word[0])
    .join('')
    .toUpperCase();
}

const errorMessage = (error: unknown) => (error instanceof Error && error.message ? error.message : 'Tente novamente.');

export function ProfilePage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 lg:p-6">
      <div>
        <h1 className="text-2xl font-semibold">Meu perfil</h1>
        <p className="text-sm text-muted-foreground">Edite suas informações, como aparece no ranking e sua conta.</p>
      </div>
      <ProfileSection />
      <RankingSection />
      <AccountSection />
      <Section title="Preferências" description="Duração do foco, das pausas e número de ciclos do timer.">
        <TimerSettingsButton label="Configurar timer" />
      </Section>
    </div>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">{children}</CardContent>
    </Card>
  );
}

/** Photo and full name. */
function ProfileSection() {
  const user = useUserProfile();
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  const savedName = user?.name ?? '';
  const [name, setName] = useState(savedName);
  const trimmed = name.trim();
  const nameValid = trimmed.length >= 2 && trimmed.length <= 80;

  if (!user) return null;

  const clearPreview = () => {
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview(null);
  };

  const pickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const error = avatarFileError(file);
    if (error) {
      toast.error(error);
      return;
    }
    clearPreview();
    setPreview({ file, url: URL.createObjectURL(file) });
  };

  const savePhoto = async () => {
    if (!preview) return;
    setUploading(true);
    try {
      await uploadAvatar(preview.file);
      clearPreview();
      toast.success('Foto atualizada.');
    } catch (error) {
      toast.error(`Não foi possível enviar a foto. ${errorMessage(error)}`);
    } finally {
      setUploading(false);
    }
  };

  const saveName = (e: FormEvent) => {
    e.preventDefault();
    if (!nameValid) return;
    setFullName(trimmed);
    toast.success('Nome atualizado.');
  };

  const shownPhoto = preview?.url ?? user.avatar;

  return (
    <Section title="Perfil" description="Sua foto e seu nome aparecem no menu e, se você permitir, no ranking.">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar className="size-20">
          <AvatarImage src={shownPhoto} alt={user.name} />
          <AvatarFallback className="text-xl">{initials(user.name)}</AvatarFallback>
        </Avatar>
        <input ref={fileInput} type="file" accept={AVATAR_TYPES.join(',')} hidden onChange={pickFile} />
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            {preview ? (
              <>
                <Button size="sm" onClick={savePhoto} disabled={uploading}>
                  {uploading ? 'Enviando…' : 'Salvar foto'}
                </Button>
                <Button size="sm" variant="ghost" onClick={clearPreview} disabled={uploading}>
                  Cancelar
                </Button>
              </>
            ) : (
              <>
                <Button size="sm" variant="outline" onClick={() => fileInput.current?.click()}>
                  <Camera /> {user.avatar ? 'Trocar foto' : 'Enviar foto'}
                </Button>
                {user.avatar && (
                  <Button size="sm" variant="ghost" onClick={removeAvatar}>
                    <Trash2 /> Remover
                  </Button>
                )}
              </>
            )}
          </div>
          <p className="text-xs text-muted-foreground">JPG, PNG, WebP ou GIF, até 2 MB.</p>
        </div>
      </div>

      <form onSubmit={saveName} className="flex flex-col gap-2">
        <Label htmlFor="full-name">Nome completo</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id="full-name"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            className="max-w-sm"
            aria-invalid={!nameValid}
          />
          <Button type="submit" size="sm" className="h-9" disabled={!nameValid || trimmed === savedName}>
            Salvar
          </Button>
        </div>
        {!nameValid && <span className="text-sm text-destructive">Use de 2 a 80 caracteres.</span>}
      </form>
    </Section>
  );
}

/** The name and photo others see in the ranking. */
function RankingSection() {
  const profile = useProfile();
  const current = rankingName(profile);
  const [name, setName] = useState(profile.display_name ?? '');
  const trimmed = name.trim();
  const valid = trimmed.length === 0 || (trimmed.length >= 2 && trimmed.length <= 30);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setDisplayName(trimmed);
    toast.success('Nome no ranking atualizado.');
  };

  return (
    <Section
      title="Ranking"
      description={`Todos participam do ranking. Hoje você aparece como ${current}${profile.hide_ranking_avatar ? ', sem foto' : ''}.`}
    >
      <form onSubmit={submit} className="flex flex-col gap-2">
        <Label htmlFor="display-name">Nome no ranking</Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id="display-name"
            value={name}
            maxLength={30}
            placeholder={rankingName({ ...profile, display_name: null })}
            onChange={(e) => setName(e.target.value)}
            className="max-w-sm"
            aria-invalid={!valid}
          />
          <Button
            type="submit"
            size="sm"
            className="h-9"
            disabled={!valid || trimmed === (profile.display_name ?? '').trim()}
          >
            Salvar
          </Button>
        </div>
        <span className={valid ? 'text-xs text-muted-foreground' : 'text-sm text-destructive'}>
          {valid
            ? 'Deixe em branco para usar seu primeiro nome e a inicial do sobrenome.'
            : 'Use de 2 a 30 caracteres.'}
        </span>
      </form>
      <Label className="flex cursor-pointer items-center gap-2 font-normal">
        <Checkbox
          checked={!profile.hide_ranking_avatar}
          onCheckedChange={(checked) => setHideRankingAvatar(!checked)}
        />
        Mostrar minha foto no ranking
      </Label>
    </Section>
  );
}

/** E-mail, password and sign-in methods. */
function AccountSection() {
  const { user, updateEmail, updatePassword } = useAuth();
  const [email, setEmail] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  if (!user) return null;
  const providers = [...new Set((user.identities ?? []).map((identity) => identity.provider))];
  const pendingEmail = user.new_email;

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.trim() !== user.email;
  const passwordError =
    password.length > 0 && password.length < MIN_PASSWORD
      ? `A senha deve ter pelo menos ${MIN_PASSWORD} caracteres.`
      : confirm.length > 0 && confirm !== password
        ? 'As senhas não coincidem.'
        : null;
  const passwordValid = password.length >= MIN_PASSWORD && confirm === password;

  const submitEmail = async (e: FormEvent) => {
    e.preventDefault();
    if (!emailValid) return;
    setSendingEmail(true);
    const { error } = await updateEmail(email.trim());
    setSendingEmail(false);
    if (error) {
      toast.error(`Não foi possível alterar o e-mail. ${errorMessage(error)}`);
      return;
    }
    setEmail('');
    toast.success('Enviamos um link de confirmação. O e-mail muda depois que você confirmar.');
  };

  const submitPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!passwordValid) return;
    setSavingPassword(true);
    const { error } = await updatePassword(password);
    setSavingPassword(false);
    if (error) {
      toast.error(`Não foi possível salvar a senha. ${errorMessage(error)}`);
      return;
    }
    setPassword('');
    setConfirm('');
    toast.success('Senha salva.');
  };

  return (
    <Section title="Conta" description="Como você entra no Mentoria.">
      <div className="flex flex-col gap-2 text-sm">
        <span className="font-medium">Formas de entrar</span>
        <div className="flex flex-wrap gap-2">
          {providers.map((provider) => (
            <Badge key={provider} variant="secondary">
              {PROVIDER_LABELS[provider] ?? provider}
            </Badge>
          ))}
        </div>
      </div>

      <form onSubmit={submitEmail} className="flex flex-col gap-2">
        <Label htmlFor="email">E-mail</Label>
        <p className="text-sm text-muted-foreground">
          Atual: <span className="text-foreground">{user.email}</span>
          {pendingEmail && <> · aguardando confirmação de {pendingEmail}</>}
        </p>
        <div className="flex flex-wrap gap-2">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="Novo e-mail"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="max-w-sm"
          />
          <Button type="submit" size="sm" variant="outline" className="h-9" disabled={!emailValid || sendingEmail}>
            <Mail /> {sendingEmail ? 'Enviando…' : 'Alterar e-mail'}
          </Button>
        </div>
      </form>

      <form onSubmit={submitPassword} className="flex flex-col gap-2">
        <Label htmlFor="new-password">Senha</Label>
        <p className="text-sm text-muted-foreground">
          {providers.includes('email')
            ? 'Defina uma nova senha para entrar com e-mail e senha.'
            : 'Crie uma senha para também poder entrar com e-mail e senha.'}
        </p>
        <div className="flex max-w-sm flex-col gap-2">
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            placeholder="Nova senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Input
            type="password"
            autoComplete="new-password"
            placeholder="Confirme a nova senha"
            aria-label="Confirme a nova senha"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
        {passwordError && <span className="text-sm text-destructive">{passwordError}</span>}
        <div>
          <Button type="submit" size="sm" variant="outline" disabled={!passwordValid || savingPassword}>
            <KeyRound /> {savingPassword ? 'Salvando…' : 'Salvar senha'}
          </Button>
        </div>
      </form>
    </Section>
  );
}
