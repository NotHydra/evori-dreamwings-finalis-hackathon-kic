import type { CallHandler, ExecutionContext, NestInterceptor } from "@nestjs/common"
import { Injectable } from "@nestjs/common"
import type { Observable } from "rxjs"
import { map } from "rxjs"

import type { ApiEnvelope } from "@/common/http/api-envelope"
import { successEnvelope } from "@/common/http/api-envelope"
import type { RequestWithId } from "@/common/http/request-with-id"

@Injectable()
export class ResponseEnvelopeInterceptor<T> implements NestInterceptor<T, ApiEnvelope<T>> {
  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<ApiEnvelope<T>> {
    const request = context.switchToHttp().getRequest<RequestWithId>()
    return next.handle().pipe(map((data) => successEnvelope(data, request.requestId)))
  }
}
