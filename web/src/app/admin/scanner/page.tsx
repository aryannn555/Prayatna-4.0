'use client';

import React, {
  Suspense,
  useState,
  useEffect,
  useRef,
  useCallback,
} from 'react';
import { useSearchParams } from 'next/navigation';
import { AdminHeader } from '@/components/AdminHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/ToastProvider';
import {
  getMealSlotsWithCounts,
  scanMealQr,
  scanRestingQr,
  type MealSlotWithCount,
  type MealScanResult,
  type RestingScanResult,
} from '@/lib/actions/passes';
import {
  Camera,
  CameraOff,
  Utensils,
  BedDouble,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  LogOut,
  RotateCcw,
} from 'lucide-react';

type ScannerMode = 'meal' | 'resting';

function VolunteerScannerContent() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const initialMode =
    searchParams.get('mode') === 'resting' ? 'resting' : 'meal';
  const [mode, setMode] = useState<ScannerMode>(initialMode);
  const [slots, setSlots] = useState<MealSlotWithCount[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [cameraActive, setCameraActive] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [processing, setProcessing] = useState(false);

  const [lastPayload, setLastPayload] = useState<string>('');
  const [mealResult, setMealResult] = useState<MealScanResult | null>(null);
  const [restingResult, setRestingResult] = useState<RestingScanResult | null>(
    null
  );

  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);
  const startingRef = useRef(false);
  const mountedRef = useRef(true);
  const processingRef = useRef(false);
  const modeRef = useRef<ScannerMode>(mode);
  const slotIdRef = useRef<string>(selectedSlotId);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    slotIdRef.current = selectedSlotId;
  }, [selectedSlotId]);

  useEffect(() => {
    getMealSlotsWithCounts()
      .then((data) => {
        const enabled = data.filter((s) => s.is_enabled);
        setSlots(enabled);
        if (enabled.length > 0) {
          setSelectedSlotId(enabled[0].id);
        }
      })
      .catch((err) => {
        showToast(
          err instanceof Error ? err.message : 'Failed to load meal slots',
          'error'
        );
      });
  }, [showToast]);

  const stopCamera = useCallback(async () => {
    if (scannerRef.current) {
      const instance = scannerRef.current;
      scannerRef.current = null;
      try {
        await instance.stop();
      } catch {
        // Ignore AbortError or stop errors if already stopped
      }
      try {
        instance.clear();
      } catch {
        // Ignore clear errors
      }
    }
    if (mountedRef.current) {
      setCameraActive(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (
        event.reason &&
        typeof event.reason === 'object' &&
        'name' in event.reason &&
        (event.reason as { name?: string }).name === 'AbortError'
      ) {
        event.preventDefault();
      }
    };
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      mountedRef.current = false;
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
      void stopCamera();
    };
  }, [stopCamera]);

  const handleDecodedPayload = useCallback(
    async (payload: string) => {
      if (processingRef.current) return;
      processingRef.current = true;
      setProcessing(true);
      setLastPayload(payload);
      setMealResult(null);
      setRestingResult(null);

      try {
        if (modeRef.current === 'meal') {
          if (!slotIdRef.current) {
            setMealResult({
              status: 'error',
              message: 'Select an active meal slot first.',
            });
            return;
          }
          const res = await scanMealQr({
            qrPayload: payload,
            mealSlotId: slotIdRef.current,
          });
          setMealResult(res);
        } else {
          const res = await scanRestingQr({
            qrPayload: payload,
            action: 'scan',
          });
          setRestingResult(res);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Scan failed';
        if (modeRef.current === 'meal') {
          setMealResult({ status: 'error', message: msg });
        } else {
          setRestingResult({ status: 'error', message: msg });
        }
      } finally {
        setProcessing(false);
      }
    },
    []
  );

  async function startCamera() {
    if (cameraActive || startingRef.current) return;
    startingRef.current = true;
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      if (!mountedRef.current) return;

      const qr = new Html5Qrcode('qr-reader-region');
      scannerRef.current = qr;
      processingRef.current = false;
      setMealResult(null);
      setRestingResult(null);

      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          void handleDecodedPayload(decodedText);
        },
        () => {
          // Per-frame decode misses are expected
        }
      );

      if (!mountedRef.current) {
        await qr.stop().catch(() => {});
        return;
      }
      setCameraActive(true);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      showToast(
        err instanceof Error
          ? err.message
          : 'Unable to access camera. Check browser permissions.',
        'error'
      );
    } finally {
      startingRef.current = false;
    }
  }

  function resetForNextScan() {
    processingRef.current = false;
    setMealResult(null);
    setRestingResult(null);
    setManualInput('');
  }

  async function handleRestingCheckout() {
    if (!lastPayload) return;
    try {
      setProcessing(true);
      const res = await scanRestingQr({
        qrPayload: lastPayload,
        action: 'checkout',
      });
      setRestingResult(res);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Checkout failed',
        'error'
      );
    } finally {
      setProcessing(false);
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualInput.trim()) return;
    processingRef.current = false;
    await handleDecodedPayload(manualInput.trim());
  }

  return (
    <div className="max-w-3xl mx-auto">
      <AdminHeader
        title="Volunteer QR Scanner"
        subtitle="Scan participant Driver Pass QRs for Meal Counter redemption or Resting Room entry/exit."
      />

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <button
          type="button"
          onClick={() => {
            setMode('meal');
            resetForNextScan();
          }}
          className={`flex items-center justify-center gap-2.5 rounded-xl border p-4 font-semibold text-sm transition-all ${
            mode === 'meal'
              ? 'bg-accent text-white border-accent shadow-sm'
              : 'bg-surface text-ink border-line hover:bg-[#F8F9FB]'
          }`}
        >
          <Utensils className="w-4 h-4" />
          Meal Counter
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('resting');
            resetForNextScan();
          }}
          className={`flex items-center justify-center gap-2.5 rounded-xl border p-4 font-semibold text-sm transition-all ${
            mode === 'resting'
              ? 'bg-accent text-white border-accent shadow-sm'
              : 'bg-surface text-ink border-line hover:bg-[#F8F9FB]'
          }`}
        >
          <BedDouble className="w-4 h-4" />
          Resting Room
        </button>
      </div>

      {/* Meal Slot Picker */}
      {mode === 'meal' && (
        <Card className="p-4 mb-5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-muted mb-2">
            Active Meal Slot
          </label>
          {slots.length === 0 ? (
            <p className="text-sm text-danger">
              No meal slots are enabled. Enable a slot under Meal Passes first.
            </p>
          ) : (
            <select
              value={selectedSlotId}
              onChange={(e) => {
                setSelectedSlotId(e.target.value);
                resetForNextScan();
              }}
              className="w-full h-11 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-accent/30"
            >
              {slots.map((slot) => (
                <option key={slot.id} value={slot.id}>
                  Day {slot.day} · {slot.label} ({slot.claim_count} claimed)
                </option>
              ))}
            </select>
          )}
        </Card>
      )}

      {/* Camera Scanner Card */}
      <Card className="p-5 mb-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-accent" />
            <h3 className="font-semibold text-ink">Camera Scanner</h3>
            {cameraActive && <Badge variant="live">Live</Badge>}
          </div>

          {cameraActive ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={stopCamera}
              className="gap-1.5"
            >
              <CameraOff className="w-4 h-4" />
              Stop Camera
            </Button>
          ) : (
            <Button size="sm" onClick={startCamera} className="gap-1.5">
              <Camera className="w-4 h-4" />
              Start Camera
            </Button>
          )}
        </div>

        <div className="relative w-full min-h-[260px] rounded-xl overflow-hidden bg-[#0E1016] flex items-center justify-center">
          <div id="qr-reader-region" className="w-full" />
          {!cameraActive && (
            <p className="pointer-events-none absolute inset-0 flex items-center justify-center px-4 text-center text-xs text-white/60">
              Tap &quot;Start Camera&quot; to scan participant QR codes
            </p>
          )}
        </div>

        {/* Scan Result Banner */}
        {mealResult && (
          <div
            className={`mt-4 rounded-xl border p-4 ${
              mealResult.status === 'approved'
                ? 'bg-success-soft border-[#BEE7D1] text-success'
                : 'bg-danger-soft border-[#F9C3C5] text-danger'
            }`}
          >
            <div className="flex items-start gap-3">
              {mealResult.status === 'approved' ? (
                <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-6 h-6 shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p className="font-bold text-base">{mealResult.message}</p>
                {mealResult.participantName && (
                  <p className="text-sm mt-1 font-medium text-ink">
                    {mealResult.participantName}
                    {mealResult.teamName ? ` · ${mealResult.teamName}` : ''}
                  </p>
                )}
                {mealResult.slotLabel && (
                  <p className="text-xs mt-0.5 text-muted">
                    {mealResult.slotLabel}
                  </p>
                )}
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={resetForNextScan}
                className="gap-1.5 shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Next Scan
              </Button>
            </div>
          </div>
        )}

        {restingResult && (
          <div
            className={`mt-4 rounded-xl border p-4 ${
              restingResult.status === 'admitted' ||
              restingResult.status === 'checked_out'
                ? 'bg-success-soft border-[#BEE7D1] text-success'
                : restingResult.status === 'already_inside'
                ? 'bg-warning-soft border-[#FDE29F] text-warning'
                : 'bg-danger-soft border-[#F9C3C5] text-danger'
            }`}
          >
            <div className="flex items-start gap-3">
              {restingResult.status === 'admitted' ||
              restingResult.status === 'checked_out' ? (
                <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5" />
              ) : restingResult.status === 'already_inside' ? (
                <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-6 h-6 shrink-0 mt-0.5" />
              )}

              <div className="flex-1">
                <p className="font-bold text-base">{restingResult.message}</p>
                {restingResult.participantName && (
                  <p className="text-sm mt-1 font-medium text-ink">
                    {restingResult.participantName}
                    {restingResult.teamName
                      ? ` · ${restingResult.teamName}`
                      : ''}
                    {restingResult.teamRoom
                      ? ` (${restingResult.teamRoom})`
                      : ''}
                  </p>
                )}
                {typeof restingResult.activeCount === 'number' &&
                  typeof restingResult.maxResting === 'number' && (
                    <p className="text-xs mt-1 text-muted">
                      Team resting slots: {restingResult.activeCount} /{' '}
                      {restingResult.maxResting} used (Team size:{' '}
                      {restingResult.teamSize})
                    </p>
                  )}
                {restingResult.restingMembers &&
                  restingResult.restingMembers.length > 0 && (
                    <p className="text-xs mt-1 text-muted">
                      Currently resting:{' '}
                      {restingResult.restingMembers.join(', ')}
                    </p>
                  )}

                {restingResult.status === 'already_inside' && (
                  <div className="mt-3">
                    <Button
                      size="sm"
                      disabled={processing}
                      onClick={handleRestingCheckout}
                      className="gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Check Out & Free Slot
                    </Button>
                  </div>
                )}
              </div>

              <Button
                size="sm"
                variant="secondary"
                onClick={resetForNextScan}
                className="gap-1.5 shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Next Scan
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Manual UUID / Payload Fallback */}
      <Card className="p-4">
        <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
          <Input
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="Manual fallback: paste participant UUID or QR JSON..."
            className="flex-1"
          />
          <Button type="submit" variant="secondary" disabled={processing}>
            {processing ? 'Checking...' : 'Verify'}
          </Button>
        </form>
      </Card>
    </div>
  );
}

export default function VolunteerScannerPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-3xl mx-auto p-6 text-sm text-muted">
          Loading QR scanner...
        </div>
      }
    >
      <VolunteerScannerContent />
    </Suspense>
  );
}
