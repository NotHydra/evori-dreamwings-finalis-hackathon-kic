Object.assign(process.env, {
  CORS_ORIGINS: "http://localhost:5173",
  DATABASE_URL: "postgres://test:test@localhost:5432/test",
  JWT_ACCESS_SECRET: "test-only-access-secret",
  JWT_REFRESH_SECRET: "test-only-refresh-secret",
  NODE_ENV: "test",
  SEED_ADMIN_EMAIL: "admin@example.test",
  SEED_ADMIN_PASSWORD: "test-only-admin-password",
})
