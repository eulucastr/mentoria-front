import * as React from "react"

import { NavMain } from "@/components/molecules/nav-main"
import { NavSecondary } from "@/components/molecules/nav-secondary"
import { NavUser } from "@/components/molecules/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/atoms/sidebar"
import { LayoutDashboardIcon, ChartBarIcon, Settings2Icon, CircleHelpIcon, SearchIcon, CalendarIcon, ListChecksIcon, TrophyIcon, LibraryBigIcon, BookOpenIcon, } from "lucide-react"
import Logo from '@/assets/logo.svg?react'
import { useAuth } from "@/contexts/auth-context"
import type { User, UserProfile } from "@/types/user"

const data = {
  navMain: [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: (
        <LayoutDashboardIcon
        />
      ),
    },
    {
      title: "Concursos",
      url: "/concursos",
      icon: (
        <LibraryBigIcon
        />
      ),
    },
    {
      title: "Disciplinas",
      url: "/disciplinas",
      icon: (
        <BookOpenIcon
        />
      ),
    },
    {
      title: "Sessões",
      url: "/sessoes",
      icon: (
        <ChartBarIcon
        />
      ),
    },
    {
      title: "Questões",
      url: "/questoes",
      icon: (
        <ListChecksIcon
        />
      ),
    },
    {
      title: "Ranking",
      url: "/ranking",
      icon: (
        <TrophyIcon
        />
      ),
    },
    {
      title: "Planejamento",
      url: "/planejamento",
      icon: (
        <CalendarIcon
        />
      ),
    }
  ],
  navSecondary: [
    {
      title: "Ajuda",
      url: "#",
      icon: (
        <CircleHelpIcon
        />
      ),
    },
    {
      title: "Pesquisa",
      url: "#",
      icon: (
        <SearchIcon
        />
      ),
    },
    {
      title: "Configurações",
      url: "#",
      icon: (
        <Settings2Icon
        />
      ),
    },
  ],
}

/** Google sign-ins fill the name and picture in user_metadata; e-mail sign-ins only have the address. */
function toUserProfile(user: User): UserProfile {
  const { full_name, name, avatar_url, picture } = user.user_metadata
  const email = user.email ?? ""
  return {
    name: full_name ?? name ?? email.split("@")[0],
    email,
    avatar: avatar_url ?? picture ?? "",
  }
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user } = useAuth()

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="data-[slot=sidebar-menu-button]:p-1.5! flex justify-between"
              render={<a href="#" />}
            >
              <span className="text-base font-semibold">Mentoria</span>
              <Logo className="size-7!" />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
        {/* <NavDocuments items={data.documents} /> */}
        <NavSecondary items={data.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        {user && <NavUser user={toUserProfile(user)} />}
      </SidebarFooter>
    </Sidebar>
  )
}
