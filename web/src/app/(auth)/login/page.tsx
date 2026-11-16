'use client';

import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { loginWithCredentials } from '@/lib/actions/auth';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ShieldCheck, AlertCircle } from 'lucide-react';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get('redirect');
  const errorParam = searchParams.get('error');

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    errorParam === 'unauthorized_admin'
      ? 'Your account does not have Admin access.'
      : errorParam === 'unauthorized_judge'
      ? 'Your account does not have Judge access.'
      : null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
      const result = await loginWithCredentials({ identifier, password });

      if (result.error || !result.redirectUrl) {
        setErrorMessage(result.error || 'Login failed. Please check your credentials.');
        setLoading(false);
        return;
      }

      const destination =
        result.redirectUrl === '/judge/change-password'
          ? '/judge/change-password'
          : redirectPath || result.redirectUrl;

      router.push(destination);
      router.refresh();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'An unexpected error occurred.'
      );
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-hero bg-accent text-white shadow-md mb-2">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">
            PRAYATNA 4.0
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Admin & Judge Portal
          </h1>
          <p className="text-sm text-muted">
            Sign in with your admin credentials or your assigned judge ID.
          </p>
        </div>

        {/* Card */}
        <Card className="p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMessage && (
              <div className="p-3 rounded-small bg-danger/10 border border-danger/20 flex items-start gap-2.5 text-danger text-sm">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <Input
              label="Email or Judge Code"
              placeholder="admin@prayatna.acm.org or J-03"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
              autoFocus
            />

            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <Button
              type="submit"
              className="w-full mt-2"
              loading={loading}
              size="lg"
            >
              Sign In
            </Button>
          </form>
        </Card>

        {/* Footer info */}
        <p className="text-center text-xs text-muted">
          AITR ACM Student Chapter — Hackathon Ops System
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-bg flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-accent border-t-transparent animate-spin" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
