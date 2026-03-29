"use client"

import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip"

interface TooltipBarProps {
  children: React.ReactNode
  content: React.ReactNode
}

export function TooltipBar({ children, content }: TooltipBarProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="top" className="text-xs">
        {content}
      </TooltipContent>
    </Tooltip>
  )
}
