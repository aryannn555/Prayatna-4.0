'use client';

import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="bg-[#F5F6F8] text-[#0B1020] min-h-screen flex items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full bg-white rounded-[16px] border border-[#E6E8EE] p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[#E5484D]/10 text-[#E5484D] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>

          <div>
            <h1 className="text-xl font-bold text-[#0B1020]">System Error</h1>
            <p className="text-sm text-[#5B6478] mt-1.5">
              The application encountered a critical error. Please reload.
            </p>
          </div>

          <button
            onClick={() => reset()}
            className="w-full h-10 px-4 bg-[#4338CA] text-white rounded-[14px] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[#3730A3] transition-colors"
          >
            <RotateCw className="w-4 h-4" />
            Reload Portal
          </button>
        </div>
      </body>
    </html>
  );
}
