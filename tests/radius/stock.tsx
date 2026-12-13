import { createRoot } from "react-dom/client"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import "./theme.css"

createRoot(document.getElementById("root")!).render(
  <Card>
    <Button>Standard</Button>
    <Button size="sm">Compact</Button>
    <Input aria-label="Field" />
    <Badge>Badge</Badge>
    <div className="rounded-2xl">2XL</div>
    <div className="rounded-3xl">3XL</div>
  </Card>
)
