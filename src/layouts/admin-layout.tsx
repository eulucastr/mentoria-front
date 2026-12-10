import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ArrowLeft, LogOut, ShieldCheck } from 'lucide-react';
import Logo from '@/assets/logo.svg?react';
import { Button } from '@/components/atoms/button';
import { LoginForm } from '@/components/molecules/login-form';
import { useAuth } from '@/contexts/auth-context';
import { loadCatalog } from '@/lib/catalog';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

type AdminCheck = 'checking' | 'admin' | 'not-admin' | 'error';

/**
 * Whether the signed-in user is an admin, asked to the database (public.is_admin()).
 * This only decides what to show: the database itself refuses catalog changes from non-admins.
 */
function useAdminCheck(userId: string | null): AdminCheck {
  const [result, setResult] = useState<{ userId: string; check: AdminCheck } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    supabase.rpc('is_admin').then(({ data, error }) => {
      if (cancelled) return;
      if (error) console.error('Checking the admin role failed', error);
      setResult({ userId, check: error ? 'error' : data === true ? 'admin' : 'not-admin' });
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return result && result.userId === userId ? result.check : 'checking';
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <span className="flex items-center gap-2 self-center font-medium">
          <Logo className="size-7!" /> Mentoria · Admin
        </span>
        {children}
      </div>
    </div>
  );
}

const NAV = [
  { to: '/admin/concursos', label: 'Concursos' },
  { to: '/admin/disciplinas', label: 'Disciplinas' },
  { to: '/admin/bancas', label: 'Bancas' },
];

/** The /admin area: its own login, an access check, and a simple layout apart from the study app. */
export function AdminLayout() {
  const { user, loading, dataReady, signOut } = useAuth();
  const check = useAdminCheck(user?.id ?? null);

  useEffect(() => {
    if (check === 'admin') void loadCatalog();
  }, [check]);

  if (loading || (user && (!dataReady || check === 'checking'))) {
    return <Centered>{<p className="text-center text-sm text-muted-foreground">Carregando...</p>}</Centered>;
  }

  if (!user) {
    return (
      <Centered>
        <p className="text-center text-sm text-muted-foreground">Entre com uma conta de administrador.</p>
        <LoginForm redirectPath="/admin" />
      </Centered>
    );
  }

  if (check !== 'admin') {
    return (
      <Centered>
        <div className="flex flex-col gap-4 rounded-xl bg-card p-6 text-center text-sm ring-1 ring-foreground/10">
          <h1 className="text-lg font-medium">Acesso restrito</h1>
          <p className="text-muted-foreground">
            {check === 'error'
              ? 'Não foi possível verificar seu acesso. Confira se o script SQL do admin foi executado no Supabase.'
              : `A conta ${user.email} não é de administrador.`}
          </p>
          <div className="flex justify-center gap-2">
            <Button variant="outline" render={<Link to="/dashboard" />}>
              <ArrowLeft /> Voltar ao app
            </Button>
            <Button variant="ghost" onClick={signOut}>
              <LogOut /> Sair
            </Button>
          </div>
        </div>
      </Centered>
    );
  }

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 lg:px-6">
          <span className="flex items-center gap-2 font-medium">
            <ShieldCheck className="size-5 text-amber-400" /> Mentoria · Admin
          </span>
          <nav className="flex gap-1">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-1.5 text-sm transition-colors hover:bg-muted',
                    isActive ? 'bg-muted font-medium' : 'text-muted-foreground',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
            <span className="hidden sm:inline">{user.email}</span>
            <Button variant="ghost" size="sm" render={<Link to="/dashboard" />}>
              <ArrowLeft /> Voltar ao app
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut /> Sair
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 p-4 lg:p-6">
        <Outlet />
      </main>
    </div>
  );
}
