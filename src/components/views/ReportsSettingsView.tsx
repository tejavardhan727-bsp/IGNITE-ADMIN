import React, { useEffect, useState } from 'react';
import { ExternalLink, FileSpreadsheet, FileText, Printer, Save } from 'lucide-react';
import { INPUT_CLASS, LABEL_CLASS } from '../ui/ModalShell';
import { downloadExcel, downloadMultiSheetExcel, downloadPdf } from '../../utils/exportUtils';
import {
  buildMemberExportRows,
  MEMBER_EXPORT_HEADERS,
  MEMBER_PDF_HEADERS,
} from './TeamDetailsView';
import {
  getTeamMemberDetails,
  type AnnouncementDoc,
  type AuditLogDoc,
  type DirectoryPersonDoc,
  type EventConfigDoc,
  type FoodCouponDoc,
  type HelpDeskDoc,
  type PitchingSlotDoc,
  type TeamDoc,
  type TimelineDoc,
} from '../../types/admin';

interface ReportsSettingsViewProps {
  eventConfig: EventConfigDoc;
  teams: TeamDoc[];
  timeline: TimelineDoc[];
  pitchingSlots: PitchingSlotDoc[];
  foodCoupons: FoodCouponDoc[];
  announcements: AnnouncementDoc[];
  people: DirectoryPersonDoc[];
  helpDesk: HelpDeskDoc[];
  auditLogs: AuditLogDoc[];
  onSaveConfig: (next: EventConfigDoc) => Promise<void>;
}

const LIVE_PORTAL_URL = 'https://pesceignite2finale.vercel.app/';

