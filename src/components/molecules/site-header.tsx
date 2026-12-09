import { Separator } from "@/components/atoms/separator"
import { SidebarTrigger } from "@/components/atoms/sidebar"
import { ThemeToggle } from "./theme-toggle"
import { MiniTimer } from "./mini-timer"
import { useMatches } from "react-router-dom"
import type { RouteHandle } from "@/routes"

export function SiteHeader() {
  // The deepest matched route that declares a title names the current page.
  const handle = useMatches()
    .map((match) => match.handle as RouteHandle | undefined)
    .filter((h) => h?.title)
    .at(-1)

  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
      <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mx-2 h-4 data-vertical:self-auto"
        />
        <h1 className="text-base font-medium">{handle?.title ?? 'Mentoria'}</h1>
        {!handle?.showsTimer && (
          <>
            <Separator
              orientation="vertical"
              className="mx-2 h-4 data-vertical:self-auto"
            />
            <MiniTimer />
          </>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2 px-4 lg:gap-2 lg:px-6">
        <ThemeToggle/>
      </div>
    </header>
  )
}
