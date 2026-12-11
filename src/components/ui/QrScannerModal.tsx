import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ImageUp,
  Keyboard,
  RefreshCw,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import type { FoodCouponDoc } from '../../types/admin';

interface QrScannerModalProps {
  open: boolean;
  coupons: FoodCouponDoc[];
  onClose: () => void;
  onRedeemCoupon: (coupon: FoodCouponDoc) => Promise<void>;
}

type ScanOutcome =
  | {
      kind: 'redeemed';
      code: string;
      coupon: FoodCouponDoc;
    }
  | {
      kind: 'already-redeemed';
      code: string;
      coupon: FoodCouponDoc;
    }
  | {
      kind: 'invalid';
      code: string;
      reason: string;
    };

function extractCouponCode(rawText: string): string {
  const trimmed = rawText.trim();
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object') {
      const candidate =
        parsed.couponCode || parsed.code || parsed.coupon || parsed.id || '';
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim().toUpperCase();
      }
    }
  } catch {
    // plain text QR payload
  }
  const match = trimmed.match(/IGN2-[A-Z0-9-]+/i);
  if (match) return match[0].toUpperCase();
  return trimmed.toUpperCase();
}

function playFeedbackTone(kind: 'ok' | 'warn') {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(kind === 'ok' ? 75 : [70, 50, 70]);
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'ok') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(990, now + 0.08);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.24);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.setValueAtTime(240, now + 0.12);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.3);
    }
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 400);
  } catch {
    // audio feedback is optional
  }
}

const AUTO_RESET_MS: Record<ScanOutcome['kind'], number> = {
  redeemed: 2200,
  'already-redeemed': 2800,
  invalid: 2400,
};

