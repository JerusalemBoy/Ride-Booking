import { defineConfig } from 'vitest/config';

// Tests use their own database and Redis number, never the demo data.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: './tests/global-setup.ts',
    fileParallelism: false,
    testTimeout: 20_000,
    env: {
      NODE_ENV: 'test', DEMO_MODE: 'true', LOG_LEVEL: 'silent', UPLOAD_DIR: '/tmp/navuka-test-uploads', RATE_LIMIT_PER_MINUTE: '100000',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgres://navuka:navuka@localhost:5432/navuka_test', REDIS_URL: process.env.TEST_REDIS_URL ?? 'redis://localhost:6379/9',
      JWT_SECRET: 'test-jwt-secret-test-jwt-secret-0000', OTP_SECRET: 'test-otp-secret-test-otp-secret-0000', WEBHOOK_SECRET: 'test-webhook-secret-test-webhook-00', DATA_KEY: 'ab'.repeat(32),
      OFFER_SECONDS: '20', OFFER_BATCH: '3', SEARCH_TIMEOUT_SECONDS: '180',
    },
  },
});
