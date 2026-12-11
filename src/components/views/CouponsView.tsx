import React, { useMemo, useState } from 'react';
import { Check, FileSpreadsheet, FileText, Plus, QrCode, RotateCcw, Search, Trash2 } from 'lucide-react';
import { INPUT_CLASS, LABEL_CLASS, ModalShell } from '../ui/ModalShell';
import { QrScannerModal } from '../ui/QrScannerModal';
import { downloadExcel, downloadPdf } from '../../utils/exportUtils';
import type { FoodCouponDoc } from '../../types/admin';

interface CouponsViewProps {
  coupons: FoodCouponDoc[];
  openScannerToken?: number;
  onSaveCoupon: (coupon: Omit<FoodCouponDoc, 'id'>, existingId?: string) => Promise<void>;
  onToggleRedeem: (coupon: FoodCouponDoc) => Promise<void>;
  onDeleteCoupon: (coupon: FoodCouponDoc) => Promise<void>;
}

const EMPTY_COUPON: Omit<FoodCouponDoc, 'id'> = {
  couponCode: '',
  participantId: '',
  participantName: '',
  teamId: '',
  teamName: '',
  mealCategory: 'Finalist Lunch',
  availabilityWindow: '12:45 – 1:30 PM',
  counterLocation: 'PESCE Dining Hall · Counter 1',
  dietaryNote: 'Standard Veg Thali',
  dietType: 'Veg',
  status: 'Available',
  redeemedAt: '',
};

