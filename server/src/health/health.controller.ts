import { Controller, Get } from "@nestjs/common"

interface LiveHealth {
  status: "ok"
}

@Controller("health")
export class HealthController {
  @Get("live")
  live(): LiveHealth {
    return { status: "ok" }
  }
}
