import type { NextFunction, Response } from 'express';
import type { Socket } from 'socket.io';
import { adminAuth } from '../config/firebaseAdmin.js';
import type { AuthenticatedRequest, AuthUser } from '../types/index.js';

async function verifyToken(token: string): Promise<AuthUser> {
  const decoded = await adminAuth.verifyIdToken(token);
  const email = decoded.email ?? '';
  const fallbackName = email ? email.split('@')[0] : 'User';

  return {
    uid: decoded.uid,
    email,
    displayName: decoded.name || fallbackName,
    avatarUrl: decoded.picture,
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization header' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Empty bearer token' });
    return;
  }

  try {
    req.user = await verifyToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired Firebase ID token' });
  }
}

export async function verifySocketAuth(
  socket: Socket,
  next: (err?: Error) => void
): Promise<void> {
  const token = socket.handshake.auth?.token;
  if (typeof token !== 'string' || !token.trim()) {
    next(new Error('Unauthorized: missing Firebase ID token'));
    return;
  }

  try {
    const user = await verifyToken(token.trim());
    socket.data.user = user;
    next();
  } catch {
    next(new Error('Unauthorized: invalid Firebase ID token'));
  }
}