export function ReportsSettingsView({
  eventConfig,
  teams,
  timeline,
  pitchingSlots,
  foodCoupons,
  announcements,
  people,
  helpDesk,
  auditLogs,
  onSaveConfig,
}: ReportsSettingsViewProps) {
  const [form, setForm] = useState<EventConfigDoc>(eventConfig);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(eventConfig);
  }, [eventConfig]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveConfig(form);
    } finally {
      setSaving(false);
    }
  };

  const teamExcelCols = [
    { key: 'teamId', label: 'Team ID' },
    { key: 'registrationId', label: 'Registration ID' },
    { key: 'teamName', label: 'Team Name' },
    { key: 'college', label: 'College' },
    { key: 'track', label: 'Track' },
    { key: 'registrationStatus', label: 'Registration Status' },
    { key: 'checkedIn', label: 'Checked In' },
    { key: 'checkedInAt', label: 'Checked In At' },
    { key: 'memberCount', label: 'Members' },
    { key: 'leaderName', label: 'Leader' },
    { key: 'leaderEmail', label: 'Email' },
    { key: 'leaderPhone', label: 'Phone' },
    { key: 'assignedPitchSlotId', label: 'Pitch Slot' },
  ] as const;

  const teamPdfCols = [
    { key: 'teamId', label: 'Team ID' },
    { key: 'teamName', label: 'Team Name' },
    { key: 'college', label: 'College' },
    { key: 'track', label: 'Track' },
    { key: 'registrationStatus', label: 'Status' },
    { key: 'checkedIn', label: 'Checked In' },
    { key: 'memberCount', label: 'Size' },
    { key: 'leaderName', label: 'Leader' },
    { key: 'leaderPhone', label: 'Phone' },
  ] as const;

  const couponCols = [
    { key: 'couponCode', label: 'Coupon Code' },
    { key: 'participantName', label: 'Participant' },
    { key: 'teamId', label: 'Team ID' },
    { key: 'teamName', label: 'Team Name' },
    { key: 'dietType', label: 'Diet Type' },
    { key: 'counterLocation', label: 'Counter' },
    { key: 'status', label: 'Status' },
    { key: 'redeemedAt', label: 'Redeemed At' },
  ] as const;

  const pitchingCols = [
    { key: 'sequenceNumber', label: 'Sequence' },
    { key: 'slotCode', label: 'Slot Code' },
    { key: 'teamId', label: 'Team ID' },
    { key: 'teamLabel', label: 'Team Name' },
    { key: 'reportingTime', label: 'Reporting Time' },
    { key: 'venue', label: 'Stage Venue' },
    { key: 'status', label: 'Queue State' },
  ] as const;

  const agendaCols = [
    { key: 'phaseNumber', label: 'Phase' },
    { key: 'timeLabel', label: 'Time' },
    { key: 'duration', label: 'Duration' },
    { key: 'title', label: 'Session Title' },
    { key: 'category', label: 'Category' },
    { key: 'venue', label: 'Venue' },
    { key: 'status', label: 'Status' },
  ] as const;

  const peopleCols = [
    { key: 'directoryType', label: 'Directory' },
    { key: 'code', label: 'Code' },
    { key: 'name', label: 'Name' },
    { key: 'roleTitle', label: 'Role / Designation' },
    { key: 'department', label: 'Department' },
    { key: 'phone', label: 'Phone' },
    { key: 'email', label: 'Email' },
    { key: 'linkedin', label: 'LinkedIn' },
    { key: 'location', label: 'Location' },
    { key: 'assignedTeamName', label: 'Assigned Team' },
  ] as const;

  const auditCols = [
    { key: 'createdAtLabel', label: 'Timestamp' },
    { key: 'actorName', label: 'Operator' },
    { key: 'module', label: 'Module' },
    { key: 'action', label: 'Action' },
    { key: 'target', label: 'Target' },
    { key: 'summary', label: 'Summary' },
  ] as const;

  const totalMembersCount = teams.reduce(
    (s, t) => s + (getTeamMemberDetails(t).length || t.memberCount),
    0,
  );

  const reportPacks = [
    {
      title: 'Registration Area — All Team Members',
      count: `${totalMembersCount} participants`,
      description: 'Every individual team member with USN, phone, email, department, college, ID verification, kit status, and check-in confirmation.',
      onExcel: () =>
        downloadExcel(
          'ignite2-registration-all-team-members.xlsx',
          'Team Members',
          [...MEMBER_EXPORT_HEADERS],
          buildMemberExportRows(teams),
        ),
      onPdf: () =>
        downloadPdf(
          'ignite2-registration-all-team-members.pdf',
          'Registration Area — All Team Members',
          `${teams.length} teams · ${totalMembersCount} participants`,
          [...MEMBER_PDF_HEADERS],
          buildMemberExportRows(teams),
        ),
    },
    {
      title: 'Finalist Teams & Check-In Roster',
      count: `${teams.length} teams`,
      description: 'Complete team IDs, institutions, tracks, project titles, leaders, and check-in statuses.',
      onExcel: () =>
        downloadExcel(
          'ignite2-teams-report.xlsx',
          'Finalist Teams',
          teamExcelCols,
          teams.map((t) => ({ ...t, checkedInAt: t.checkedInAt || '' })),
        ),
      onPdf: () =>
        downloadPdf(
          'ignite2-teams-report.pdf',
          'Finalist Teams & Check-In Roster',
          `${teams.length} finalist teams · ${teams.filter((t) => t.checkedIn).length} checked in`,
          teamPdfCols,
          teams.map((t) => ({ ...t })),
        ),
    },
    {
      title: 'Hospitality & Meal Coupon Ledger',
      count: `${foodCoupons.length} passes`,
      description: 'Individual meal coupon codes, dietary preferences, counter locations, and redemption timestamps.',
      onExcel: () =>
        downloadExcel(
          'ignite2-coupons-report.xlsx',
          'Food Coupons',
          couponCols,
          foodCoupons.map((c) => ({ ...c })),
        ),
      onPdf: () =>
        downloadPdf(
          'ignite2-coupons-report.pdf',
          'Hospitality & Meal Coupon Ledger',
          `${foodCoupons.length} passes · ${foodCoupons.filter((c) => c.status === 'Redeemed').length} redeemed`,
          couponCols,
          foodCoupons.map((c) => ({ ...c })),
        ),
    },
    {
      title: 'Evaluation Pitching Queue & Agenda',
      count: `${pitchingSlots.length} slots · ${timeline.length} sessions`,
      description: 'Stage Alpha and Stage Beta evaluation sequence, reporting times, and 16-session offline schedule.',
      onExcel: () =>
        downloadMultiSheetExcel('ignite2-pitching-and-agenda.xlsx', [
          {
            sheetName: 'Pitching Slots',
            columns: [...pitchingCols],
            rows: pitchingSlots.map((s) => ({ ...s })),
          },
          {
            sheetName: 'Event Agenda',
            columns: [...agendaCols],
            rows: timeline.map((t) => ({ ...t })),
          },
        ]),
      onPdf: () =>
        downloadPdf(
          'ignite2-pitching-report.pdf',
          'Evaluation Pitching Queue',
          `${pitchingSlots.length} stage slot(s) · Stage Alpha & Stage Beta`,
          pitchingCols,
          pitchingSlots.map((s) => ({ ...s })),
        ),
    },
    {
      title: 'Full Portal Workbook & Audit Log',
      count: `${people.length} personnel · ${auditLogs.length} logs`,
      description: 'Multi-sheet Excel workbook covering all IGNITE 2.0 tabs, plus formatted PDF of the portal audit log.',
      onExcel: () =>
        downloadMultiSheetExcel('ignite2-full-portal-workbook.xlsx', [
          {
            sheetName: 'Team Members',
            columns: [...MEMBER_EXPORT_HEADERS],
            rows: buildMemberExportRows(teams),
          },
          {
            sheetName: 'Teams',
            columns: [...teamExcelCols],
            rows: teams.map((t) => ({ ...t, checkedInAt: t.checkedInAt || '' })),
          },
          {
            sheetName: 'Food Coupons',
            columns: [...couponCols],
            rows: foodCoupons.map((c) => ({ ...c })),
          },
          {
            sheetName: 'Pitching',
            columns: [...pitchingCols],
            rows: pitchingSlots.map((s) => ({ ...s })),
          },
          {
            sheetName: 'Agenda',
            columns: [...agendaCols],
            rows: timeline.map((t) => ({ ...t })),
          },
          {
            sheetName: 'Judges & Staff',
            columns: [...peopleCols],
            rows: people.map((p) => ({ ...p, linkedin: p.linkedin || '' })),
          },
          {
            sheetName: 'Audit Log',
            columns: [...auditCols],
            rows: auditLogs.map((l) => ({ ...l })),
          },
        ]),
      onPdf: () =>
        downloadPdf(
          'ignite2-audit-log.pdf',
          'Admin Portal Audit Log',
          `${auditLogs.length} recorded administrative action(s) · ${announcements.length} notices · ${helpDesk.length} help desk entries`,
          auditCols,
          auditLogs.map((l) => ({ ...l })),
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight">
            Reports &amp; Event Configuration
          </h2>
          <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            Export operational Excel (.xlsx) or PDF reports or update global IGNITE 2.0 metadata
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={LIVE_PORTAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="no-print inline-flex h-11 items-center gap-2 rounded-lg border border-[rgba(26,23,21,0.14)] bg-white px-4 text-xs font-medium text-[#7C5A43] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#C49A7B] dark:hover:bg-[#27211D]"
          >
            <ExternalLink className="h-4 w-4" />
            <span>Finalist Portal</span>
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex h-11 items-center gap-2 rounded-lg border border-[rgba(26,23,21,0.14)] bg-white px-4 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
          >
            <Printer className="h-4 w-4" />
            <span>Print Summary</span>
          </button>
        </div>
      </div>

      {/* Export Center Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {reportPacks.map((pack) => (
          <div
            key={pack.title}
            className="flex flex-col justify-between rounded-xl border border-[rgba(26,23,21,0.1)] bg-white p-5 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]"
          >
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                  {pack.title}
                </h3>
                <span className="font-mono-num shrink-0 text-[11px] text-[#7C5A43] dark:text-[#C49A7B]">
                  {pack.count}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#6B5E53] dark:text-[#A89B8E]">
                {pack.description}
              </p>
            </div>
            <div className="no-print mt-4 flex flex-wrap items-center gap-2.5 border-t border-[rgba(26,23,21,0.08)] pt-4 dark:border-[rgba(245,241,235,0.08)]">
              <button
                type="button"
                onClick={pack.onExcel}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#231F1D] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Download Excel</span>
              </button>
              <button
                type="button"
                onClick={pack.onPdf}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[rgba(26,23,21,0.14)] px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Download PDF</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Global Event Metadata Editor */}
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]"
      >
        <div className="border-b border-[rgba(26,23,21,0.1)] pb-4 dark:border-[rgba(245,241,235,0.1)]">
          <h3 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
            IGNITE 2.0 Global Portal Settings
          </h3>
          <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            Controls competition branding, countdown target, venue, and official organizer contact details
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={LABEL_CLASS}>Event Name</label>
            <input
              maxLength={80}
              value={form.eventName}
              onChange={(e) => setForm({ ...form, eventName: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Subtitle</label>
            <input
              maxLength={120}
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>Tagline</label>
            <input
              maxLength={200}
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Competition Date Display</label>
            <input
              maxLength={80}
              value={form.eventDateDisplay}
              onChange={(e) => setForm({ ...form, eventDateDisplay: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Countdown Target (ISO Timestamp)</label>
            <input
              maxLength={40}
              value={form.eventDateISO}
              onChange={(e) => setForm({ ...form, eventDateISO: e.target.value })}
              className={`${INPUT_CLASS} font-mono-num`}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Primary Venue</label>
            <input
              maxLength={160}
              value={form.venueDisplay}
              onChange={(e) => setForm({ ...form, venueDisplay: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Total Finalist Team Capacity</label>
            <input
              type="number"
              min={1}
              max={500}
              value={form.totalFinalistTeams}
              onChange={(e) => setForm({ ...form, totalFinalistTeams: Number(e.target.value) })}
              className={`${INPUT_CLASS} font-mono-num`}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Organizing Institution</label>
            <input
              maxLength={160}
              value={form.institutionName}
              onChange={(e) => setForm({ ...form, institutionName: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Department / Centre</label>
            <input
              maxLength={160}
              value={form.departmentName}
              onChange={(e) => setForm({ ...form, departmentName: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Organizer Email</label>
            <input
              type="email"
              maxLength={160}
              value={form.organizerEmail}
              onChange={(e) => setForm({ ...form, organizerEmail: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className={LABEL_CLASS}>Organizer Phone</label>
            <input
              maxLength={32}
              value={form.organizerPhone}
              onChange={(e) => setForm({ ...form, organizerPhone: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="no-print mt-6 flex justify-end border-t border-[rgba(26,23,21,0.1)] pt-4 dark:border-[rgba(245,241,235,0.1)]">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#231F1D] px-5 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] disabled:opacity-60 dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving Settings...' : 'Save Configuration'}</span>
          </button>
        </div>
      </form>

      {/* Recent Admin Activity */}
      <div className="overflow-hidden rounded-xl border border-[rgba(26,23,21,0.1)] bg-white dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
        <div className="border-b border-[rgba(26,23,21,0.1)] px-5 py-4 dark:border-[rgba(245,241,235,0.1)]">
          <h3 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
            Recent Admin Activity
          </h3>
          <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            Latest changes recorded across schedule, teams, coupons, and broadcasts
          </p>
        </div>
        <div className="divide-y divide-[rgba(26,23,21,0.07)] dark:divide-[rgba(245,241,235,0.08)]">
          {auditLogs.slice(0, 12).map((log) => (
            <div
              key={log.id}
              className="flex flex-col justify-between gap-1 px-5 py-3 text-xs sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <span className="font-medium text-[#7C5A43] dark:text-[#C49A7B]">{log.module}</span>
                <span className="mx-1.5 text-[#6B5E53]/50" aria-hidden="true">·</span>
                <span className="font-medium text-[#1A1715] dark:text-[#F5F1EB]">{log.action}</span>
                <span className="mx-1.5 text-[#6B5E53]/50" aria-hidden="true">·</span>
                <span className="text-[#6B5E53] dark:text-[#A89B8E]">{log.summary}</span>
              </div>
              <span className="font-mono-num shrink-0 text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                {log.createdAtLabel}
              </span>
            </div>
          ))}
          {auditLogs.length === 0 && (
            <div className="px-5 py-8 text-center text-xs text-[#6B5E53] dark:text-[#A89B8E]">
              No activity recorded yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
