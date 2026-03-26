import { redirect } from "next/navigation"

export default function StatsPage() {
  redirect(`/statistics/${new Date().getFullYear()}`)
}
