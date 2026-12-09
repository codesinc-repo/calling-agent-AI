'use client';
import { useAuth } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Sidebar } from '@/components/Sidebar';
import { api, setAuthTokenGetter } from '@/lib/api';

// This layout wraps everything except sign-in/sign-up and onboarding.
// Responsibilities:
//   1. Wire the Clerk token into the API client
//   2. Redirect to /onboarding if the tenant hasn't completed setup
//   3. Render the sidebar shell
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setAuthTokenGetter(() => getToken());
  }, [getToken]);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.replace('/sign-in');
      return;
    }
    // Confirm onboarding is complete; otherwise send them to the wizard.
    api
      .me()
      .then(({ tenant }) => {
        if (!tenant.onboardingCompleted) router.replace('/onboarding');
        else setChecked(true);
      })
      .catch(() => {
        // /auth/me failing usually means the backend isn't reachable — let the page render
        // its own ApiError banner rather than sitting on a blank screen.
        setChecked(true);
      });
  }, [isLoaded, isSignedIn, router]);

  if (!isLoaded || !isSignedIn || !checked) {
    return (
      <div className="min-h-screen grid place-items-center bg-canvas">
        <div className="flex items-center gap-3 text-ink-500 text-sm">
          <span className="w-2 h-2 rounded-full bg-ember animate-pulse-soft" />
          Loading command center…
        </div>
      </div>
    );
  }

  return (
    <div className="grid md:grid-cols-[248px_1fr] min-h-screen bg-canvas">
      <Sidebar />
      <main className="min-w-0">{children}</main>
    </div>
  );
}
