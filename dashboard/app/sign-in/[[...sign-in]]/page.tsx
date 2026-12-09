import { SignIn } from '@clerk/nextjs';

export default function Page() {
  return (
    <div className="min-h-screen grid place-items-center bg-paper p-4">
      <div className="text-center mb-6">
        <div className="display text-3xl font-extrabold text-slate-900">RingHand</div>
        <div className="text-muted text-sm">Your phone, always answered.</div>
      </div>
      <SignIn signUpUrl="/sign-up" fallbackRedirectUrl="/" />
    </div>
  );
}
