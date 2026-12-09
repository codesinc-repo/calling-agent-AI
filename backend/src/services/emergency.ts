import type { Prisma } from '@prisma/client';

export type EmergencyDecision = {
  isEmergency: boolean;
  protocol: 'transfer_now' | 'after_hours_fee' | 'standard_booking';
  safetyStep?: string;
  reason?: string;
};

// Trigger-word classifier. Tenant.emergencyRules can override the defaults per business.
const DEFAULT_TRIGGERS = [
  { pattern: /burst|flooding|leak.*(pouring|gushing|everywhere)/i, safety: 'shut off the main water valve' },
  { pattern: /gas\s*(leak|smell)|smell.*gas/i, safety: 'leave the building and call 911 — this is a gas emergency' },
  { pattern: /no\s*heat|freezing|pipes.*freezing/i, safety: 'we can dispatch tonight if needed' },
  { pattern: /sewage|raw sewage|backing up/i, safety: 'stop running water in the house' },
  { pattern: /electrical\s*fire|sparks|smoke/i, safety: 'call 911 first — this may be a fire hazard' },
];

export function classifyEmergency(text: string, rules: Prisma.JsonValue): EmergencyDecision {
  const overrides =
    rules && typeof rules === 'object' && !Array.isArray(rules) && 'triggers' in rules
      ? ((rules as { triggers?: unknown }).triggers as { pattern: string; safety: string }[] | undefined)
      : undefined;

  const compiled = overrides
    ? overrides.map((r) => ({ pattern: new RegExp(r.pattern, 'i'), safety: r.safety }))
    : DEFAULT_TRIGGERS;

  for (const rule of compiled) {
    if (rule.pattern.test(text)) {
      return {
        isEmergency: true,
        protocol: 'transfer_now',
        safetyStep: rule.safety,
        reason: `matched trigger: ${rule.pattern}`,
      };
    }
  }
  return { isEmergency: false, protocol: 'standard_booking' };
}
