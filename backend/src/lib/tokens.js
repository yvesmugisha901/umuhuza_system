import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { config } from '../config.js';

export const signAccess = (userId) =>
  jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: `${config.accessTtlMin}m` });
export const verifyAccess = (token) => jwt.verify(token, config.jwtSecret);
export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const newSecret = () => crypto.randomBytes(48).toString('base64url');

export function tempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return Array.from(crypto.randomBytes(10), (b) => chars[b % chars.length]).join('');
}
