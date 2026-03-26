import type { Metadata } from "next"
import { Geist_Mono, Roboto, Figtree } from "next/font/google"
import Link from "next/link"
import { CalendarDays, BarChart3, Settings } from "lucide-react"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"
import { Button } from "@/components/ui/button"
import { KeyboardShortcutHelp } from "@/components/keyboard-shortcut-help"
import { ThemeToggle } from "@/components/theme-toggle"
import { SkipToContent } from "@/components/skip-to-content"
import { cn } from "@/lib/utils"

const figtreeHeading = Figtree({ subsets: ["latin"], variable: "--font-heading" })
const roboto = Roboto({ subsets: ["latin"], variable: "--font-sans" })
const fontMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" })

export const metadata: Metadata = {
  title: "Clocker",
  description: "Time tracking application",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontMono.variable,
        "font-sans",
        roboto.variable,
        figtreeHeading.variable,
      )}
    >
      <body>
        <ThemeProvider>
          <TooltipProvider>
            <SkipToContent />

            <nav className="border-b bg-background">
              <div className="container mx-auto max-w-[1200px] flex items-center justify-between px-4 h-14">
                <Link href="/calendar" className="font-heading text-xl font-bold">
                  Clocker
                </Link>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" asChild>
                    <Link href="/calendar" aria-label="Calendar">
                      <CalendarDays className="h-5 w-5" />
                    </Link>
                  </Button>
                  <Button variant="ghost" size="icon" asChild>
                    <Link href="/statistics" aria-label="Statistics">
                      <BarChart3 className="h-5 w-5" />
                    </Link>
                  </Button>
                  <Button variant="ghost" size="icon" asChild>
                    <Link href="/settings" aria-label="Settings">
                      <Settings className="h-5 w-5" />
                    </Link>
                  </Button>
                  <ThemeToggle />
                  <KeyboardShortcutHelp />
                </div>
              </div>
            </nav>

            <main id="main-content" className="container mx-auto max-w-[1200px] px-4 py-6">
              {children}
            </main>
          </TooltipProvider>
          <Toaster richColors />
        </ThemeProvider>
      </body>
    </html>
  )
}
