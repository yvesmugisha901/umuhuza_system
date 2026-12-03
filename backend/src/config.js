import 'dotenv/config';

const need = (key) => {
  const v = process.env[key];
  if (!v) throw new Error(`Missing environment variable: ${key}`);
  return v;
};

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  jwtSecret: need('JWT_SECRET'),
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map((s) => s.trim()),
  accessTtlMin: 15,
  refreshTtlDays: 7,
  maxFailedLogins: 5,
  lockMinutes: 15,
  loginRateLimit: Number(process.env.LOGIN_RATE_LIMIT || 20),
};
