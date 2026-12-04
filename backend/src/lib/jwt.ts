import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface JwtPayload {
  userId: string;
  email: string;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    algorithm: 'HS256',
  });
}

export function verifyToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, env.jwtSecret, {
    algorithms: ['HS256'],
  });
  if (typeof decoded !== 'object' || !decoded || !('userId' in decoded) || !('email' in decoded)) {
    throw new Error('Invalid token payload');
  }
  return {
    userId: String(decoded.userId),
    email: String(decoded.email),
  };
}
