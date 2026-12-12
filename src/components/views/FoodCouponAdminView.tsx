import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { FileDown, FileText } from 'lucide-react';
import { subscribeSupabaseChanges } from '../../utils/supabaseRealtime';
import { AlertCircle, CheckCircle2, LoaderCircle, QrCode, RefreshCw, ScanLine, ShieldCheck, Utensils, RotateCcw, Ban, History } from 'lucide-react';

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
  food_type: 'Veg' | 'Non-Veg' | 'Not specified';
}

interface ScanResult {
  status: 'redeemed' | 'already_redeemed' | 'cancelled' | 'invalid' | 'corrected';
  message: string;
  participant_name?: string;
  team_name?: string;
  redeemed_at?: string;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
const FUNCTION_URL = `${SUPABASE_URL}/functions/v1/ignite-food-coupons`;

export const FoodCouponAdminView: React.FC<{ openScannerToken?: number }> = ({ openScannerToken = 0 }) => {
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [search, setSearch] = useState('');
  const [correctionId, setCorrectionId] = useState<string | null>(null);
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionBusy, setCorrectionBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFoodType, setEditFoodType] = useState<'Veg' | 'Non-Veg' | 'Not specified'>('Not specified');
  const [detailsBusy, setDetailsBusy] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'redeemed' | 'cancelled'>('all');
  const [history, setHistory] = useState<Array<{id:string; coupon_id:string; redeemed_by_email:string; redeemed_at:string; action:string; correction_reason:string|null}>>([]);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scanBusyRef = useRef(false);
  const lastScannedRef = useRef('');
  const scanResultRef = useRef(false);

