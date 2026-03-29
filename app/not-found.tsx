import Link from "next/link"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-sm text-center">
        <CardHeader>
          <CardTitle className="font-heading text-4xl font-bold text-muted-foreground">
            404
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-lg font-medium">Page not found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            The page you are looking for does not exist or has been moved.
          </p>
        </CardContent>
        <CardFooter className="justify-center">
          <Button asChild>
            <Link href="/calendar">Go to calendar</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
