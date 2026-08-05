import { Controller, Get } from "@nestjs/common"

import type { ReadinessStatus } from "@/database/database-readiness.service"
import { DatabaseReadinessService } from "@/database/database-readiness.service"

interface LiveHealth {
  status: "ok"
}

@Controller("health")
export class HealthController {
  constructor(private readonly databaseReadiness: DatabaseReadinessService) {}

  @Get("live")
  live(): LiveHealth {
    return { status: "ok" }
  }

  @Get("ready")
  ready(): Promise<ReadinessStatus> {
    return this.databaseReadiness.check()
  }
}
