import { validateEnvironment } from "./environment"

const base = {
  CORS_ORIGINS: "http://localhost:5173",
  DATABASE_URL: "postgres://test:test@localhost:5432/test",
  JWT_ACCESS_SECRET: "access",
  JWT_REFRESH_SECRET: "refresh",
  SEED_ADMIN_EMAIL: "admin@example.test",
  SEED_ADMIN_PASSWORD: "password",
}

describe("environment configuration", () => {
  it("defaults Claude narration off and applies the documented model and cap", () => {
    expect(validateEnvironment(base)).toMatchObject({
      LLM_ENABLED: false,
      LLM_MODEL: "claude-sonnet-5",
      LLM_DAILY_CALL_CAP: 50,
    })
  })

  it("rejects an invalid LLM switch", () => {
    expect(() => validateEnvironment({ ...base, LLM_ENABLED: "yes" })).toThrow(
      "Environment variable LLM_ENABLED must be true or false"
    )
  })
})
