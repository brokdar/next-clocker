import type { Metadata } from "next"
import { Geist_Mono, Roboto, Figtree } from "next/font/google"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"
import { AppHeader } from "@/components/app-header"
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
            <AppHeader />

            <main
              id="main-content"
              className="mx-auto max-w-6xl px-4 py-6"
            >
              {children}
            </main>
          </TooltipProvider>
          <Toaster richColors />
        </ThemeProvider>
      </body>
    </html>
  )
}
