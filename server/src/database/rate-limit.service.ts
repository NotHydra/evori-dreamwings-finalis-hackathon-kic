import { HttpException, HttpStatus, Injectable } from "@nestjs/common"

import { DatabaseConnectionService } from "./database-connection.service"

@Injectable()
export class RateLimitService {
  constructor(private readonly connection: DatabaseConnectionService) {}

  async consume(key: string, limit: number): Promise<void> {
    const dataSource = await this.connection.getDataSource()
    const rows = await dataSource.query<Array<{ request_count: number }>>(
      `INSERT INTO rate_limit_counters (bucket_key, window_start, request_count)
       VALUES ($1, date_trunc('minute', now()), 1)
       ON CONFLICT (bucket_key, window_start)
       DO UPDATE SET request_count = rate_limit_counters.request_count + 1
       RETURNING request_count`,
      [key]
    )
    if ((rows[0]?.request_count ?? 0) > limit) {
      throw new HttpException(
        {
          code: "RATE_LIMITED",
          message: "Request rate limit exceeded",
          details: { limit, scope: key.split(":", 1)[0] },
        },
        HttpStatus.TOO_MANY_REQUESTS
      )
    }
    await dataSource.query(
      `DELETE FROM rate_limit_counters WHERE window_start < date_trunc('minute', now()) - interval '2 hours'`
    )
  }
}
