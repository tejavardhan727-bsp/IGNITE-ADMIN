import React, { useMemo } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  Megaphone,
  Mic2,
  QrCode,
  UserCog,
  Users,
} from 'lucide-react';
import { downloadExcel, downloadPdf } from '../../utils/exportUtils';
import {
  getTeamMemberDetails,
  type AnnouncementDoc,
  type AuditLogDoc,
  type DirectoryPersonDoc,
  type EventConfigDoc,
  type FoodCouponDoc,
  type NavSection,
  type PitchingSlotDoc,
  type TeamDoc,
  type TimelineDoc,
} from '../../types/admin';

interface OverviewViewProps {
  eventConfig: EventConfigDoc;
  teams: TeamDoc[];
  timeline: TimelineDoc[];
  pitchingSlots: PitchingSlotDoc[];
  foodCoupons: FoodCouponDoc[];
  announcements: AnnouncementDoc[];
  people: DirectoryPersonDoc[];
  auditLogs: AuditLogDoc[];
  dataLoading: boolean;
  onNavigate: (section: NavSection) => void;
  onOpenQrScanner: () => void;
  onOpenTeamDetails: (teamId: string) => void;
  onToggleTeamCheckIn: (team: TeamDoc) => Promise<void>;
  onUpdateTimelineStatus: (event: TimelineDoc, status: TimelineDoc['status']) => Promise<void>;
}