export function CouponsView({
  coupons,
  openScannerToken = 0,
  onSaveCoupon,
  onToggleRedeem,
  onDeleteCoupon,
}: CouponsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Available' | 'Redeemed'>('all');
  const [dietFilter, setDietFilter] = useState<'all' | 'Veg' | 'Non-Veg'>('all');
  const [quickCode, setQuickCode] = useState('');
  const [quickFeedback, setQuickFeedback] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<FoodCouponDoc, 'id'>>(EMPTY_COUPON);
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (openScannerToken > 0) {
      setScannerOpen(true);
    }
  }, [openScannerToken]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return coupons.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (dietFilter !== 'all' && c.dietType !== dietFilter) return false;
      if (!q) return true;
      return (
        c.couponCode.toLowerCase().includes(q) ||
        c.participantName.toLowerCase().includes(q) ||
        c.teamName.toLowerCase().includes(q) ||
        c.teamId.toLowerCase().includes(q)
      );
    });
  }, [coupons, search, statusFilter, dietFilter]);

  const handleQuickVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCode = quickCode.trim().toUpperCase();
    if (!targetCode) return;
    const match = coupons.find((c) => c.couponCode.toUpperCase() === targetCode);
    if (!match) {
      setQuickFeedback(`No coupon matched code ${targetCode}.`);
      return;
    }
    if (match.status === 'Redeemed') {
      setQuickFeedback(
        `${match.couponCode} (${match.participantName}) was already redeemed${match.redeemedAt ? ` at ${match.redeemedAt}` : ''}.`,
      );
      return;
    }
    await onToggleRedeem(match);
    setQuickFeedback(`Redeemed ${match.couponCode} for ${match.participantName} (${match.dietType}).`);
    setQuickCode('');
  };

  const openCreate = () => {
    const seq = String(coupons.length + 1).padStart(3, '0');
    setForm({
      ...EMPTY_COUPON,
      couponCode: `IGN2-${seq}-M1-LNC`,
      participantId: `P-${seq}-1`,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveCoupon(form);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const couponExportCols = [
    { key: 'couponCode', label: 'Coupon Code' },
    { key: 'participantName', label: 'Participant' },
    { key: 'teamId', label: 'Team ID' },
    { key: 'teamName', label: 'Team Name' },
    { key: 'dietType', label: 'Diet' },
    { key: 'counterLocation', label: 'Counter' },
    { key: 'status', label: 'Status' },
    { key: 'redeemedAt', label: 'Redeemed At' },
  ] as const;

  const handleExportExcel = () => {
    downloadExcel(
      'ignite2-food-coupons.xlsx',
      'Food Coupons',
      couponExportCols,
      filtered.map((c) => ({ ...c })),
    );
  };

  const handleExportPdf = () => {
    downloadPdf(
      'ignite2-food-coupons.pdf',
      'Food Coupons & Meal Redemption Ledger',
      `${filtered.length} meal pass(es) · ${redeemedCount} redeemed`,
      couponExportCols,
      filtered.map((c) => ({ ...c })),
    );
  };

  const redeemedCount = coupons.filter((c) => c.status === 'Redeemed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[rgba(26,23,21,0.1)] pb-5 sm:flex-row sm:items-end dark:border-[rgba(245,241,235,0.1)]">
        <div>
          <p className="text-xs font-medium text-[#7C5A43] dark:text-[#C49A7B]">
            Lunch Break · 12:45 – 1:30 PM
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">
            Food Coupons &amp; QR Redemption
          </h2>
          <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            {redeemedCount} of {coupons.length} passes redeemed ·{' '}
            {coupons.filter((c) => c.dietType === 'Veg').length} Veg ·{' '}
            {coupons.filter((c) => c.dietType === 'Non-Veg').length} Non-Veg
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#A62626] px-4 text-xs font-medium text-white transition-colors hover:bg-[#8C1F1F] whitespace-nowrap dark:bg-[#C94A4A] dark:hover:bg-[#B23E3E]"
          >
            <QrCode className="h-4 w-4" />
            <span>Scan QR Code</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#231F1D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Issue Pass</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Quick Manual Code Entry */}
      <form
        onSubmit={handleQuickVerify}
        className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-4 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label
            htmlFor="quick-coupon-code"
            className="text-xs font-medium text-[#6B5E53] whitespace-nowrap dark:text-[#A89B8E]"
          >
            Manual Code Verify
          </label>
          <input
            id="quick-coupon-code"
            type="text"
            value={quickCode}
            onChange={(e) => setQuickCode(e.target.value)}
            placeholder="Enter code (e.g. IGN2-001-M1-LNC)"
            className={`${INPUT_CLASS} font-mono-num flex-1`}
          />
          <button
            type="submit"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#231F1D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311]"
          >
            Verify &amp; Redeem
          </button>
        </div>
        {quickFeedback && (
          <p className="mt-2.5 text-xs text-[#7C5A43] dark:text-[#C49A7B]">{quickFeedback}</p>
        )}
      </form>

      {/* Search & Filter Row */}
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B5E53] dark:text-[#A89B8E]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search code, participant, or team..."
            className="min-h-[44px] w-full rounded-xl border border-[rgba(26,23,21,0.12)] bg-white pr-3.5 pl-10 text-sm text-[#1A1715] placeholder:text-[#6B5E53]/65 focus:border-[#7C5A43] focus:outline-none dark:border-[rgba(245,241,235,0.12)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:placeholder:text-[#A89B8E]/60"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl border border-[rgba(26,23,21,0.1)] bg-[#F3EFEA] p-1 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614]">
            {(['all', 'Available', 'Redeemed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-medium whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-[#1A1715] dark:bg-[#27211D] dark:text-[#F5F1EB]'
                    : 'text-[#6B5E53] dark:text-[#A89B8E]'
                }`}
              >
                {st === 'all' ? 'All' : st}
              </button>
            ))}
          </div>
          <div className="inline-flex items-center gap-1 rounded-xl border border-[rgba(26,23,21,0.1)] bg-[#F3EFEA] p-1 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614]">
            {(['all', 'Veg', 'Non-Veg'] as const).map((diet) => (
              <button
                key={diet}
                type="button"
                onClick={() => setDietFilter(diet)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-medium whitespace-nowrap ${
                  dietFilter === diet
                    ? 'bg-white text-[#1A1715] dark:bg-[#27211D] dark:text-[#F5F1EB]'
                    : 'text-[#6B5E53] dark:text-[#A89B8E]'
                }`}
              >
                {diet === 'all' ? 'All Diets' : diet}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile Touch Cards (< md) */}
      <div className="space-y-3 md:hidden">
        {filtered.map((coupon) => (
          <div
            key={coupon.id}
            className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-4 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono-num text-xs font-semibold text-[#7C5A43] dark:text-[#C49A7B]">
                  {coupon.couponCode}
                </p>
                <p className="mt-1 font-display text-sm font-semibold">{coupon.participantName}</p>
                <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                  {coupon.teamName} · {coupon.dietType}
                </p>
              </div>
              <span
                className={`text-xs font-medium ${
                  coupon.status === 'Redeemed'
                    ? 'text-[#3B6249] dark:text-[#6FA684]'
                    : 'text-[#7C5A43] dark:text-[#C49A7B]'
                }`}
              >
                {coupon.status}
              </span>
            </div>
            <p className="mt-2 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
              {coupon.counterLocation}
              {coupon.redeemedAt ? ` · Redeemed ${coupon.redeemedAt}` : ''}
            </p>
            <div className="mt-3 flex items-center gap-2 border-t border-[rgba(26,23,21,0.08)] pt-3 dark:border-[rgba(245,241,235,0.08)]">
              <button
                type="button"
                onClick={() => onToggleRedeem(coupon)}
                className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-medium ${
                  coupon.status === 'Redeemed'
                    ? 'border border-[rgba(26,23,21,0.14)] text-[#6B5E53] dark:border-[rgba(245,241,235,0.14)] dark:text-[#A89B8E]'
                    : 'bg-[#231F1D] text-white dark:bg-[#F5F1EB] dark:text-[#161311]'
                }`}
              >
                {coupon.status === 'Redeemed' ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Pass</span>
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Redeem Pass</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onDeleteCoupon(coupon)}
                aria-label={`Revoke ${coupon.couponCode}`}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[rgba(26,23,21,0.12)] text-[#6B5E53] hover:text-[#A62626] dark:border-[rgba(245,241,235,0.12)] dark:text-[#A89B8E]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-8 text-center text-xs text-[#6B5E53] dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17] dark:text-[#A89B8E]">
            No meal coupons match your filters.
          </div>
        )}
      </div>

      {/* Desktop Data Table (>= md) */}
      <div className="hidden overflow-hidden rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white md:block dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[rgba(26,23,21,0.1)] bg-[#F3EFEA]/70 text-[#6B5E53] dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614]/80 dark:text-[#A89B8E]">
                <th className="px-4 py-3 font-medium">Coupon Code</th>
                <th className="px-4 py-3 font-medium">Participant &amp; Team</th>
                <th className="px-4 py-3 font-medium">Diet &amp; Counter</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Time</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(26,23,21,0.07)] dark:divide-[rgba(245,241,235,0.08)]">
              {filtered.map((coupon) => (
                <tr key={coupon.id} className="hover:bg-[#FAF8F5] dark:hover:bg-[#191614]/60">
                  <td className="px-4 py-3.5 font-mono-num font-semibold">{coupon.couponCode}</td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium">{coupon.participantName}</div>
                    <div className="text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                      {coupon.teamName} · {coupon.teamId}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div>
                      {coupon.dietType} · {coupon.dietaryNote}
                    </div>
                    <div className="text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                      {coupon.counterLocation}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={`font-medium ${
                        coupon.status === 'Redeemed'
                          ? 'text-[#3B6249] dark:text-[#6FA684]'
                          : 'text-[#7C5A43] dark:text-[#C49A7B]'
                      }`}
                    >
                      {coupon.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 font-mono-num text-[#6B5E53] dark:text-[#A89B8E]">
                    {coupon.redeemedAt || '—'}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleRedeem(coupon)}
                        className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          coupon.status === 'Redeemed'
                            ? 'border-[rgba(26,23,21,0.14)] text-[#6B5E53] hover:text-[#1A1715] dark:border-[rgba(245,241,235,0.14)] dark:text-[#A89B8E]'
                            : 'border-[#3B6249]/35 text-[#3B6249] hover:bg-[#3B6249]/10 dark:border-[#6FA684]/35 dark:text-[#6FA684]'
                        }`}
                      >
                        {coupon.status === 'Redeemed' ? (
                          <>
                            <RotateCcw className="h-3 w-3" />
                            <span>Reset</span>
                          </>
                        ) : (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Redeem</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCoupon(coupon)}
                        aria-label={`Revoke ${coupon.couponCode}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B5E53] hover:bg-[#A62626]/10 hover:text-[#A62626] dark:text-[#A89B8E] dark:hover:text-[#C94A4A]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#6B5E53] dark:text-[#A89B8E]">
                    No meal coupons match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live QR Scanner Modal */}
      <QrScannerModal
        open={scannerOpen}
        coupons={coupons}
        onClose={() => setScannerOpen(false)}
        onRedeemCoupon={onToggleRedeem}
      />

      {/* Issue Coupon Modal */}
      <ModalShell open={modalOpen} title="Issue Digital Meal Pass" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Coupon Code</label>
              <input
                required
                maxLength={40}
                value={form.couponCode}
                onChange={(e) => setForm({ ...form, couponCode: e.target.value })}
                className={`${INPUT_CLASS} font-mono-num`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Diet Preference</label>
              <select
                value={form.dietType}
                onChange={(e) => setForm({ ...form, dietType: e.target.value as 'Veg' | 'Non-Veg' })}
                className={INPUT_CLASS}
              >
                <option value="Veg">Veg</option>
                <option value="Non-Veg">Non-Veg</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Participant Name</label>
              <input
                required
                maxLength={100}
                value={form.participantName}
                onChange={(e) => setForm({ ...form, participantName: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Team Name</label>
              <input
                required
                maxLength={100}
                value={form.teamName}
                onChange={(e) => setForm({ ...form, teamName: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Team ID</label>
              <input
                maxLength={32}
                value={form.teamId}
                onChange={(e) => setForm({ ...form, teamId: e.target.value })}
                className={`${INPUT_CLASS} font-mono-num`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Counter Location</label>
              <input
                maxLength={120}
                value={form.counterLocation}
                onChange={(e) => setForm({ ...form, counterLocation: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Dietary Note</label>
              <input
                maxLength={120}
                value={form.dietaryNote}
                onChange={(e) => setForm({ ...form, dietaryNote: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[rgba(26,23,21,0.1)] pt-4 dark:border-[rgba(245,241,235,0.1)]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[44px] rounded-xl border border-[rgba(26,23,21,0.14)] px-4 text-xs font-medium text-[#6B5E53] dark:border-[rgba(245,241,235,0.14)] dark:text-[#A89B8E]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-[#231F1D] px-5 text-xs font-medium text-white hover:bg-[#3A322E] disabled:opacity-60 dark:bg-[#F5F1EB] dark:text-[#161311]"
            >
              {saving ? 'Issuing...' : 'Issue Pass'}
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
