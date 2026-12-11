import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, Check, ImageUp, RotateCcw, X } from 'lucide-react';
import type { FoodCouponDoc } from '../../types/admin';

interface QrScannerModalProps {
  open: boolean;
  coupons: FoodCouponDoc[];
  onClose: () => void;
  onRedeemCoupon: (coupon: FoodCouponDoc) => Promise<void>;
}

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
    // not JSON
  }
  const match = trimmed.match(/IGN2-[A-Z0-9-]+/i);
  if (match) return match[0].toUpperCase();
  return trimmed.toUpperCase();
}

export function QrScannerModal({
  open,
  coupons,
  onClose,
  onRedeemCoupon,
}: QrScannerModalProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastScannedRef = useRef<string>('');

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [autoRedeem, setAutoRedeem] = useState(false);
  const [scannedRaw, setScannedRaw] = useState<string | null>(null);
  const [matchedCoupon, setMatchedCoupon] = useState<FoodCouponDoc | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<'neutral' | 'ok' | 'warn'>('neutral');
  const [busy, setBusy] = useState(false);

  const stopCamera = async () => {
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
  };

  const processDecodedText = async (decoded: string) => {
    const code = extractCouponCode(decoded);
    if (!code || code === lastScannedRef.current) return;
    lastScannedRef.current = code;
    setScannedRaw(code);

    const found = coupons.find((c) => c.couponCode.toUpperCase() === code);
    if (!found) {
      setMatchedCoupon(null);
      setStatusTone('warn');
      setStatusNote(`No matching coupon found for "${code}".`);
      return;
    }

    setMatchedCoupon(found);
    if (found.status === 'Redeemed') {
      setStatusTone('warn');
      setStatusNote(
        `Already redeemed by ${found.participantName}${found.redeemedAt ? ` at ${found.redeemedAt}` : ''}.`,
      );
      return;
    }

    if (autoRedeem) {
      setBusy(true);
      try {
        await onRedeemCoupon(found);
        setMatchedCoupon({ ...found, status: 'Redeemed', redeemedAt: 'Just now' });
        setStatusTone('ok');
        setStatusNote(`Redeemed ${found.couponCode} for ${found.participantName}.`);
      } finally {
        setBusy(false);
      }
    } else {
      setStatusTone('ok');
      setStatusNote(`Valid pass ready to redeem for ${found.participantName}.`);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    await stopCamera();
    try {
      const html5QrCode = new Html5Qrcode('ignite2-qr-reader');
      scannerRef.current = html5QrCode;
      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 220, height: 220 },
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
          ? 'Camera permission was denied. Allow camera access or scan from a QR photo below.'
          : 'Could not start live camera on this device. You can upload or capture a QR photo below.',
      );
    }
  };

  useEffect(() => {
    if (!open) {
      void stopCamera();
      lastScannedRef.current = '';
      setScannedRaw(null);
      setMatchedCoupon(null);
      setStatusNote(null);
      setCameraError(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void startCamera();
    }, 150);
    return () => {
      window.clearTimeout(timer);
      void stopCamera();
    };
  }, [open]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    lastScannedRef.current = '';
    try {
      await stopCamera();
      const tempScanner = new Html5Qrcode('ignite2-qr-file-temp');
      const decoded = await tempScanner.scanFile(file, false);
      tempScanner.clear();
      await processDecodedText(decoded);
    } catch {
      setStatusTone('warn');
      setStatusNote('No QR code was detected in that image. Try a clearer photo.');
    } finally {
      e.target.value = '';
    }
  };

  const handleManualConfirmRedeem = async () => {
    if (!matchedCoupon || matchedCoupon.status === 'Redeemed') return;
    setBusy(true);
    try {
      await onRedeemCoupon(matchedCoupon);
      setMatchedCoupon({ ...matchedCoupon, status: 'Redeemed', redeemedAt: 'Just now' });
      setStatusTone('ok');
      setStatusNote(`Redeemed ${matchedCoupon.couponCode} for ${matchedCoupon.participantName}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleScanNext = () => {
    lastScannedRef.current = '';
    setScannedRaw(null);
    setMatchedCoupon(null);
    setStatusNote(null);
    if (!cameraActive) {
      void startCamera();
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1A1715]/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 dark:bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-scanner-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-lg flex-col rounded-t-2xl border border-[rgba(26,23,21,0.12)] bg-white text-[#1A1715] sm:rounded-2xl dark:border-[rgba(245,241,235,0.12)] dark:bg-[#1E1A17] dark:text-[#F5F1EB]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#6B5E53]/25 sm:hidden" />

        <div className="flex items-center justify-between border-b border-[rgba(26,23,21,0.1)] px-5 py-4 dark:border-[rgba(245,241,235,0.1)]">
          <div>
            <h2 id="qr-scanner-title" className="font-display text-base font-semibold">
              Scan Food Coupon QR
            </h2>
            <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
              Point camera at finalist meal QR pass or upload a photo
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#6B5E53] hover:bg-[#F3EFEA] dark:text-[#A89B8E] dark:hover:bg-[#191614]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5 pb-safe">
          {/* Auto-Redeem Toggle */}
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[rgba(26,23,21,0.1)] bg-[#FAF8F5] px-4 py-2.5 text-xs dark:border-[rgba(245,241,235,0.1)] dark:bg-[#12100E]">
            <div>
              <span className="font-medium text-[#1A1715] dark:text-[#F5F1EB]">
                Auto-redeem on valid scan
              </span>
              <p className="text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                Immediately marks pass as redeemed without extra tap
              </p>
            </div>
            <input
              type="checkbox"
              checked={autoRedeem}
              onChange={(e) => setAutoRedeem(e.target.checked)}
              className="h-4 w-4 accent-[#231F1D] dark:accent-[#C49A7B]"
            />
          </label>

          {/* Live Camera Container */}
          <div className="overflow-hidden rounded-2xl border border-[rgba(26,23,21,0.12)] bg-[#1A1715] dark:border-[rgba(245,241,235,0.12)]">
            <div id="ignite2-qr-reader" className="min-h-[240px] w-full" />
            <div id="ignite2-qr-file-temp" className="hidden" />
          </div>

          {cameraError && (
            <div className="rounded-xl border border-[#A62626]/25 bg-[#A62626]/8 px-4 py-3 text-xs text-[#A62626] dark:border-[#C94A4A]/30 dark:text-[#C94A4A]">
              {cameraError}
            </div>
          )}

          {/* Camera & Photo Controls */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void startCamera()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3 text-xs font-medium text-[#1A1715] hover:bg-[#F3EFEA] dark:border-[rgba(245,241,235,0.14)] dark:bg-[#191614] dark:text-[#F5F1EB]"
            >
              <Camera className="h-4 w-4" />
              <span>{cameraActive ? 'Restart Camera' : 'Start Camera'}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3 text-xs font-medium text-[#1A1715] hover:bg-[#F3EFEA] dark:border-[rgba(245,241,235,0.14)] dark:bg-[#191614] dark:text-[#F5F1EB]"
            >
              <ImageUp className="h-4 w-4" />
              <span>Scan QR Photo</span>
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

          {/* Decoded Result Panel */}
          {scannedRaw && (
            <div className="rounded-2xl border border-[rgba(26,23,21,0.12)] bg-[#FAF8F5] p-4 dark:border-[rgba(245,241,235,0.12)] dark:bg-[#12100E]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-xs font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                  {scannedRaw}
                </span>
                <button
                  type="button"
                  onClick={handleScanNext}
                  className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-[#7C5A43] hover:underline dark:text-[#C49A7B]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Scan Next</span>
                </button>
              </div>

              {statusNote && (
                <p
                  className={`mt-2 text-xs font-medium ${
                    statusTone === 'warn'
                      ? 'text-[#A62626] dark:text-[#C94A4A]'
                      : statusTone === 'ok'
                        ? 'text-[#3B6249] dark:text-[#6FA684]'
                        : 'text-[#6B5E53] dark:text-[#A89B8E]'
                  }`}
                >
                  {statusNote}
                </p>
              )}

              {matchedCoupon && (
                <div className="mt-3 space-y-1.5 border-t border-[rgba(26,23,21,0.08)] pt-3 text-xs dark:border-[rgba(245,241,235,0.08)]">
                  <div className="flex justify-between">
                    <span className="text-[#6B5E53] dark:text-[#A89B8E]">Participant</span>
                    <span className="font-medium">{matchedCoupon.participantName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B5E53] dark:text-[#A89B8E]">Team</span>
                    <span className="font-medium">{matchedCoupon.teamName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6B5E53] dark:text-[#A89B8E]">Meal &amp; Diet</span>
                    <span className="font-medium">
                      {matchedCoupon.dietType} · {matchedCoupon.counterLocation}
                    </span>
                  </div>

                  {matchedCoupon.status === 'Available' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleManualConfirmRedeem}
                      className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#231F1D] px-4 text-xs font-medium text-white hover:bg-[#3A322E] disabled:opacity-60 dark:bg-[#F5F1EB] dark:text-[#161311]"
                    >
                      <Check className="h-4 w-4" />
                      <span>{busy ? 'Redeeming...' : 'Confirm & Redeem Pass'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
