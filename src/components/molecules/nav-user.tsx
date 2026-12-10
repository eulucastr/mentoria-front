import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/atoms/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/atoms/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/atoms/sidebar"
import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "@/contexts/auth-context"
import { useNotifications } from "@/lib/notifications"
import { supabase } from "@/lib/supabase"
import type { UserProfile } from "@/types/user"
import { EllipsisVerticalIcon, CircleUserRoundIcon, BellIcon, LogOutIcon, ShieldCheckIcon } from "lucide-react"

/** First letters of the first and last names; a single name gives one letter. */
function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words
  return letters.map((word) => word[0]).join("").toUpperCase()
}

/**
 * Whether the signed-in user is an admin, asked to the database (public.is_admin()); false until it answers
 * or if the check fails. It only decides whether to show the link: /admin checks again and the database
 * enforces the role.
 */
function useIsAdmin(userId: string | null) {
  const [result, setResult] = useState<{ userId: string; admin: boolean } | null>(null)
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    supabase.rpc("is_admin").then(({ data, error }) => {
      if (!cancelled) setResult({ userId, admin: !error && data === true })
    })
    return () => {
      cancelled = true
    }
  }, [userId])
  return result?.userId === userId && result.admin
}

export function NavUser({
  user,
}: {
  user: UserProfile
}) {
  const { isMobile } = useSidebar()
  const { signOut, user: authUser } = useAuth()
  const isAdmin = useIsAdmin(authUser?.id ?? null)
  const navigate = useNavigate()
  const { unread } = useNotifications()
  const initials = getInitials(user.name)
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton size="lg" className="aria-expanded:bg-muted" />
            }
          >
            <Avatar className="size-8 rounded-lg grayscale">
              <AvatarImage src={user.avatar} alt={user.name} />
              <AvatarFallback className="rounded-lg">{initials}</AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{user.name}</span>
              <span className="truncate text-xs text-foreground/70">
                {user.email}
              </span>
            </div>
            <span className="relative ml-auto">
              <EllipsisVerticalIcon className="size-4" />
              {unread > 0 && (
                <span
                  className="absolute -top-2 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] leading-none font-semibold text-black tabular-nums ring-2 ring-sidebar"
                  aria-label={`${unread} ${unread === 1 ? "notificação não lida" : "notificações não lidas"}`}
                >
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                  <Avatar className="size-8">
                    <AvatarImage src={user.avatar} alt={user.name} />
                    <AvatarFallback className="rounded-lg">{initials}</AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{user.name}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {user.email}
                    </span>
                  </div>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => navigate("/perfil")}>
                <CircleUserRoundIcon
                />
                Meu perfil
              </DropdownMenuItem>
              {isAdmin && (
                <DropdownMenuItem onClick={() => navigate("/admin")}>
                  <ShieldCheckIcon
                  />
                  Painel admin
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => navigate("/notificacoes")}>
                <BellIcon
                />
                Notificações
                {unread > 0 && (
                  <span className="ml-auto rounded-full bg-amber-400 px-1.5 text-xs font-medium text-black tabular-nums">
                    {unread}
                  </span>
                )}
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={signOut}>
              <LogOutIcon
              />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