export function OverviewView({
  eventConfig,
  teams,
  timeline,
  pitchingSlots,
  foodCoupons,
  announcements,
  people,
  auditLogs,
  dataLoading,
  onNavigate,
  onOpenQrScanner,
  onOpenTeamDetails,
  onToggleTeamCheckIn,
  onUpdateTimelineStatus,
}: OverviewViewProps) {
  const stats = useMemo(() => {
    const checkedInTeams = teams.filter((t) => t.checkedIn).length;
    const pendingTeams = teams.filter((t) => !t.checkedIn);
    const kitsIssued = teams.filter((t) => t.kitIssued).length;

    let totalParticipants = 0;
    let verifiedParticipants = 0;
    let checkedInParticipants = 0;
    teams.forEach((team) => {
      const members = getTeamMemberDetails(team);
      const count = members.length || team.memberCount;
      totalParticipants += count;
      verifiedParticipants += members.filter((m) => m.idVerified).length;
      checkedInParticipants += members.filter((m) => m.checkedIn).length;
    });

    const redeemedCoupons = foodCoupons.filter((c) => c.status === 'Redeemed').length;
    const vegCoupons = foodCoupons.filter((c) => c.dietType === 'Veg').length;
    const nonVegCoupons = foodCoupons.filter((c) => c.dietType === 'Non-Veg').length;

    const volunteers = people.filter((p) => p.directoryType === 'Volunteer');
    const assignedVolunteers = volunteers.filter(
      (v) => Boolean(v.assignedTeamId || v.assignedTeamName),
    ).length;
    const judges = people.filter((p) => p.directoryType === 'Judge').length;

    const completedSlots = pitchingSlots.filter((s) => s.status === 'Previous').length;
    const activeSlot = pitchingSlots.find((s) => s.status === 'Assigned');

    const sortedTimeline = [...timeline].sort((a, b) => a.sortOrder - b.sortOrder);
    const completedSessions = sortedTimeline.filter((s) => s.status === 'Completed').length;
    const liveSession = sortedTimeline.find((s) => s.status === 'Live') || null;
    const upcomingSessions = sortedTimeline.filter((s) => s.status === 'Upcoming').slice(0, 3);

    const trackMap = new Map<
      string,
      { track: string; total: number; checkedIn: number; participants: number }
    >();
    teams.forEach((t) => {
      const key = (t.track || 'General').trim();
      const prev = trackMap.get(key) || { track: key, total: 0, checkedIn: 0, participants: 0 };
      const memberCount = getTeamMemberDetails(t).length || t.memberCount;
      trackMap.set(key, {
        track: key,
        total: prev.total + 1,
        checkedIn: prev.checkedIn + (t.checkedIn ? 1 : 0),
        participants: prev.participants + memberCount,
      });
    });

    const tracks = Array.from(trackMap.values()).sort((a, b) => b.total - a.total);

    return {
      checkedInTeams,
      pendingTeams,
      kitsIssued,
      totalParticipants,
      verifiedParticipants,
      checkedInParticipants,
      redeemedCoupons,
      vegCoupons,
      nonVegCoupons,
      volunteersCount: volunteers.length,
      assignedVolunteers,
      judgesCount: judges,
      completedSlots,
      activeSlot,
      completedSessions,
      liveSession,
      upcomingSessions,
      tracks,
      checkInRate: teams.length > 0 ? Math.round((checkedInTeams / teams.length) * 100) : 0,
      couponRate:
        foodCoupons.length > 0 ? Math.round((redeemedCoupons / foodCoupons.length) * 100) : 0,
    };
  }, [teams, timeline, pitchingSlots, foodCoupons, people]);

  const summaryRows = useMemo(
    () => [
      {
        metric: 'Finalist Teams Checked In',
        value: `${stats.checkedInTeams} / ${teams.length}`,
        detail: `${stats.checkInRate}% checked in · ${stats.kitsIssued} kits issued`,
      },
      {
        metric: 'Registered Participants',
        value: `${stats.totalParticipants}`,
        detail: `${stats.verifiedParticipants} ID verified · ${stats.checkedInParticipants} checked in`,
      },
      {
        metric: 'Food Coupons Redeemed',
        value: `${stats.redeemedCoupons} / ${foodCoupons.length}`,
        detail: `${stats.couponRate}% redeemed · ${stats.vegCoupons} Veg · ${stats.nonVegCoupons} Non-Veg`,
      },
      {
        metric: 'Pitching Queue Progress',
        value: `${stats.completedSlots} / ${pitchingSlots.length}`,
        detail: stats.activeSlot
          ? `On stage: ${stats.activeSlot.teamLabel} (${stats.activeSlot.venue})`
          : 'No slot currently active on stage',
      },
      {
        metric: 'Event Agenda Sessions',
        value: `${stats.completedSessions} / ${timeline.length}`,
        detail: stats.liveSession
          ? `Live now: ${stats.liveSession.title} (${stats.liveSession.timeLabel})`
          : 'No session marked live',
      },
      {
        metric: 'Volunteers & Jury',
        value: `${stats.volunteersCount} Volunteers · ${stats.judgesCount} Judges`,
        detail: `${stats.assignedVolunteers} volunteers assigned to teams`,
      },
    ],
    [stats, teams.length, foodCoupons.length, pitchingSlots.length, timeline.length],
  );

  const summaryCols = [
    { key: 'metric', label: 'Operational Metric' },
    { key: 'value', label: 'Current Value' },
    { key: 'detail', label: 'Operational Breakdown' },
  ] as const;

  const handleExportExcel = () => {
    downloadExcel('ignite2-overview-summary.xlsx', 'Overview Summary', summaryCols, summaryRows);
  };

  const handleExportPdf = () => {
    downloadPdf(
      'ignite2-overview-summary.pdf',
      `${eventConfig.eventName || 'IGNITE 2.0'} — Operations Overview`,
      `${eventConfig.eventDateDisplay} · ${eventConfig.venueDisplay}`,
      summaryCols,
      summaryRows,
    );
  };

  const recentAnnouncements = useMemo(() => announcements.slice(0, 3), [announcements]);
  const recentLogs = useMemo(() => auditLogs.slice(0, 6), [auditLogs]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[rgba(26,23,21,0.1)] pb-5 sm:flex-row sm:items-end dark:border-[rgba(245,241,235,0.1)]">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#7C5A43] dark:text-[#C49A7B]">
            {eventConfig.eventDateDisplay || 'Grand Finale'} ·{' '}
            {eventConfig.venueDisplay || 'AICTE IDEA Lab, PESCE, Mandya'}
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-balance">
            Operations Overview
          </h2>
          <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            {teams.length} finalist teams · {stats.totalParticipants} participants ·{' '}
            {stats.volunteersCount} volunteers · {timeline.length} scheduled sessions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('registration')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#231F1D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
          >
            <ClipboardCheck className="h-4 w-4" />
            <span>Registration Desk</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
          >
            <FileText className="h-4 w-4" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* 4-Column Operational KPI Strip */}
      {dataLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-xl border border-[rgba(26,23,21,0.1)] bg-white p-5 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* KPI 1: Registration Check-In */}
          <button
            type="button"
            onClick={() => onNavigate('registration')}
            className="group flex flex-col justify-between rounded-xl border border-[rgba(26,23,21,0.1)] bg-white p-5 text-left transition-colors hover:border-[#7C5A43]/50 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17] dark:hover:border-[#C49A7B]/50"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#6B5E53] dark:text-[#A89B8E]">
                Teams Checked In
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#7C5A43] opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100 dark:text-[#C49A7B]" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono-num font-display text-2xl font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                {stats.checkedInTeams}
              </span>
              <span className="font-mono-num text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                / {teams.length} teams
              </span>
            </div>
            <div className="mt-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F3EFEA] dark:bg-[#27211D]">
                <div
                  className="h-full rounded-full bg-[#3B6249] transition-all dark:bg-[#6FA684]"
                  style={{ width: `${stats.checkInRate}%` }}
                />
              </div>
              <p className="mt-2 font-mono-num text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                {stats.checkInRate}% arrived · {stats.pendingTeams.length} pending
              </p>
            </div>
          </button>

          {/* KPI 2: Participants */}
          <button
            type="button"
            onClick={() => onNavigate('teams')}
            className="group flex flex-col justify-between rounded-xl border border-[rgba(26,23,21,0.1)] bg-white p-5 text-left transition-colors hover:border-[#7C5A43]/50 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17] dark:hover:border-[#C49A7B]/50"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#6B5E53] dark:text-[#A89B8E]">
                Participants &amp; Kits
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#7C5A43] opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100 dark:text-[#C49A7B]" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono-num font-display text-2xl font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                {stats.totalParticipants}
              </span>
              <span className="text-xs text-[#6B5E53] dark:text-[#A89B8E]">finalists</span>
            </div>
            <p className="mt-3 font-mono-num text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
              {stats.verifiedParticipants} ID verified · {stats.kitsIssued}/{teams.length} kits issued
            </p>
          </button>

          {/* KPI 3: Food Coupons */}
          <button
            type="button"
            onClick={() => onNavigate('coupons')}
            className="group flex flex-col justify-between rounded-xl border border-[rgba(26,23,21,0.1)] bg-white p-5 text-left transition-colors hover:border-[#7C5A43]/50 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17] dark:hover:border-[#C49A7B]/50"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#6B5E53] dark:text-[#A89B8E]">
                Food Coupons Redeemed
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#7C5A43] opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100 dark:text-[#C49A7B]" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono-num font-display text-2xl font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                {stats.redeemedCoupons}
              </span>
              <span className="font-mono-num text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                / {foodCoupons.length} passes
              </span>
            </div>
            <div className="mt-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F3EFEA] dark:bg-[#27211D]">
                <div
                  className="h-full rounded-full bg-[#7C5A43] transition-all dark:bg-[#C49A7B]"
                  style={{ width: `${stats.couponRate}%` }}
                />
              </div>
              <p className="mt-2 font-mono-num text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                {stats.vegCoupons} Veg · {stats.nonVegCoupons} Non-Veg
              </p>
            </div>
          </button>

          {/* KPI 4: Pitching & Volunteers */}
          <button
            type="button"
            onClick={() => onNavigate('pitching')}
            className="group flex flex-col justify-between rounded-xl border border-[rgba(26,23,21,0.1)] bg-white p-5 text-left transition-colors hover:border-[#7C5A43]/50 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17] dark:hover:border-[#C49A7B]/50"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#6B5E53] dark:text-[#A89B8E]">
                Pitching &amp; Crew
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#7C5A43] opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100 dark:text-[#C49A7B]" />
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono-num font-display text-2xl font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                {stats.completedSlots}
              </span>
              <span className="font-mono-num text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                / {pitchingSlots.length} pitches done
              </span>
            </div>
            <p className="mt-3 font-mono-num text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
              {stats.assignedVolunteers}/{stats.volunteersCount} volunteers · {stats.judgesCount} judges
            </p>
          </button>
        </div>
      )}

      {/* Main 2-Column Operational Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Live Agenda & Track Breakdown */}
        <section className="flex flex-col justify-between rounded-xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 lg:col-span-7 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(26,23,21,0.08)] pb-4 dark:border-[rgba(245,241,235,0.08)]">
              <div>
                <h3 className="font-display text-base font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                  Live Schedule &amp; Stage Queue
                </h3>
                <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                  {stats.completedSessions} of {timeline.length} agenda sessions completed
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('timeline')}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[rgba(26,23,21,0.14)] px-3 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
              >
                <CalendarClock className="h-3.5 w-3.5" />
                <span>Manage Timeline</span>
              </button>
            </div>

            {/* Active Session */}
            <div className="mt-4">
              <p className="text-xs font-medium text-[#7C5A43] dark:text-[#C49A7B]">
                Current Live Session
              </p>
              {stats.liveSession ? (
                <div className="mt-2 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <p className="font-display text-base font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                      {stats.liveSession.title}
                    </p>
                    <p className="mt-0.5 font-mono-num text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                      {stats.liveSession.timeLabel} · {stats.liveSession.venue} ·{' '}
                      <span className="font-medium text-[#A62626] dark:text-[#C94A4A]">Live</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateTimelineStatus(stats.liveSession!, 'Completed')}
                    className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#231F1D] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Mark Completed</span>
                  </button>
                </div>
              ) : (
                <p className="mt-2 text-sm text-[#6B5E53] dark:text-[#A89B8E]">
                  No agenda session is currently marked live. Start the next session below or open the Event Timeline.
                </p>
              )}
            </div>

            {/* Next Up Sessions */}
            {stats.upcomingSessions.length > 0 && (
              <div className="mt-5 border-t border-[rgba(26,23,21,0.08)] pt-4 dark:border-[rgba(245,241,235,0.08)]">
                <p className="text-xs font-medium text-[#6B5E53] dark:text-[#A89B8E]">
                  Up Next on Agenda
                </p>
                <div className="mt-2 divide-y divide-[rgba(26,23,21,0.08)] dark:divide-[rgba(245,241,235,0.08)]">
                  {stats.upcomingSessions.map((session) => (
                    <div
                      key={session.id}
                      className="flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#1A1715] dark:text-[#F5F1EB]">
                          {session.title}
                        </p>
                        <p className="font-mono-num text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                          {session.timeLabel} · {session.venue} · {session.category}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUpdateTimelineStatus(session, 'Live')}
                        className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-[rgba(26,23,21,0.14)] px-3 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
                      >
                        Start Session
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Track Readiness Breakdown */}
          <div className="mt-6 border-t border-[rgba(26,23,21,0.08)] pt-5 dark:border-[rgba(245,241,235,0.08)]">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                Check-In Progress by Track
              </h4>
              <span className="font-mono-num text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                {stats.tracks.length} tracks
              </span>
            </div>

            {stats.tracks.length === 0 ? (
              <p className="mt-3 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                No teams loaded yet. Add teams in Finalist Teams or Registration Area to see track breakdowns.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {stats.tracks.map((item) => {
                  const pct = item.total > 0 ? Math.round((item.checkedIn / item.total) * 100) : 0;
                  return (
                    <div key={item.track}>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="truncate font-medium text-[#1A1715] dark:text-[#F5F1EB]">
                          {item.track}
                        </span>
                        <span className="font-mono-num shrink-0 text-[#6B5E53] dark:text-[#A89B8E]">
                          {item.checkedIn}/{item.total} teams · {item.participants} members
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F3EFEA] dark:bg-[#27211D]">
                        <div
                          className="h-full rounded-full bg-[#231F1D] transition-all dark:bg-[#C49A7B]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Pending Check-Ins & Quick Operations */}
        <section className="flex flex-col justify-between rounded-xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 lg:col-span-5 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-[rgba(26,23,21,0.08)] pb-4 dark:border-[rgba(245,241,235,0.08)]">
              <div>
                <h3 className="font-display text-base font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                  Pending Check-Ins
                </h3>
                <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                  {stats.pendingTeams.length === 0
                    ? 'All finalist teams are checked in'
                    : `${stats.pendingTeams.length} team${stats.pendingTeams.length === 1 ? '' : 's'} awaiting desk confirmation`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('registration')}
                className="text-xs font-medium text-[#7C5A43] hover:text-[#1A1715] whitespace-nowrap dark:text-[#C49A7B] dark:hover:text-[#F5F1EB]"
              >
                View all
              </button>
            </div>

            {stats.pendingTeams.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm font-medium text-[#3B6249] dark:text-[#6FA684]">
                  100% Check-In Complete
                </p>
                <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                  Every registered finalist team has confirmed arrival at the Registration Area.
                </p>
              </div>
            ) : (
              <div className="mt-2 divide-y divide-[rgba(26,23,21,0.08)] dark:divide-[rgba(245,241,235,0.08)]">
                {stats.pendingTeams.slice(0, 5).map((team) => (
                  <div
                    key={team.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenTeamDetails(team.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-sm font-medium text-[#1A1715] hover:underline dark:text-[#F5F1EB]">
                        {team.teamName}
                      </p>
                      <p className="truncate font-mono-num text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                        {team.teamId} · {team.track} · {team.leaderName || 'No leader set'}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleTeamCheckIn(team)}
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[rgba(26,23,21,0.14)] px-3 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#3B6249] hover:border-[#3B6249] hover:text-white whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:text-[#F5F1EB] dark:hover:bg-[#6FA684] dark:hover:border-[#6FA684] dark:hover:text-[#161311]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Check In</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Operations Shortcuts */}
          <div className="mt-6 border-t border-[rgba(26,23,21,0.08)] pt-5 dark:border-[rgba(245,241,235,0.08)]">
            <h4 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
              Quick Operations
            </h4>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenQrScanner}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#A62626] px-3 text-xs font-medium text-white transition-colors hover:bg-[#8C1F1F] whitespace-nowrap dark:bg-[#C94A4A] dark:hover:bg-[#B23E3E]"
              >
                <QrCode className="h-4 w-4" />
                <span>Scan Food QR</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('assigned-volunteers')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[rgba(26,23,21,0.14)] px-3 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
              >
                <UserCog className="h-4 w-4" />
                <span>Volunteers</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('pitching')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[rgba(26,23,21,0.14)] px-3 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
              >
                <Mic2 className="h-4 w-4" />
                <span>Pitching Queue</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('teams')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[rgba(26,23,21,0.14)] px-3 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
              >
                <Users className="h-4 w-4" />
                <span>Finalist Roster</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Row: Announcements & Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Announcements */}
        <section className="rounded-xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 lg:col-span-5 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
          <div className="flex items-center justify-between gap-2 border-b border-[rgba(26,23,21,0.08)] pb-3.5 dark:border-[rgba(245,241,235,0.08)]">
            <h3 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
              Latest Announcements
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('announcements')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#7C5A43] hover:text-[#1A1715] whitespace-nowrap dark:text-[#C49A7B] dark:hover:text-[#F5F1EB]"
            >
              <Megaphone className="h-3.5 w-3.5" />
              <span>Post Notice</span>
            </button>
          </div>
          {recentAnnouncements.length === 0 ? (
            <p className="mt-4 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
              No announcements posted yet.
            </p>
          ) : (
            <div className="mt-2 divide-y divide-[rgba(26,23,21,0.08)] dark:divide-[rgba(245,241,235,0.08)]">
              {recentAnnouncements.map((item) => (
                <div key={item.id} className="py-3">
                  <p className="text-sm font-medium text-[#1A1715] dark:text-[#F5F1EB]">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                    {item.priority} · {item.category} · {item.timestampLabel}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#6B5E53] dark:text-[#A89B8E]">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Admin Activity */}
        <section className="rounded-xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 lg:col-span-7 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
          <div className="flex items-center justify-between gap-2 border-b border-[rgba(26,23,21,0.08)] pb-3.5 dark:border-[rgba(245,241,235,0.08)]">
            <h3 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
              Recent Administrative Activity
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-[#7C5A43] hover:text-[#1A1715] whitespace-nowrap dark:text-[#C49A7B] dark:hover:text-[#F5F1EB]"
            >
              Full Audit &amp; Reports
            </button>
          </div>
          {recentLogs.length === 0 ? (
            <p className="mt-4 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
              Actions such as team check-ins, coupon redemptions, and agenda updates will appear here.
            </p>
          ) : (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[rgba(26,23,21,0.08)] text-[#6B5E53] dark:border-[rgba(245,241,235,0.08)] dark:text-[#A89B8E]">
                    <th className="py-2 pr-3 font-medium">Time</th>
                    <th className="py-2 pr-3 font-medium">Module</th>
                    <th className="py-2 pr-3 font-medium">Action</th>
                    <th className="py-2 font-medium">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(26,23,21,0.06)] dark:divide-[rgba(245,241,235,0.06)]">
                  {recentLogs.map((log) => (
                    <tr
                      key={log.id}
                      className="transition-colors hover:bg-[#FAF8F5] dark:hover:bg-[#27211D]/60"
                    >
                      <td className="py-2.5 pr-3 font-mono-num whitespace-nowrap text-[#6B5E53] dark:text-[#A89B8E]">
                        {log.createdAtLabel}
                      </td>
                      <td className="py-2.5 pr-3 font-medium whitespace-nowrap text-[#7C5A43] dark:text-[#C49A7B]">
                        {log.module}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap text-[#1A1715] dark:text-[#F5F1EB]">
                        {log.action}
                      </td>
                      <td className="py-2.5 text-[#6B5E53] dark:text-[#A89B8E]">
                        {log.summary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
