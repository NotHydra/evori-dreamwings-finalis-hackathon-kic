import { Module } from "@nestjs/common"
import { JwtModule } from "@nestjs/jwt"

import { DatabaseModule } from "@/database/database.module"

import { AccessTokenGuard } from "./access-token.guard"
import { ApiTokenController } from "./api-token.controller"
import { ApiTokenGuard } from "./api-token.guard"
import { ApiTokenService } from "./api-token.service"
import { AuthController } from "./auth.controller"
import { AuthService } from "./auth.service"
import { AuthCryptoService } from "./auth-crypto.service"
import { CapabilityGuard } from "./capability.guard"

@Module({
  imports: [DatabaseModule, JwtModule.register({})],
  controllers: [ApiTokenController, AuthController],
  providers: [
    AccessTokenGuard,
    ApiTokenGuard,
    ApiTokenService,
    AuthCryptoService,
    AuthService,
    CapabilityGuard,
  ],
  exports: [AccessTokenGuard, ApiTokenGuard, ApiTokenService, AuthCryptoService, CapabilityGuard],
})
export class AuthModule {}
