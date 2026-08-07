import { isMockMode, setTransport } from "./client"
import { createMockTransport } from "./mock/transport"

export {
  ApiError,
  type ApiResult,
  ContractError,
  errorCodeOf,
  getAccessToken,
  isMockMode,
  setAccessToken,
  setRefreshHandlers,
  setRefreshToken,
  setTransport,
} from "./client"
export * as analyticsApi from "./endpoints/analytics"
export * as authApi from "./endpoints/auth"
export * as ingestApi from "./endpoints/ingest"
export * as referenceApi from "./endpoints/reference"
export { type ErrorCode, type Meta, type Provenance } from "./envelope"
export * from "./hooks"
export { type ApiPeriodParams, toApiPeriod } from "./period"
export { createQueryClient, queryKeys, type Scope } from "./query"
export * from "./types"

let installed = false

/** Called once at start-up. In mock mode no request ever leaves the browser. */
export function installApiTransport(): void {
  if (installed) return
  installed = true
  if (isMockMode()) setTransport(createMockTransport())
}
