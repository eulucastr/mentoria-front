import { Button } from "@/components/atoms/button"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/atoms/sidebar"
import { useTimerContext } from "@/contexts/timer-context"
import { PauseIcon, PlayIcon, TimerIcon } from "lucide-react"
import { Link } from "react-router-dom"

export function NavMain({
  items,
}: {
  items: {
    title: string
    url: string
    icon?: React.ReactNode
    /** A count shown at the end of the item, e.g. reviews due. */
    badge?: number
  }[]
}) {
  const { isRunning, toggleTimer } = useTimerContext()
  const toggleLabel = isRunning ? "Pausar timer" : "Começar timer"

  return (
    <SidebarGroup>
      <SidebarGroupContent className="flex flex-col gap-2">
        <SidebarMenu>
          <SidebarMenuItem className="flex items-center gap-2">
            <SidebarMenuButton
              tooltip="Estudar"
              render={<Link to="/" />}
              className="min-w-8 bg-primary text-primary-foreground duration-200 ease-linear hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground"
            >
              <TimerIcon/>
              <span>Estudar</span>
            </SidebarMenuButton>
            <Button
              size="icon"
              className="size-8 group-data-[collapsible=icon]:hidden"
              variant="outline"
              title={toggleLabel}
              onClick={toggleTimer}
            >
              {isRunning ? <PauseIcon/> : <PlayIcon/>}
              <span className="sr-only">{toggleLabel}</span>
            </Button>
          </SidebarMenuItem>
        </SidebarMenu>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton tooltip={item.title} render={<Link to={item.url} />}>
                {item.icon}
                <span>{item.title}</span>
              </SidebarMenuButton>
              {item.badge ? (
                <SidebarMenuBadge
                  className="bg-primary text-primary-foreground peer-hover/menu-button:text-primary-foreground"
                  aria-label={`${item.badge} pendentes`}
                >
                  {item.badge > 99 ? "99+" : item.badge}
                </SidebarMenuBadge>
              ) : null}
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