  const callFunction = useCallback(async (payload: Record<string, unknown>) => {
    const accessKey = 'ignite_admin_access_token';
    const refreshKey = 'ignite_admin_refresh_token';
    let token = window.localStorage.getItem(accessKey);
    if (!token) throw new Error('Administrator session expired. Sign in again.');

    const send = async (accessToken: string) => fetch(FUNCTION_URL, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    let response = await send(token);
    // The main admin data hook refreshes expired sessions, but this screen has
    // its own Edge Function request. Refresh and retry once on an auth failure.
    if (response.status === 401 || response.status === 403) {
      const refreshToken = window.localStorage.getItem(refreshKey);
      if (refreshToken) {
        const refreshed = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
          method: 'POST',
          headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (refreshed.ok) {
          const session = await refreshed.json();
          if (session.access_token) {
            token = session.access_token;
            window.localStorage.setItem(accessKey, session.access_token);
            if (session.refresh_token) window.localStorage.setItem(refreshKey, session.refresh_token);
            response = await send(token);
          }
        } else {
          window.localStorage.removeItem(accessKey);
          window.localStorage.removeItem(refreshKey);
        }
      }
    }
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

  const loadHistory = useCallback(async () => {
    try { const result = await callFunction({ action: 'admin-history' }); setHistory(Array.isArray(result.history) ? result.history : []); }
    catch { setHistory([]); }
  }, [callFunction]);

  const saveCouponDetails = async (coupon: CouponRow) => {
    setDetailsBusy(true); setLoadError('');
    try {
      const result = await callFunction({ action: 'admin-update-details', couponId: coupon.id, foodType: editFoodType });
      if (result.status !== 'updated') throw new Error('Coupon details were not saved.');
      setEditingId(null);
      await Promise.all([loadCoupons(), loadHistory()]);
    } catch (error) { setLoadError(error instanceof Error ? error.message : 'Could not save coupon details.'); }
    finally { setDetailsBusy(false); }
  };

  const correctCoupon = async (coupon: CouponRow, targetStatus: 'active' | 'cancelled') => {
    const isRestore = targetStatus === 'active';
    if (!isRestore && correctionReason.trim().length < 5) { setLoadError('Please enter a correction reason (at least 5 characters).'); return; }
    setCorrectionBusy(true); setLoadError('');
    try {
      const result = await callFunction({ action: 'correct', couponId: coupon.id, targetStatus, reason: isRestore ? '' : correctionReason.trim() });
      if (result.status !== 'corrected') throw new Error(result.message || 'Coupon correction was not applied.');
      setCorrectionId(null); setCorrectionReason('');
      await Promise.all([loadCoupons(), loadHistory()]);
      setScanResult({ status: 'corrected', message: `Coupon restored successfully. Audit action: ${result.action}.` });
    } catch (error) { setLoadError(error instanceof Error ? error.message : 'Could not correct coupon.'); }
    finally { setCorrectionBusy(false); }
  };

  useEffect(() => {
    void loadCoupons();
    void loadHistory();
    const adminToken = window.localStorage.getItem('ignite_admin_access_token') || SUPABASE_KEY;
    const unsubscribe = subscribeSupabaseChanges(
      SUPABASE_URL,
      SUPABASE_KEY,
      ['food_coupons', 'food_coupon_redemptions'],
      () => { void loadCoupons(); void loadHistory(); },
      adminToken,
    );
    const fallback = window.setInterval(() => { void loadCoupons(); void loadHistory(); }, 30000);
    return () => { unsubscribe(); window.clearInterval(fallback); };
  }, [loadCoupons, loadHistory]);

  useEffect(() => { if (openScannerToken > 0) setScannerOpen(true); }, [openScannerToken]);

  useEffect(() => {
    if (!scannerOpen) return;
    let disposed = false;
    const scanner = new Html5Qrcode('ignite-food-coupon-reader', { verbose: false });
    scannerRef.current = scanner;

    const onDecoded = async (decodedText: string) => {
      if (disposed || scanBusyRef.current || lastScannedRef.current === decodedText || scanResultRef.current) return;
      scanBusyRef.current = true;
      scanResultRef.current = true;
      scanner.pause(true);
      setScanBusy(true);
      setScanResult(null);
      try {
        const result = await callFunction({ action: 'redeem', qrValue: decodedText });
        setScanResult(result as ScanResult);
        lastScannedRef.current = decodedText;
        await Promise.all([loadCoupons(), loadHistory()]);
      } catch (error) {
        setScanResult({
          status: 'invalid',
          message: error instanceof Error ? error.message : 'Could not validate this QR code.',
        });
      } finally {
        setScanBusy(false);
      }
    };

    const startCamera = async () => {
      try {
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 12, qrbox: { width: 260, height: 260 }, aspectRatio: 1, disableFlip: false },
          onDecoded,
          () => {},
        );
        if (disposed && scanner.isScanning) {
          await scanner.stop();
          scanner.clear();
        }
      } catch (error) {
        if (disposed) return;
        const detail = error instanceof Error ? error.message : String(error);
        scanResultRef.current = true;
        setScanResult({
          status: 'invalid',
          message: detail.toLowerCase().includes('permission')
            ? 'Camera permission is blocked. Allow camera access for this website in your browser settings, then reopen the scanner.'
            : `Could not start the rear camera. Check camera permission and make sure no other app is using it. Details: ${detail}`,
        });
      }
    };

    void startCamera();
    return () => {
      disposed = true;
      scannerRef.current = null;
      if (scanner.isScanning) {
        void scanner.stop().then(() => scanner.clear()).catch(() => {});
      } else {
        try { scanner.clear(); } catch { /* Scanner was not fully initialised. */ }
      }
      scanBusyRef.current = false;
      scanResultRef.current = false;
      lastScannedRef.current = '';
    };
  }, [scannerOpen, callFunction, loadCoupons, loadHistory]);

  const downloadAllCoupons = () => {
    const columns = ['Coupon ID','Participant','Team','Meal','Food Preference','Status','Issued At','Redeemed At'];
    const rows = coupons.map((x) => [x.id,x.participant_name,x.team_name,x.meal_type,x.food_type,x.status,x.issued_at,x.redeemed_at || '']);
    const csv = [columns,...rows].map((row) => row.map((v) => '"' + String(v ?? '').replace(/"/g,'""') + '"').join(',')).join('\\r\\n');
    const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download='ignite2-all-student-food-coupons.csv'; a.click(); URL.revokeObjectURL(url);
  };

  const printAllCoupons = () => {
    const popup = window.open('', '_blank');
    if (!popup) { window.alert('Please allow pop-ups to print all food coupons.'); return; }
    const esc = (value: string) => value.replace(/[&<>"]/g, (ch) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch] || ch));
    const cards = coupons.map((coupon) => {
      const code = `IGN2-${coupon.id.slice(0,8).toUpperCase()}-LNC`;
      const payload = `IGNITE2.0|${coupon.participant_name}|${coupon.food_type}|${code}`;
      const qr = 'https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=2&data=' + encodeURIComponent(payload);
      return '<article class="coupon"><div class="eyebrow">IGNITE 2.0 · INDIVIDUAL LUNCH COUPON</div><h2>' + esc(coupon.participant_name) + '</h2><p class="team">' + esc(coupon.team_name) + '</p><div class="meta"><b>' + esc(coupon.food_type) + '</b><span>' + esc(coupon.status.toUpperCase()) + '</span></div><img src="' + qr + '"><p class="code">' + code + '</p><p class="meal">' + esc(coupon.meal_type) + '</p></article>';
    }).join('');
    popup.document.write('<!doctype html><html><head><meta charset="utf-8"><title>IGNITE 2.0 · All Student Food Coupons</title><style>@page{size:A4;margin:10mm}*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;color:#14251e}.grid{display:grid;grid-template-columns:1fr 1fr;gap:7mm}.coupon{height:130mm;border:1.5px solid #26734f;border-radius:5mm;padding:7mm;display:flex;flex-direction:column;align-items:center;text-align:center;break-inside:avoid}.eyebrow{font-size:8pt;letter-spacing:1.5px;font-weight:bold;color:#26734f}.coupon h2{font-size:20pt;margin:6mm 0 1mm}.team{font-size:10pt;color:#68756e;margin:0}.meta{display:flex;justify-content:space-between;gap:15mm;width:100%;margin:5mm 0;font-size:9pt;text-transform:uppercase}.coupon img{width:58mm;height:58mm;object-fit:contain}.code{font-family:monospace;font-weight:bold;letter-spacing:1px;font-size:10pt;margin:4mm 0 1mm}.meal{font-size:8pt;color:#68756e;margin:0}@media screen{body{padding:10mm;background:#edf1ed}.coupon{background:white}}</style></head><body><main class="grid">' + cards + '</main><script>window.addEventListener("load",()=>setTimeout(()=>window.print(),1200));window.addEventListener("afterprint",()=>window.close());</script></body></html>');
    popup.document.close();
  };

  const total = coupons.length;
  const redeemed = coupons.filter((coupon) => coupon.status === 'redeemed').length;
  const active = coupons.filter((coupon) => coupon.status === 'active').length;
  const query = search.trim().toLowerCase();
  const filtered = coupons.filter((coupon) =>
    (statusFilter === 'all' || coupon.status === statusFilter) &&
    (!query || coupon.participant_name.toLowerCase().includes(query) || coupon.team_name.toLowerCase().includes(query) || `IGN2-LNC-${coupon.id.slice(0, 8)}`.toLowerCase().includes(query) || coupon.id.toLowerCase().includes(query))
  );

  if (scannerOpen) {
    return (
      <div className="fixed inset-0 z-[100] flex min-h-screen flex-col overflow-y-auto bg-[#100E0D] text-white">
        <header className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-8">
          <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-red-300">IGNITE 2.0 · Food counter</p><h1 className="mt-1 text-xl font-bold sm:text-2xl">Lunch QR Scanner</h1></div>
          <button type="button" onClick={() => { setScannerOpen(false); setScanResult(null); scanBusyRef.current = false; scanResultRef.current = false; lastScannedRef.current = ""; }} className="rounded-lg border border-white/20 px-4 py-3 text-sm font-semibold">Exit scanner</button>
        </header>
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-5 px-4 py-5 sm:px-8">
          <div className="rounded-2xl border border-white/10 bg-white p-3 text-black shadow-2xl"><div id="ignite-food-coupon-reader" className="mx-auto w-full max-w-2xl overflow-hidden rounded-xl" /></div>
          {scanBusy && <div className="flex items-center justify-center gap-3 rounded-xl bg-white/10 p-4 text-base"><LoaderCircle className="h-5 w-5 animate-spin" /> Validating coupon…</div>}
          {scanResult && (
            <section aria-live="assertive" className={`rounded-2xl border p-5 sm:p-7 ${["redeemed","corrected"].includes(scanResult.status) ? "border-emerald-400 bg-emerald-950/70" : "border-red-400 bg-red-950/70"}`}>
              <div className="flex items-center gap-3">{["redeemed","corrected"].includes(scanResult.status) ? <CheckCircle2 className="h-10 w-10 text-emerald-300" /> : <AlertCircle className="h-9 w-9 text-red-300" />}<div><p className="text-2xl font-black tracking-wide">{scanResult.status === "redeemed" ? "DONE! COUPON ACCEPTED" : scanResult.status === "already_redeemed" ? "ALREADY USED" : scanResult.status === "cancelled" ? "COUPON CANCELLED" : scanResult.status === "corrected" ? "RESTORED" : "INVALID COUPON"}</p><p className="mt-1 text-sm text-white/80">{scanResult.message}</p></div></div>
              {scanResult.participant_name && <div className="mt-4 space-y-1 rounded-xl bg-black/20 p-4 text-base"><p><span className="text-white/60">Participant:</span> {scanResult.participant_name}</p>{scanResult.team_name && <p><span className="text-white/60">Team:</span> {scanResult.team_name}</p>}{scanResult.redeemed_at && <p className="text-sm text-white/70">Redeemed: {new Date(scanResult.redeemed_at).toLocaleString()}</p>}</div>}
              <button type="button" onClick={() => { setScanResult(null); setScanBusy(false); scanBusyRef.current = false; scanResultRef.current = false; lastScannedRef.current = ""; try { scannerRef.current?.resume(); } catch { /* Camera is not ready to resume. */ } }} className="mt-5 min-h-16 w-full rounded-xl bg-white px-6 py-4 text-xl font-black text-black shadow-lg active:scale-[0.99]">NEXT PARTICIPANT →</button>
            </section>
          )}
          {!scanResult && !scanBusy && <p className="text-center text-sm text-white/70">Hold the participant’s lunch QR inside the camera frame. The result will appear here.</p>}
          <p className="text-center text-xs text-white/50">One successful redemption per coupon. Tap Next Participant to continue the queue.</p>
        </main>
      </div>
    );
  }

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
          <button type="button" onClick={printAllCoupons} disabled={loading || coupons.length===0} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-black/10 px-4 text-xs font-medium dark:border-white/15 disabled:opacity-50"><FileText className="h-4 w-4"/> Print All Coupon QR Sheets</button>
          <button type="button" onClick={downloadAllCoupons} disabled={loading || coupons.length===0} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-black/10 px-4 text-xs font-medium dark:border-white/15 disabled:opacity-50"><FileDown className="h-4 w-4"/> Download All Coupons</button>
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


      {loadError && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-50 p-4 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">{loadError}</div>}

      <section className="overflow-hidden rounded-2xl border border-black/10 bg-white dark:border-white/10 dark:bg-[#1E1A17]">
        <div className="flex flex-col gap-3 border-b border-black/10 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold"><Utensils className="h-4 w-4" /> Food coupon details & operations table</div>
            <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">Set Veg / Non-Veg; restore redeemed or cancelled coupons instantly, without a confirmation dialog, or cancel active coupons.</p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:max-w-md sm:flex-row">
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, team or coupon code…" className="h-10 w-full rounded-lg border border-black/15 bg-transparent px-3 text-sm outline-none dark:border-white/15" />
            <select value={statusFilter} onChange={event => setStatusFilter(event.target.value as typeof statusFilter)} className="h-10 rounded-lg border border-black/15 bg-transparent px-3 text-sm dark:border-white/15">
              <option value="all">All statuses</option><option value="active">Active</option><option value="redeemed">Redeemed</option><option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-[#6B5E53]"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading coupons…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px] text-left text-sm">
              <thead className="bg-[#F5F1EB] text-xs text-[#6B5E53] dark:bg-[#27211D] dark:text-[#C4B8AA]">
                <tr><th className="px-4 py-3 font-semibold">Coupon code / type</th><th className="px-4 py-3 font-semibold">Participant</th><th className="px-4 py-3 font-semibold">Team</th><th className="px-4 py-3 font-semibold">Meal</th><th className="px-4 py-3 font-semibold">Food type</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-4 py-3 font-semibold">Issued</th><th className="px-4 py-3 font-semibold">Redeemed at / by</th><th className="px-4 py-3 font-semibold">Actions</th></tr>
              </thead>
              <tbody>
                {filtered.map((coupon) => (
                  <tr key={coupon.id} className="border-t border-black/5 dark:border-white/5">
                    <td className="px-4 py-3"><div className="font-mono text-xs font-bold tracking-wide">{`IGN2-LNC-${coupon.id.slice(0, 8).toUpperCase()}`}</div><div className="mt-1 text-[10px] uppercase tracking-wider text-[#A62626]">Lunch · Individual</div></td>
                    <td className="px-4 py-3 font-medium">{coupon.participant_name}<div className="mt-1 max-w-36 truncate text-[10px] text-[#8A7D70]">{coupon.participant_id}</div></td>
                    <td className="px-4 py-3 text-[#6B5E53] dark:text-[#A89B8E]">{coupon.team_name}</td>
                    <td className="px-4 py-3 capitalize">{coupon.meal_type}</td>
                    <td className="px-4 py-3 text-xs font-semibold">{coupon.food_type || 'Not specified'}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${coupon.status === 'redeemed' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : coupon.status === 'active' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'}`}>{coupon.status}</span></td>
                    <td className="px-4 py-3 text-xs text-[#6B5E53] dark:text-[#A89B8E]">{coupon.issued_at ? new Date(coupon.issued_at).toLocaleString() : '—'}</td>
                    <td className="px-4 py-3 text-xs text-[#6B5E53] dark:text-[#A89B8E]">{coupon.redeemed_at ? new Date(coupon.redeemed_at).toLocaleString() : '—'}<div className="mt-1">{coupon.redeemed_by_email || 'Not redeemed'}</div></td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => { setEditingId(editingId === coupon.id ? null : coupon.id); setEditFoodType(coupon.food_type || 'Not specified'); }} className="rounded-lg border border-black/15 px-3 py-1.5 text-xs font-semibold dark:border-white/15">Edit details</button>
                        <button type="button" onClick={() => { if (coupon.status !== 'active') { void correctCoupon(coupon, 'active'); } else { setCorrectionId(correctionId === coupon.id ? null : coupon.id); setCorrectionReason(''); } }} disabled={correctionBusy} className="rounded-lg border border-black/15 px-3 py-1.5 text-xs font-semibold dark:border-white/15">{coupon.status !== 'active' ? 'Restore' : 'Cancel'}</button>
                      </div>
                      {editingId === coupon.id && <div className="mt-2 min-w-60 space-y-2 rounded-lg border border-sky-500/30 bg-sky-50 p-3 dark:bg-sky-950/20">
                        <p className="text-xs font-semibold">Edit food type</p>
                        <label className="block text-[11px] font-medium">Food type</label>
                        <select value={editFoodType} onChange={e => setEditFoodType(e.target.value as 'Veg' | 'Non-Veg' | 'Not specified')} className="w-full rounded-md border border-black/15 bg-white p-2 text-xs dark:border-white/15 dark:bg-[#1A1715]">
                          <option>Not specified</option><option>Veg</option><option>Non-Veg</option>
                        </select>
                        <div className="flex gap-2"><button type="button" disabled={detailsBusy} onClick={() => void saveCouponDetails(coupon)} className="rounded-md bg-[#176B52] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{detailsBusy ? 'Saving…' : 'Save details'}</button><button type="button" onClick={() => setEditingId(null)} className="rounded-md border border-black/15 px-3 py-1.5 text-xs dark:border-white/15">Close</button></div>
                      </div>}
                      {correctionId === coupon.id && <div className="mt-2 min-w-56 space-y-2 rounded-lg border border-amber-500/30 bg-amber-50 p-3 dark:bg-amber-950/20">
                        <p className="text-xs font-semibold">{coupon.status === 'redeemed' ? 'Restore redeemed coupon' : coupon.status === 'active' ? 'Cancel active coupon' : 'Restore cancelled coupon'}</p>
                        {coupon.status === 'redeemed' ? <p className="text-xs text-[#6B5E53] dark:text-[#A89B8E]">No reason needed. The restore action and administrator will still be recorded in the audit history.</p> : <textarea value={correctionReason} onChange={e => setCorrectionReason(e.target.value)} placeholder="Required reason for audit…" rows={2} maxLength={500} className="w-full rounded-md border border-black/15 bg-white p-2 text-xs dark:border-white/15 dark:bg-[#1A1715]" />}
                        <div className="flex gap-2">
                          <button type="button" disabled={correctionBusy || (coupon.status !== 'redeemed' && correctionReason.trim().length < 5)} onClick={() => void correctCoupon(coupon, coupon.status === 'active' ? 'cancelled' : 'active')} className="rounded-md bg-[#A62626] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{correctionBusy ? 'Saving…' : 'Confirm'}</button>
                          <button type="button" onClick={() => setCorrectionId(null)} className="rounded-md border border-black/15 px-3 py-1.5 text-xs dark:border-white/15">Close</button>
                        </div>
                      </div>}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && <tr><td colSpan={9} className="px-4 py-10 text-center text-sm text-[#6B5E53]">No matching coupons.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#1E1A17]">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><History className="h-4 w-4" /> Recent redemption & correction history</div>
        {history.length === 0 ? <p className="text-xs text-[#6B5E53] dark:text-[#A89B8E]">No redemption or correction events recorded yet.</p> : <div className="space-y-2">{history.slice(0,20).map(item => <div key={item.id} className="flex flex-col gap-1 border-b border-black/5 pb-2 text-xs dark:border-white/5 sm:flex-row sm:justify-between"><span className="font-semibold capitalize">{item.action.replace('_',' ')}</span><span className="text-[#6B5E53] dark:text-[#A89B8E]">{item.redeemed_by_email} · {new Date(item.redeemed_at).toLocaleString()}</span><span>{item.correction_reason || ''}</span></div>)}</div>}
      </section>
      <div className="flex items-start gap-2 text-xs text-[#6B5E53] dark:text-[#A89B8E]"><ShieldCheck className="h-4 w-4 shrink-0" /> Redemption is validated on the server and recorded in the Supabase redemption audit table. A second scan cannot redeem the same coupon.</div>
    </div>
  );
};
