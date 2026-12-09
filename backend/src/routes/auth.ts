import { Router } from 'express';
import { createClerkClient, verifyToken } from '@clerk/backend';
import { z } from 'zod';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { logger } from '../logger.js';
import { requireAuth } from '../services/auth.js';

export const authRouter = Router();

// Clerk's default JWT template usually doesn't include the user's email as a claim.
// Fetch it directly via the Clerk API when we need it.
let cachedClerkClient: ReturnType<typeof createClerkClient> | null = null;
function clerk() {
  if (!cachedClerkClient) {
    cachedClerkClient = createClerkClient({ secretKey: config.CLERK_SECRET_KEY });
  }
  return cachedClerkClient;
}
async function emailForClerkUser(clerkId: string): Promise<string | null> {
  try {
    const u = await clerk().users.getUser(clerkId);
    return u.primaryEmailAddress?.emailAddress ?? u.emailAddresses[0]?.emailAddress ?? null;
  } catch (err) {
    logger.warn({ err: (err as Error).message, clerkId }, 'clerk getUser failed');
    return null;
  }
}

// GET /auth/me — returns the current user + tenant + onboarding state.
// Frontend uses this on load to decide: dashboard vs onboarding wizard.
// If no local User exists yet for the Clerk sub, bootstraps User + empty Tenant.
authRouter.get('/me', async (req, res) => {
  if (!config.CLERK_SECRET_KEY) {
    // Dev mode: return the seeded demo tenant.
    const tenant = await prisma.tenant.findUnique({ where: { id: 'demo-tenant-1' } });
    if (!tenant) return res.status(500).json({ error: 'no_dev_tenant' });
    return res.json({
      user: { id: 'dev', email: 'dev@ringhand.local', clerkId: 'dev' },
      tenant: shallow(tenant),
    });
  }

  const header = req.header('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) return res.status(401).json({ error: 'unauthenticated' });

  try {
    const payload = await verifyToken(token, { secretKey: config.CLERK_SECRET_KEY });
    const clerkId = payload.sub;
    if (!clerkId) return res.status(401).json({ error: 'invalid_token' });

    // Try to get the email from the JWT payload first, fall back to Clerk API.
    let email = String((payload as { email?: string }).email ?? '');
    if (!email) email = (await emailForClerkUser(clerkId)) ?? '';

    let user = await prisma.user.findUnique({
      where: { clerkId },
      include: { tenant: true },
    });

    if (!user) {
      // Bootstrap: create an empty Tenant + User. Onboarding wizard will fill it in.
      const tenant = await prisma.tenant.create({
        data: {
          name: 'Your business',
          trade: 'plumbing',
          serviceArea: '',
          hours: {},
          emergencyRules: {},
          pricingRanges: {},
          services: [],
          forwardingMode: 'overflow',
          schedulingProvider: 'google',
          contractorEmail: email || null,
        },
      });
      user = await prisma.user.create({
        data: {
          clerkId,
          email: email || `${clerkId}@no-email.clerk`,
          tenantId: tenant.id,
          role: 'owner',
        },
        include: { tenant: true },
      });
      logger.info({ clerkId, tenantId: tenant.id }, 'bootstrapped new tenant');
    } else {
      // Backfill: existing users whose email got saved as the placeholder need repair.
      const needsUserEmail = user.email.endsWith('@no-email.clerk');
      const needsTenantEmail = !user.tenant.contractorEmail;
      if (email && (needsUserEmail || needsTenantEmail)) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            ...(needsUserEmail ? { email } : {}),
            tenant: needsTenantEmail
              ? { update: { contractorEmail: email } }
              : undefined,
          },
          include: { tenant: true },
        });
        logger.info({ clerkId, email }, 'backfilled user + tenant email from Clerk');
      }
    }

    res.json({
      user: { id: user.id, email: user.email, clerkId: user.clerkId, role: user.role },
      tenant: shallow(user.tenant),
    });
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'auth/me token verification failed');
    res.status(401).json({ error: 'invalid_token' });
  }
});

// PATCH /auth/onboarding — persists the wizard's step-by-step config.
const onboardingPatchSchema = z.object({
  step: z.number().int().min(0).max(5).optional(),
  completed: z.boolean().optional(),

  // business step
  name: z.string().min(1).optional(),
  trade: z.string().optional(),
  serviceArea: z.string().optional(),
  contractorEmail: z.string().email().optional(),
  hours: z.record(z.any()).optional(),

  // services step
  services: z.array(z.string()).optional(),
  pricingRanges: z.record(z.any()).optional(),

  // agent step
  transferNumber: z.string().optional(),
  emergencyRules: z.record(z.any()).optional(),
  forwardingMode: z.enum(['full', 'overflow']).optional(),

  // number step
  aiNumber: z.string().optional(),
  vapiAssistantId: z.string().optional(),
  vapiPhoneNumberId: z.string().optional(),
});

authRouter.patch('/onboarding', requireAuth, async (req, res) => {
  const parsed = onboardingPatchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'bad_request', details: parsed.error.flatten() });

  const { step, completed, ...rest } = parsed.data;
  const updated = await prisma.tenant.update({
    where: { id: req.auth!.tenant.id },
    data: {
      ...rest,
      ...(step !== undefined ? { onboardingStep: step } : {}),
      ...(completed !== undefined ? { onboardingCompleted: completed } : {}),
    },
  });
  res.json({ tenant: shallow(updated) });
});

function shallow(t: {
  id: string;
  name: string;
  trade: string;
  serviceArea: string;
  hours: unknown;
  emergencyRules: unknown;
  pricingRanges: unknown;
  services: unknown;
  aiNumber: string | null;
  transferNumber: string | null;
  contractorEmail: string | null;
  forwardingMode: string;
  schedulingProvider: string;
  onboardingStep: number;
  onboardingCompleted: boolean;
  planId: string;
  vapiAssistantId: string | null;
  vapiPhoneNumberId: string | null;
}) {
  return t;
}
