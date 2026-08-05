import type { Request } from "express"

export interface RequestWithId extends Request {
  authenticatedUserId?: string
  authenticatedTokenId?: string
  requestId: string
}
