import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import { Section, SubCard } from "../primitives"

/** The base surface primitives: Card (the container most domain wrappers build
 *  on) and Separator. */
export function SurfacesSection() {
  return (
    <Section
      id="surfaces"
      kicker="13. Surfaces"
      title="Cards and separators"
      lead="Card is the container nearly every domain wrapper composes (MineMetricCard, MineCardHeader, and so on). It maps to the card / card-foreground tokens; Separator divides content with the border token."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <SubCard title="Card" description="full anatomy">
          <Card>
            <CardHeader>
              <CardTitle>Serah terima data</CardTitle>
              <CardDescription>Periode 2026 . 3 kontraktor</CardDescription>
              <CardAction>
                <Button variant="ghost" size="sm">
                  Edit
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Header, content, and footer slots compose vertically. Use{" "}
              <code className="font-mono">p-0</code> with{" "}
              <code className="font-mono">MineCardHeader</code> for table cards.
            </CardContent>
            <CardFooter className="gap-2">
              <Button size="sm">Confirm</Button>
              <Button variant="outline" size="sm">
                Defer
              </Button>
            </CardFooter>
          </Card>
        </SubCard>

        <SubCard title="Separator" description="horizontal & vertical">
          <div className="flex flex-col gap-2 text-sm">
            <span>Ringkasan produksi</span>
            <Separator />
            <span>Status unit</span>
            <Separator />
            <div className="flex h-8 items-center gap-3">
              <span>Periode 2026</span>
              <Separator orientation="vertical" />
              <span>Loading</span>
              <Separator orientation="vertical" />
              <span>70 unit</span>
            </div>
          </div>
        </SubCard>
      </div>
    </Section>
  )
}