export function QrScannerModal({
  open,
  coupons,
  onClose,
  onRedeemCoupon,
}: QrScannerModalProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const couponsRef = useRef<FoodCouponDoc[]>(coupons);
  const onRedeemRef = useRef(onRedeemCoupon);
  const processingLockRef = useRef(false);
  const resetTimerRef = useRef<number | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [sessionCount, setSessionCount] = useState(0);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [countdownMs, setCountdownMs] = useState(0);

  useEffect(() => {
    couponsRef.current = coupons;
  }, [coupons]);

  useEffect(() => {
    onRedeemRef.current = onRedeemCoupon;
  }, [onRedeemCoupon]);

  const clearAutoResetTimer = useCallback(() => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }, []);

  const readyForNextScan = useCallback(() => {
    clearAutoResetTimer();
    setOutcome(null);
    setCountdownMs(0);
    // Small cooldown so the same QR still held in front of lens doesn't immediately re-trigger
    window.setTimeout(() => {
      processingLockRef.current = false;
    }, 350);
  }, [clearAutoResetTimer]);

  const scheduleAutoReset = useCallback(
    (kind: ScanOutcome['kind']) => {
      clearAutoResetTimer();
      const duration = AUTO_RESET_MS[kind];
      setCountdownMs(duration);
      resetTimerRef.current = window.setTimeout(() => {
        readyForNextScan();
      }, duration);
    },
    [clearAutoResetTimer, readyForNextScan],
  );

  const stopCamera = useCallback(async () => {
    const inst = scannerRef.current;
    if (!inst) return;
    try {
      if (inst.isScanning) {
        await inst.stop();
      }
    } catch {
      // ignore stop errors
    }
    try {
      inst.clear();
    } catch {
      // ignore clear errors
    }
    scannerRef.current = null;
    setCameraActive(false);
  }, []);

  const processDecodedText = useCallback(
    async (decoded: string) => {
      if (processingLockRef.current) return;
      const code = extractCouponCode(decoded);
      if (!code) return;

      processingLockRef.current = true;
      const found = couponsRef.current.find((c) => c.couponCode.toUpperCase() === code);

      if (!found) {
        playFeedbackTone('warn');
        setOutcome({
          kind: 'invalid',
          code,
          reason: 'This QR code does not match any issued IGNITE 2.0 food pass.',
        });
        scheduleAutoReset('invalid');
        return;
      }

      if (found.status === 'Redeemed') {
        playFeedbackTone('warn');
        setOutcome({
          kind: 'already-redeemed',
          code,
          coupon: found,
        });
        scheduleAutoReset('already-redeemed');
        return;
      }

      try {
        await onRedeemRef.current(found);
        playFeedbackTone('ok');
        setSessionCount((prev) => prev + 1);
        setOutcome({
          kind: 'redeemed',
          code,
          coupon: { ...found, status: 'Redeemed', redeemedAt: 'Just now' },
        });
        scheduleAutoReset('redeemed');
      } catch {
        playFeedbackTone('warn');
        setOutcome({
          kind: 'invalid',
          code,
          reason: 'Could not save redemption right now. Please try scanning again.',
        });
        scheduleAutoReset('invalid');
      }
    },
    [scheduleAutoReset],
  );

  const startCamera = useCallback(
    async (mode: 'environment' | 'user' = facingMode) => {
      setCameraError(null);
      setCameraStarting(true);
      await stopCamera();
      try {
        const html5QrCode = new Html5Qrcode('ignite2-qr-reader');
        scannerRef.current = html5QrCode;
        await html5QrCode.start(
          { facingMode: mode },
          {
            fps: 12,
            qrbox: (viewfinderWidth, viewfinderHeight) => {
              const edge = Math.min(viewfinderWidth, viewfinderHeight);
              const size = Math.max(200, Math.min(300, Math.floor(edge * 0.68)));
              return { width: size, height: size };
            },
          },
          (decodedText) => {
            void processDecodedText(decodedText);
          },
          () => {
            // ignore per-frame decode misses
          },
        );
        setCameraActive(true);
      } catch (err) {
        setCameraActive(false);
        const msg = err instanceof Error ? err.message : 'Camera access unavailable.';
        setCameraError(
          msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')
            ? 'Camera permission was denied. Allow camera access in your browser, or use Photo Scan / Type Code below.'
            : 'Live camera could not start on this device. Use Photo Scan or Type Code below.',
        );
      } finally {
        setCameraStarting(false);
      }
    },
    [facingMode, processDecodedText, stopCamera],
  );

  // Lock body scroll and manage camera lifecycle when modal opens/closes
  useEffect(() => {
    if (!open) {
      clearAutoResetTimer();
      void stopCamera();
      processingLockRef.current = false;
      setOutcome(null);
      setCameraError(null);
      setManualOpen(false);
      setManualCode('');
      setSessionCount(0);
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      void startCamera(facingMode);
    }, 120);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(timer);
      clearAutoResetTimer();
      void stopCamera();
    };
  }, [open]);

  const handleFlipCamera = async () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    await startCamera(nextMode);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    processingLockRef.current = false;
    try {
      const tempScanner = new Html5Qrcode('ignite2-qr-file-temp');
      const decoded = await tempScanner.scanFile(file, false);
      tempScanner.clear();
      await processDecodedText(decoded);
    } catch {
      playFeedbackTone('warn');
      processingLockRef.current = true;
      setOutcome({
        kind: 'invalid',
        code: 'Unreadable Image',
        reason: 'No QR code was detected in that photo. Try a clearer close-up.',
      });
      scheduleAutoReset('invalid');
    } finally {
      e.target.value = '';
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = manualCode.trim();
    if (!raw) return;
    setManualOpen(false);
    setManualCode('');
    processingLockRef.current = false;
    await processDecodedText(raw);
  };

  if (!open) return null;

  const redeemedTotal = coupons.filter((c) => c.status === 'Redeemed').length;

  return (
    <div
      className="fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#0D0B0A] text-[#F5F1EB]"
      role="dialog"
      aria-modal="true"
      aria-label="Full-screen QR coupon scanner"
    >
      {/* Full-Bleed Live Camera Feed */}
      <div className="relative h-full w-full">
        <div id="ignite2-qr-reader" className="h-full w-full" />
        <div id="ignite2-qr-file-temp" className="hidden" />

        {/* Subtle Top & Bottom Contrast Scrims */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/80 via-black/45 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/85 via-black/50 to-transparent" />

        {/* Top Bar Overlay */}
        <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold tracking-tight text-white">
              Food Pass QR Scanner
            </p>
            <p className="mt-0.5 font-mono-num text-xs text-white/75">
              {redeemedTotal}/{coupons.length} redeemed · {sessionCount} scanned this session
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR scanner"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-black/50 px-3 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-black/75 whitespace-nowrap"
          >
            <X className="h-4 w-4" />
            <span className="hidden sm:inline">Exit Scanner</span>
          </button>
        </div>

        {/* Center Viewfinder Frame (shown while actively scanning and no result overlay is up) */}
        {!outcome && !cameraError && (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6">
            <div className="relative h-60 w-60 sm:h-72 sm:w-72">
              {/* Crisp Editorial Corner Brackets */}
              <span className="absolute top-0 left-0 h-9 w-9 rounded-tl-2xl border-t-[3px] border-l-[3px] border-white" />
              <span className="absolute top-0 right-0 h-9 w-9 rounded-tr-2xl border-t-[3px] border-r-[3px] border-white" />
              <span className="absolute bottom-0 left-0 h-9 w-9 rounded-bl-2xl border-b-[3px] border-l-[3px] border-white" />
              <span className="absolute right-0 bottom-0 h-9 w-9 rounded-br-2xl border-r-[3px] border-b-[3px] border-white" />

              {/* Subtle Laser Scan Line */}
              {cameraActive && (
                <div className="animate-qr-scan absolute inset-x-4 top-4 h-0.5 rounded-full bg-[#C94A4A] shadow-[0_0_12px_rgba(201,74,74,0.85)]" />
              )}
            </div>

            <p className="mt-6 rounded-lg bg-black/55 px-3.5 py-1.5 text-center text-xs font-medium text-white/90 backdrop-blur-sm">
              {cameraStarting
                ? 'Starting camera...'
                : 'Point camera at participant QR pass — auto-redeems instantly'}
            </p>
          </div>
        )}

        {/* Camera Error Fallback State */}
        {cameraError && !outcome && (
          <div className="absolute inset-0 z-10 flex items-center justify-center px-6">
            <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#1A1715]/95 p-6 text-center backdrop-blur-md">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#A62626]/20 text-[#E06B6B]">
                <Camera className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-white">
                Camera Unavailable
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-white/75">{cameraError}</p>
              <button
                type="button"
                onClick={() => void startCamera(facingMode)}
                className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs font-semibold text-[#161311] transition-colors hover:bg-[#E5DDD3]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Retry Camera</span>
              </button>
            </div>
          </div>
        )}

        {/* Bottom Controls Overlay */}
        {!outcome && (
          <div className="pb-safe absolute inset-x-0 bottom-0 z-20 px-4 pb-5 sm:px-6 sm:pb-6">
            <div className="mx-auto flex max-w-md items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleFlipCamera()}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/20 bg-black/55 px-3 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-black/80 whitespace-nowrap"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Flip Camera</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/20 bg-black/55 px-3 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-black/80 whitespace-nowrap"
              >
                <ImageUp className="h-4 w-4" />
                <span>Photo QR</span>
              </button>
              <button
                type="button"
                onClick={() => setManualOpen(true)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/20 bg-black/55 px-3 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-black/80 whitespace-nowrap"
              >
                <Keyboard className="h-4 w-4" />
                <span>Type Code</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>
          </div>
        )}

        {/* Manual Code Input Drawer Overlay */}
        {manualOpen && !outcome && (
          <div
            className="absolute inset-0 z-30 flex items-end justify-center bg-black/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
            onClick={() => setManualOpen(false)}
          >
            <form
              onSubmit={handleManualSubmit}
              onClick={(e) => e.stopPropagation()}
              className="pb-safe w-full max-w-md rounded-t-2xl border border-white/15 bg-[#1E1A17] p-5 text-[#F5F1EB] sm:rounded-2xl sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-semibold">Enter Coupon Code</h3>
                <button
                  type="button"
                  onClick={() => setManualOpen(false)}
                  aria-label="Close manual entry"
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-white/70 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-white/65">
                Type a food pass code if the QR is damaged or unreadable.
              </p>
              <input
                type="text"
                autoFocus
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="e.g. IGN2-001-M1-LNC"
                className="font-mono-num mt-4 min-h-[48px] w-full rounded-xl border border-white/20 bg-[#12100E] px-3.5 text-sm text-white placeholder:text-white/40 focus:border-[#C49A7B] focus:outline-none"
              />
              <button
                type="submit"
                className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#F5F1EB] px-4 text-sm font-semibold text-[#161311] transition-colors hover:bg-[#E5DDD3]"
              >
                Verify &amp; Redeem
              </button>
            </form>
          </div>
        )}

        {/* FULL-SCREEN SCAN RESULT OVERLAY (Auto-resets for continuous next scan) */}
        {outcome && (
          <div
            onClick={readyForNextScan}
            className={`absolute inset-0 z-40 flex flex-col items-center justify-between px-6 py-10 text-center text-white transition-opacity ${
              outcome.kind === 'redeemed'
                ? 'bg-[#1D4B33]/96'
                : outcome.kind === 'already-redeemed'
                  ? 'bg-[#8A1F1F]/96'
                  : 'bg-[#1F1B18]/96'
            }`}
          >
            {/* Top Status Label */}
            <div className="flex w-full max-w-md items-center justify-between">
              <span className="font-mono-num text-xs text-white/80">{outcome.code}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-white/25 px-3 text-xs font-medium text-white hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
                <span>Exit</span>
              </button>
            </div>

            {/* Center Hero Result */}
            <div className="my-auto flex w-full max-w-md flex-col items-center">
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white/15">
                {outcome.kind === 'redeemed' ? (
                  <CheckCircle2 className="h-14 w-14 text-white" />
                ) : outcome.kind === 'already-redeemed' ? (
                  <AlertTriangle className="h-14 w-14 text-white" />
                ) : (
                  <XCircle className="h-14 w-14 text-white" />
                )}
              </div>

              <h2 className="mt-6 font-display text-4xl font-bold tracking-tight sm:text-5xl">
                {outcome.kind === 'redeemed'
                  ? 'REDEEMED'
                  : outcome.kind === 'already-redeemed'
                    ? 'ALREADY USED'
                    : 'INVALID PASS'}
              </h2>

              {outcome.kind === 'invalid' ? (
                <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/85">
                  {outcome.reason}
                </p>
              ) : (
                <div className="mt-6 w-full rounded-2xl border border-white/20 bg-black/20 p-5 text-left backdrop-blur-xs">
                  <p className="font-display text-xl font-semibold text-white">
                    {outcome.coupon.participantName}
                  </p>
                  <p className="mt-0.5 text-sm text-white/80">
                    {outcome.coupon.teamName} · {outcome.coupon.teamId}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 text-sm">
                    <span className="font-semibold text-white">
                      {outcome.coupon.dietType} Meal
                    </span>
                    <span className="text-xs text-white/80">
                      {outcome.coupon.counterLocation}
                    </span>
                  </div>
                  {outcome.kind === 'already-redeemed' && outcome.coupon.redeemedAt && (
                    <p className="mt-2 font-mono-num text-xs text-white/85">
                      Previously redeemed at {outcome.coupon.redeemedAt}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Auto-Ready Indicator & Immediate Next Scan CTA */}
            <div className="pb-safe w-full max-w-md space-y-3">
              <p className="font-mono-num text-xs text-white/80">
                Automatically ready for next scan in {(countdownMs / 1000).toFixed(1)}s — or tap anywhere
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  readyForNextScan();
                }}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-[#161311] transition-colors hover:bg-[#F3EFEA]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Ready for Next Scan Now</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
