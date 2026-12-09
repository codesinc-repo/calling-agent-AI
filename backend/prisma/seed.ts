import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Idempotent dev seed: creates one demo tenant and a handful of realistic calls + bookings
// so the dashboard has data to render before any real Twilio traffic arrives.
async function main() {
  const tenant = await prisma.tenant.upsert({
    where: { id: 'demo-tenant-1' },
    update: { onboardingCompleted: true, onboardingStep: 5 },
    create: {
      id: 'demo-tenant-1',
      name: 'Rapid Rooter Plumbing',
      trade: 'plumbing',
      serviceArea: 'Austin, TX',
      hours: { mon: '7-6', tue: '7-6', wed: '7-6', thu: '7-6', fri: '7-6', sat: '8-2', sun: 'emergency' },
      emergencyRules: { triggers: [] },
      pricingRanges: {
        drain_clear: '$150-350',
        water_heater: '$1200-2800',
        leak_repair: '$200-600',
      },
      services: ['drain cleaning', 'water heater install/repair', 'leak detection', 'sewer camera'],
      aiNumber: '+15125550100',
      transferNumber: '+15125559876',
      contractorEmail: null,
      forwardingMode: 'overflow',
      schedulingProvider: 'google',
      providerCreds: {},
      planId: 'trial',
      onboardingCompleted: true,
      onboardingStep: 5,
    },
  });

  // Seed a dev "owner" User pointed at demo-tenant-1 so ALLOW_DEV_TENANT=1 can log in.
  await prisma.user.upsert({
    where: { email: 'dev@ringhand.local' },
    update: { tenantId: tenant.id },
    create: { email: 'dev@ringhand.local', tenantId: tenant.id, role: 'owner', clerkId: 'dev' },
  });

  // Wipe existing demo rows so re-seeding stays clean.
  await prisma.call.deleteMany({ where: { tenantId: tenant.id } });
  await prisma.booking.deleteMany({ where: { tenantId: tenant.id } });

  const now = Date.now();
  const minAgo = (m: number) => new Date(now - m * 60_000);

  const bookings = await prisma.$transaction([
    prisma.booking.create({
      data: {
        tenantId: tenant.id,
        customerName: 'Maria Delgado',
        customerPhone: '+15125550142',
        address: '1420 Oak Bend Dr, Austin, TX',
        problem: 'Water heater diagnostic',
        scheduledFor: new Date(now + 15 * 60 * 60 * 1000),
        confirmationId: 'HCP-20481',
        isEmergency: false,
      },
    }),
    prisma.booking.create({
      data: {
        tenantId: tenant.id,
        customerName: 'Tom R.',
        customerPhone: '+15125550173',
        address: '905 Pecan Ln, Round Rock, TX',
        problem: 'Clogged main line',
        scheduledFor: new Date(now + 48 * 60 * 60 * 1000),
        confirmationId: 'HCP-20482',
        isEmergency: false,
      },
    }),
  ]);

  const [maria, tom] = bookings;
  if (!maria || !tom) throw new Error('seed booking creation returned unexpected shape');

  await prisma.call.create({
    data: {
      tenantId: tenant.id,
      fromNumber: '+15125550142',
      startedAt: minAgo(7),
      endedAt: minAgo(4),
      durationSec: 161,
      outcome: 'booked',
      summary: 'Water heater leaking in garage — booked Wed 9:00 AM diagnostic.',
      billableMin: 2.7,
      bookingId: maria.id,
      transcript: [
        "agent: Thanks for calling Rapid Rooter Plumbing, this is the virtual assistant. How can I help?",
        "caller: Hi, my water heater's leaking all over the garage floor.",
        "agent: Sorry to hear that. Is water still actively pouring out, or just a slow leak?",
        "caller: Slow, but it's steady.",
        "agent: Okay. If it speeds up, shut off the valve on top of the tank. I can get a technician out to diagnose it — the earliest opening is tomorrow at 9 AM. Does that work?",
        "caller: Yeah, 9 works.",
        "agent: Great. Can I get the service address and your name?",
      ].join('\n'),
    },
  });

  await prisma.call.create({
    data: {
      tenantId: tenant.id,
      fromNumber: '+15125550199',
      startedAt: minAgo(34),
      endedAt: minAgo(32),
      durationSec: 72,
      outcome: 'emergency',
      summary: "Burst pipe under kitchen — advised shut-off, transferred to Dave's cell.",
      billableMin: 1.2,
      transcript: [
        'agent: Thanks for calling Rapid Rooter Plumbing. How can I help?',
        "caller: There's a burst pipe under my kitchen sink — water everywhere!",
        'agent: Shut off the main water valve now if you can — usually near the street or in the garage. I am connecting you to our on-call plumber.',
      ].join('\n'),
    },
  });

  await prisma.call.create({
    data: {
      tenantId: tenant.id,
      fromNumber: '+15125550173',
      startedAt: minAgo(60),
      endedAt: minAgo(57),
      durationSec: 185,
      outcome: 'booked',
      summary: 'Clogged main line — booked Thu 1:00 PM.',
      billableMin: 3.1,
      bookingId: tom.id,
      transcript: [
        'agent: Thanks for calling Rapid Rooter Plumbing. How can I help?',
        "caller: My main line's backing up again. Toilets aren't draining.",
        'agent: Got it — sounds like a main line clog. I can get a tech out Thursday at 1 PM. Does that work?',
        "caller: Yeah, that's fine.",
      ].join('\n'),
    },
  });

  await prisma.call.create({
    data: {
      tenantId: tenant.id,
      fromNumber: '+15125550128',
      startedAt: minAgo(120),
      endedAt: minAgo(118),
      durationSec: 108,
      outcome: 'message',
      summary: 'Asking about repiping a whole house — wants a callback for a quote.',
      billableMin: 1.8,
      transcript: [
        'agent: Thanks for calling Rapid Rooter Plumbing. How can I help?',
        'caller: I want a quote to repipe my whole house.',
        'agent: That is something we quote in person. I will have someone call you back within a business day. Best number to reach you?',
      ].join('\n'),
    },
  });

  await prisma.call.create({
    data: {
      tenantId: tenant.id,
      fromNumber: '+18005550110',
      startedAt: minAgo(180),
      endedAt: minAgo(179),
      durationSec: 52,
      outcome: 'transferred',
      summary: 'Vendor call about an existing claim — passed to office line.',
      billableMin: 0.9,
      transcript: [
        'agent: Thanks for calling Rapid Rooter Plumbing. How can I help?',
        'caller: This is Home Warranty Co. calling about an existing claim.',
        'agent: One moment, connecting you to our office line.',
      ].join('\n'),
    },
  });

  const summary = await prisma.tenant.findUnique({
    where: { id: tenant.id },
    include: { _count: { select: { calls: true, bookings: true } } },
  });
  console.log('Seeded tenant:', summary?.name, summary?._count);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
