import type { NextFunction, Request, Response } from 'express';
import { verifyToken } from '@clerk/backend';
import type { Tenant, User } from '@prisma/client';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { logger } from '../logger.js';

// Extend Express Request so downstream routes can access req.auth without casting.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export type AuthContext = {
  clerkId: string;
  email: string | null;
  user: User;
  tenant: Tenant;
};

// Extract + verify Clerk session from the Authorization: Bearer <jwt> header.
// If no header, attaches nothing — downstream code decides whether to require auth.
export async function clerkAuth(req: Request, _res: Response, next: NextFunction) {
  if (!config.CLERK_SECRET_KEY) return next();

  const header = req.header('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) return next();

  try {
    const payload = await verifyToken(token, { secretKey: config.CLERK_SECRET_KEY });
    const clerkId = payload.sub;
    if (!clerkId) return next();

    // Look up the local User + Tenant. If we haven't onboarded this Clerk user yet,
    // /auth/init-tenant will create them on first sign-in.
    const user = await prisma.user.findUnique({
      where: { clerkId },
      include: { tenant: true },
    });
    if (!user) return next();

    req.auth = {
      clerkId,
      email: user.email,
      user,
      tenant: user.tenant,
    };
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'clerk token verification failed');
  }
  next();
}

// Route guard: 401 if the caller isn't a fully-provisioned tenant user.
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  // Dev fallback: if Clerk is not configured OR the caller hits with x-dev-tenant, use it.
  if (!config.CLERK_SECRET_KEY || process.env.ALLOW_DEV_TENANT === '1') {
    const devTenantId = (req.query.tenantId as string) || (req.header('x-tenant-id') as string) || 'demo-tenant-1';
    if (!req.auth) {
      return attachDevTenant(devTenantId, req, res, next);
    }
  }
  if (!req.auth) return res.status(401).json({ error: 'unauthenticated' });
  next();
}

async function attachDevTenant(id: string, req: Request, res: Response, next: NextFunction) {
  const tenant = await prisma.tenant.findUnique({ where: { id } });
  if (!tenant) return res.status(401).json({ error: 'unauthenticated', hint: 'dev tenant missing' });
  const user = await prisma.user.findFirst({ where: { tenantId: tenant.id } });
  if (!user) return res.status(401).json({ error: 'unauthenticated', hint: 'dev user missing' });
  req.auth = { clerkId: user.clerkId ?? 'dev', email: user.email, user, tenant };
  next();
}
