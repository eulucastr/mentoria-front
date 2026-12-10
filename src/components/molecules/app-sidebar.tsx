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
import { LayoutDashboardIcon, ChartBarIcon, CalendarIcon, ListChecksIcon, TrophyIcon, MedalIcon, LibraryBigIcon, HistoryIcon, BookOpenIcon, RotateCcwIcon, } from "lucide-react"
import Logo from '@/assets/logo.svg?react'
import { useUserProfile } from "@/hooks/use-user-profile"
import { dueCount, useReviews } from "@/lib/reviews"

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
      title: "Planejamento",
      url: "/planejamento",
      icon: (
        <CalendarIcon
        />
      ),
    },
    {
      title: "Revisões",
      url: "/revisoes",
      icon: (
        <RotateCcwIcon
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
      title: "Estatísticas",
      url: "/estatisticas",
      icon: (
        <ChartBarIcon
        />
      ),
    },
    {
      title: "Sessões",
      url: "/sessoes",
      icon: (
        <HistoryIcon
        />
      ),
    }
  ],
  navSecondary: [
    {
      title: "Conquistas",
      url: "/conquistas",
      icon: (
        <MedalIcon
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
  ],
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const user = useUserProfile()
  const reviewsDue = dueCount(useReviews())
  const navMain = data.navMain.map((item) =>
    item.url === "/revisoes" && reviewsDue > 0 ? { ...item, badge: reviewsDue } : item
  )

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
        <NavMain items={navMain} />
        {/* <NavDocuments items={data.documents} /> */}
        <NavSecondary items={data.navSecondary} className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>
        {user && <NavUser user={user} />}
      </SidebarFooter>
    </Sidebar>
  )
}
