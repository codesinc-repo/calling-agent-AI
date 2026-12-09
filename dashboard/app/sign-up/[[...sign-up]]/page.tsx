import { SignUp } from '@clerk/nextjs';

export default function Page() {
  return (
    <div className="min-h-screen grid place-items-center bg-paper p-4">
      <div className="text-center mb-6">
        <div className="display text-3xl font-extrabold text-slate-900">RingHand</div>
        <div className="text-muted text-sm">Get your phone answered 24/7 by an AI receptionist.</div>
      </div>
      <SignUp signInUrl="/sign-in" fallbackRedirectUrl="/onboarding" />
    </div>
  );
}
