'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ShieldCheck, KeyRound, Check, X, AlertCircle } from 'lucide-react';

const COMMON_STARTING_PASSWORDS = [
  'prayatna',
  'prayatna2026',
  'prayatna2026!',
];

export default function JudgeChangePasswordPage() {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Validation rules
  const hasMinLength = newPassword.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);
  const isDifferent = !COMMON_STARTING_PASSWORDS.includes(
    newPassword.trim().toLowerCase()
  );
  const passwordsMatch =
    newPassword.length > 0 && newPassword === confirmPassword;

  const isValid =
    hasMinLength && hasLetter && hasNumber && isDifferent && passwordsMatch;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;

    setErrorMsg(null);
    setLoading(true);

    try {
      const supabase = createClient();

      // 1. Update Auth password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        throw updateError;
      }

      // 2. Call RPC to clear must_change_password in profiles and app_metadata
      const { error: rpcError } = await supabase.rpc('complete_password_change');
      if (rpcError) {
        throw rpcError;
      }

      // 3. Refresh user session so JWT app_metadata reflects must_change_password: false
      await supabase.auth.refreshSession();

      router.push('/judge');
      router.refresh();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to update password.'
      );
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-hero bg-accent text-white shadow-md mb-2">
            <KeyRound className="w-6 h-6" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">
            FIRST-TIME LOGIN
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Set Your Personal Password
          </h1>
          <p className="text-sm text-muted">
            For security, please create a new password before accessing your judging dashboard.
          </p>
        </div>

        <Card className="p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-small bg-danger/10 border border-danger/20 flex items-start gap-2.5 text-danger text-sm">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <Input
              label="New Password"
              type="password"
              placeholder="••••••••"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              autoFocus
            />

            <Input
              label="Confirm New Password"
              type="password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />

            {/* Checklist */}
            <div className="p-3 bg-bg border border-line rounded-small space-y-1.5 text-xs">
              <div
                className={`flex items-center gap-2 ${
                  hasMinLength ? 'text-success font-medium' : 'text-muted'
                }`}
              >
                {hasMinLength ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <X className="w-3.5 h-3.5" />
                )}
                <span>At least 8 characters</span>
              </div>

              <div
                className={`flex items-center gap-2 ${
                  hasLetter ? 'text-success font-medium' : 'text-muted'
                }`}
              >
                {hasLetter ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <X className="w-3.5 h-3.5" />
                )}
                <span>At least one letter (a-z, A-Z)</span>
              </div>

              <div
                className={`flex items-center gap-2 ${
                  hasNumber ? 'text-success font-medium' : 'text-muted'
                }`}
              >
                {hasNumber ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <X className="w-3.5 h-3.5" />
                )}
                <span>At least one number (0-9)</span>
              </div>

              <div
                className={`flex items-center gap-2 ${
                  passwordsMatch ? 'text-success font-medium' : 'text-muted'
                }`}
              >
                {passwordsMatch ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <X className="w-3.5 h-3.5" />
                )}
                <span>Passwords match</span>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full mt-2"
              loading={loading}
              disabled={!isValid}
              size="lg"
            >
              Save Password & Continue
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
