import React, { useState } from 'react';
import { ArrowLeft, LogOut, ShieldCheck } from 'lucide-react';
import type { EventConfigDoc } from '../../types/admin';

interface LogoutViewProps {
  adminEmail: string;
  eventConfig: EventConfigDoc;
  checkedInTeams: number;
  totalTeams: number;
  redeemedCoupons: number;
  totalCoupons: number;
  loggingOut: boolean;
  onConfirmLogout: (clearLocalCache: boolean) => Promise<void>;
  onCancel: () => void;
}

export function LogoutView({
  adminEmail,
  eventConfig,
  checkedInTeams,
  totalTeams,
  redeemedCoupons,
  totalCoupons,
  loggingOut,
  onConfirmLogout,
  onCancel,
}: LogoutViewProps) {
  const [clearLocalCache, setClearLocalCache] = useState(false);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="border-b border-[rgba(26,23,21,0.1)] pb-5 dark:border-[rgba(245,241,235,0.1)]">
        <p className="text-xs font-medium text-[#7C5A43] dark:text-[#C49A7B]">
          Admin Session Control
        </p>
        <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">
          Log Out
        </h2>
        <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
          End your active IGNITE 2.0 administrator session safely on this device.
        </p>
      </div>

      {/* Session Summary Card */}
      <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-6 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F3EFEA] text-[#7C5A43] dark:bg-[#27211D] dark:text-[#C49A7B]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-[#6B5E53] dark:text-[#A89B8E]">Signed in as</p>
            <p className="mt-0.5 truncate font-display text-base font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
              {adminEmail}
            </p>
            <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
              {eventConfig.eventName || 'IGNITE 2.0'} · {eventConfig.venueDisplay || 'AICTE IDEA Lab, PESCE, Mandya'}
            </p>
          </div>
        </div>

        {/* Quick Current Session Snapshot */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[rgba(26,23,21,0.08)] pt-5 dark:border-[rgba(245,241,235,0.08)]">
          <div className="rounded-xl bg-[#FAF8F5] p-3.5 dark:bg-[#12100E]">
            <p className="text-[11px] font-medium text-[#6B5E53] dark:text-[#A89B8E]">
              Teams Checked In
            </p>
            <p className="font-mono-num mt-1 text-lg font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
              {checkedInTeams} / {totalTeams}
            </p>
          </div>
          <div className="rounded-xl bg-[#FAF8F5] p-3.5 dark:bg-[#12100E]">
            <p className="text-[11px] font-medium text-[#6B5E53] dark:text-[#A89B8E]">
              Food Coupons Redeemed
            </p>
            <p className="font-mono-num mt-1 text-lg font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
              {redeemedCoupons} / {totalCoupons}
            </p>
          </div>
        </div>

        {/* Shared Device Cleanup Option */}
        <div className="mt-5 border-t border-[rgba(26,23,21,0.08)] pt-5 dark:border-[rgba(245,241,235,0.08)]">
          <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl bg-[#FAF8F5] p-3.5 dark:bg-[#12100E]">
            <input
              type="checkbox"
              checked={clearLocalCache}
              onChange={(e) => setClearLocalCache(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#A62626]"
            />
            <div>
              <span className="block text-xs font-medium text-[#1A1715] dark:text-[#F5F1EB]">
                Clear local browser cache on this device
              </span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-[#6B5E53] dark:text-[#A89B8E]">
                Recommended if you are signing out from a shared registration desk laptop. Your Supabase records remain intact.
              </span>
            </div>
          </label>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-[rgba(26,23,21,0.08)] pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-[rgba(245,241,235,0.08)]">
          <button
            type="button"
            disabled={loggingOut}
            onClick={onCancel}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] px-4 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] disabled:opacity-50 dark:border-[rgba(245,241,235,0.14)] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Stay Signed In</span>
          </button>

          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void onConfirmLogout(clearLocalCache)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#A62626] px-5 text-xs font-medium text-white transition-colors hover:bg-[#8C1F1F] disabled:opacity-60 dark:bg-[#C94A4A] dark:hover:bg-[#B33D3D]"
          >
            <LogOut className="h-4 w-4" />
            <span>{loggingOut ? 'Signing Out...' : 'Sign Out Now'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
