'use client';

import React, { useEffect, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { AlertTriangle, RotateCw, Copy, Check } from 'lucide-react';
import { captureWebException } from '@/lib/sentry';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    captureWebException(error);
  }, [error]);

  const handleCopy = async () => {
    const report = `--- PRAYATNA WEB ERROR REPORT ---
Time: ${new Date().toISOString()}
Error: ${error.message}
Digest: ${error.digest || 'N/A'}
Stack: ${error.stack?.split('\n').slice(0, 5).join('\n')}
---------------------------------`;

    await navigator.clipboard.writeText(report);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6">
      <Card className="max-w-md w-full p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-danger/10 text-danger flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>

        <div>
          <span className="text-xs font-semibold text-accent uppercase tracking-wider block">
            Application Error
          </span>
          <h2 className="text-xl font-bold text-ink mt-1">Something went wrong</h2>
          <p className="text-sm text-muted mt-1.5">
            An unexpected error occurred while processing this page.
          </p>
        </div>

        <div className="p-3 bg-bg rounded-small border border-line text-left text-xs font-mono text-muted overflow-x-auto max-h-28">
          {error.message || 'Unknown application error'}
        </div>

        <div className="flex gap-2.5 pt-2">
          <Button variant="primary" className="flex-1" onClick={reset}>
            <RotateCw className="w-4 h-4 mr-1.5" />
            Try Again
          </Button>

          <Button variant="secondary" onClick={handleCopy}>
            {copied ? (
              <Check className="w-4 h-4 mr-1 text-success" />
            ) : (
              <Copy className="w-4 h-4 mr-1" />
            )}
            {copied ? 'Copied' : 'Report'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
