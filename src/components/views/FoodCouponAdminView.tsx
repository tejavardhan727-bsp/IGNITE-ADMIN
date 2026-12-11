import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { AlertCircle, CheckCircle2, LoaderCircle, QrCode, RefreshCw, ScanLine, ShieldCheck, Utensils } from 'lucide-react';

interface CouponRow {
  id: string;
  participant_id: string;
  participant_name: string;
  team_name: string;
  meal_type: string;
  status: 'active' | 'redeemed' | 'cancelled';
  issued_at: string;
  redeemed_at: string | null;
  redeemed_by_email: string | null;
}

interface ScanResult {
  status: 'redeemed' | 'already_redeemed' | 'cancelled' | 'invalid';
  message: string;
  participant_name?: string;
  team_name?: string;
  redeemed_at?: string;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
const FUNCTION_URL = `${SUPABASE_URL}/functions/v1/ignite-food-coupons`;

export const FoodCouponAdminView: React.FC = () => {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [search, setSearch] = useState('');
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const scanBusyRef = useRef(false);
  const lastScannedRef = useRef('');

  const callFunction = useCallback(async (payload: Record<string, unknown>) => {
    const token = window.localStorage.getItem('ignite_admin_access_token');
    if (!token) throw new Error('Administrator session expired. Sign in again.');
    const response = await fetch(FUNCTION_URL, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || result.message || `Request failed (${response.status}).`);
    return result;
  }, []);

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await callFunction({ action: 'admin-list' });
      setCoupons(Array.isArray(result.coupons) ? result.coupons : []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load lunch coupons.');
    } finally {
      setLoading(false);
    }
  }, [callFunction]);

  useEffect(() => { void loadCoupons(); }, [loadCoupons]);

  useEffect(() => {
    if (!scannerOpen) return;
    const scanner = new Html5QrcodeScanner(
      'ignite-food-coupon-reader',
      { fps: 10, qrbox: { width: 250, height: 250 }, rememberLastUsedCamera: true },
      false,
    );
    scannerRef.current = scanner;
    scanner.render(async (decodedText) => {
      if (scanBusyRef.current || lastScannedRef.current === decodedText) return;
      scanBusyRef.current = true;
      setScanBusy(true);
      setScanResult(null);
      try {
        const result = await callFunction({ action: 'redeem', qrValue: decodedText });
        setScanResult(result as ScanResult);
        lastScannedRef.current = decodedText;
        if (result.status === 'redeemed') await loadCoupons();
      } catch (error) {
        setScanResult({
          status: 'invalid',
          message: error instanceof Error ? error.message : 'Could not validate this QR code.',
        });
      } finally {
        scanBusyRef.current = false;
        setScanBusy(false);
      }
    }, () => {});
    return () => {
      scannerRef.current = null;
      void scanner.clear().catch(() => {});
      scanBusyRef.current = false;
      lastScannedRef.current = '';
    };
  }, [scannerOpen, callFunction, loadCoupons]);

  const total = coupons.length;
  const redeemed = coupons.filter((coupon) => coupon.status === 'redeemed').length;
  const active = coupons.filter((coupon) => coupon.status === 'active').length;
  const query = search.trim().toLowerCase();
  const filtered = coupons.filter((coupon) =>
    !query || coupon.participant_name.toLowerCase().includes(query) || coupon.team_name.toLowerCase().includes(query)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[rgba(26,23,21,0.1)] pb-5 sm:flex-row sm:items-end dark:border-[rgba(245,241,235,0.1)]">
        <div>
          <p className="text-xs font-medium text-[#7C5A43] dark:text-[#C49A7B]">Operations · Lunch Distribution</p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">IGNITE Lunch QR Redemption</h2>
          <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">Individual coupons · one successful redemption per participant · administrator-only scanner</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void loadCoupons()} disabled={loading} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-black/10 px-4 text-xs font-medium dark:border-white/15">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button type="button" onClick={() => { setScanResult(null); setScannerOpen((open) => !open); }} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#A62626] px-4 text-xs font-semibold text-white hover:bg-[#8C1F1F]">
            <ScanLine className="h-4 w-4" /> {scannerOpen ? 'Close Scanner' : 'Open QR Scanner'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#1E1A17]">
          <div className="text-xs text-[#6B5E53] dark:text-[#A89B8E]">Total lunch coupons</div>
          <div className="mt-2 text-3xl font-semibold tabular-nums">{loading ? '—' : total}</div>
        </div>
        <div className="rounded-2xl border border-emerald-600/20 bg-emerald-50/70 p-4 dark:bg-emerald-950/20">
          <div className="text-xs text-emerald-800 dark:text-emerald-300">Redeemed</div>
          <div className="mt-2 text-3xl font-semibold tabular-nums text-emerald-800 dark:text-emerald-300">{loading ? '—' : redeemed}</div>
        </div>
        <div className="rounded-2xl border border-amber-600/20 bg-amber-50/70 p-4 dark:bg-amber-950/20">
          <div className="text-xs text-amber-800 dark:text-amber-300">Remaining</div>
          <div className="mt-2 text-3xl font-semibold tabular-nums text-amber-800 dark:text-amber-300">{loading ? '—' : active}</div>
        </div>
      </div>

      {scannerOpen && (
        <section className="rounded-2xl border border-[#A62626]/25 bg-white p-4 dark:bg-[#1E1A17]">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><QrCode className="h-4 w-4 text-[#A62626]" /> Scan participant lunch coupon</div>
          <div id="ignite-food-coupon-reader" className="mx-auto max-w-xl overflow-hidden rounded-xl" />
          {scanBusy && <div className="mt-3 flex items-center gap-2 text-sm"><LoaderCircle className="h-4 w-4 animate-spin" /> Checking coupon with Supabase…</div>}
          {scanResult && (
            <div className={`mt-4 flex items-start gap-3 rounded-xl border p-4 ${scanResult.status === 'redeemed' ? 'border-emerald-500/30 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200' : 'border-red-500/30 bg-red-50 text-red-900 dark:bg-red-950/30 dark:text-red-200'}`}>
              {scanResult.status === 'redeemed' ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" /> : <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />}
              <div>
                <div className="font-semibold">{scanResult.message}</div>
                {scanResult.participant_name && <div className="mt-1 text-sm">Participant: {scanResult.participant_name}</div>}
                {scanResult.team_name && <div className="text-sm">Team: {scanResult.team_name}</div>}
                {scanResult.redeemed_at && <div className="mt-1 text-xs">Redeemed: {new Date(scanResult.redeemed_at).toLocaleString()}</div>}
              </div>
            </div>
          )}
          <p className="mt-3 text-xs text-[#6B5E53] dark:text-[#A89B8E]">Manual redemption is disabled. Only a valid, unused IGNITE lunch QR code can be redeemed.</p>
        </section>
      )}

      {loadError && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-50 p-4 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">{loadError}</div>}

      <section className="overflow-hidden rounded-2xl border border-black/10 bg-white dark:border-white/10 dark:bg-[#1E1A17]">
        <div className="flex flex-col gap-3 border-b border-black/10 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
          <div className="flex items-center gap-2 text-sm font-semibold"><Utensils className="h-4 w-4" /> Participant coupon register</div>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search participant or team…" className="h-10 w-full rounded-lg border border-black/15 bg-transparent px-3 text-sm outline-none sm:max-w-xs dark:border-white/15" />
        </div>
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-[#6B5E53]"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading coupons…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-[#F5F1EB] text-xs text-[#6B5E53] dark:bg-[#27211D] dark:text-[#C4B8AA]">
                <tr><th className="px-4 py-3 font-semibold">Participant</th><th className="px-4 py-3 font-semibold">Team</th><th className="px-4 py-3 font-semibold">Meal</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-4 py-3 font-semibold">Redeemed at</th><th className="px-4 py-3 font-semibold">Redeemed by</th></tr>
              </thead>
              <tbody>
                {filtered.map((coupon) => (
                  <tr key={coupon.id} className="border-t border-black/5 dark:border-white/5">
                    <td className="px-4 py-3 font-medium">{coupon.participant_name}</td>
                    <td className="px-4 py-3 text-[#6B5E53] dark:text-[#A89B8E]">{coupon.team_name}</td>
                    <td className="px-4 py-3 capitalize">{coupon.meal_type}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${coupon.status === 'redeemed' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : coupon.status === 'active' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'}`}>{coupon.status}</span></td>
                    <td className="px-4 py-3 text-xs text-[#6B5E53] dark:text-[#A89B8E]">{coupon.redeemed_at ? new Date(coupon.redeemed_at).toLocaleString() : '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#6B5E53] dark:text-[#A89B8E]">{coupon.redeemed_by_email || '—'}</td>
                  </tr>
                ))}
                {filtered.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-[#6B5E53]">No matching coupons.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <div className="flex items-start gap-2 text-xs text-[#6B5E53] dark:text-[#A89B8E]"><ShieldCheck className="h-4 w-4 shrink-0" /> Redemption is validated on the server and recorded in the Supabase redemption audit table. A second scan cannot redeem the same coupon.</div>
    </div>
  );
};
