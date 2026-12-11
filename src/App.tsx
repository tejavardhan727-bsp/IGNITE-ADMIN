import React, { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileBarChart,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Mic2,
  Moon,
  QrCode,
  Sun,
  UserCheck,
  UserCog,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useTheme } from './context/ThemeContext';
import { useAdminData } from './hooks/useAdminData';
import { OverviewView } from './components/views/OverviewView';
import { TimelineView } from './components/views/TimelineView';
import { TeamsView } from './components/views/TeamsView';
import { TeamDetailsView } from './components/views/TeamDetailsView';
import { AssignedVolunteerView } from './components/views/AssignedVolunteerView';
import { PitchingView } from './components/views/PitchingView';
import { CouponsView } from './components/views/CouponsView';
import { AnnouncementsView } from './components/views/AnnouncementsView';
import { PeopleView } from './components/views/PeopleView';
import { HelpDeskView } from './components/views/HelpDeskView';
import { ReportsSettingsView } from './components/views/ReportsSettingsView';
import { LogoutView } from './components/views/LogoutView';
import type { NavSection } from './types/admin';

interface NavGroup {
  label: string;
  items: {
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operations',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'timeline', label: 'Event Timeline', icon: CalendarClock },
      { id: 'registration', label: 'Registration Area', icon: ClipboardCheck },
      { id: 'teams', label: 'Finalist Teams', icon: Users },
      { id: 'assigned-volunteers', label: 'Assigned Volunteers', icon: UserCog },
      { id: 'pitching', label: 'Pitching Slots', icon: Mic2 },
      { id: 'coupons', label: 'Food Coupons', icon: UtensilsCrossed },
    ],
  },
  {
    label: 'Portal Content',
    items: [
      { id: 'announcements', label: 'Announcements', icon: Megaphone },
      { id: 'people', label: 'Judges & Staff', icon: UserCheck },
      { id: 'helpdesk', label: 'Help Desk & FAQs', icon: HelpCircle },
    ],
  },
  {
    label: 'Export & Config',
    items: [
      { id: 'reports', label: 'Reports & Settings', icon: FileBarChart },
      { id: 'logout', label: 'Log Out', icon: LogOut },
    ],
  },
];

const SECTION_LABELS: Record<NavSection, string> = {
  overview: 'Overview',
  timeline: 'Event Timeline',
  registration: 'Registration Area',
  teams: 'Finalist Teams',
  'assigned-volunteers': 'Assigned Volunteers',
  pitching: 'Pitching Slots',
  coupons: 'Food Coupons',
  announcements: 'Announcements',
  people: 'Judges & Staff',
  helpdesk: 'Help Desk & FAQs',
  reports: 'Reports & Settings',
  logout: 'Log Out',
};

const MORE_SECTIONS = new Set<NavSection>([
  'teams',
  'assigned-volunteers',
  'pitching',
  'announcements',
  'people',
  'helpdesk',
  'reports',
  'logout',
]);

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const data = useAdminData();
  const [authenticated, setAuthenticated] = useState(() => Boolean(window.localStorage.getItem('ignite_admin_access_token')));
  const [signedOutScreen, setSignedOutScreen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [loginEmail, setLoginEmail] = useState('tejavardhan017@gmail.com');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  const handleAdminLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoginBusy(true);
    setLoginError('');
    try {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.msg || result.message || 'Sign-in failed. Check your Supabase Auth account and password.');
      if ((result.user?.email || '').toLowerCase() !== 'tejavardhan017@gmail.com') {
        await fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/logout`, {
          method: 'POST',
          headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${result.access_token}` },
        });
        throw new Error('This account is not authorized for the IGNITE admin portal.');
      }
      window.localStorage.setItem('ignite_admin_access_token', result.access_token);
      if (result.refresh_token) window.localStorage.setItem('ignite_admin_refresh_token', result.refresh_token);
      window.location.reload();
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'Could not sign in.');
    } finally {
      setLoginBusy(false);
    }
  };

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [previousSection, setPreviousSection] = useState<NavSection>('overview');
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [openScannerToken, setOpenScannerToken] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navigate = (section: NavSection) => {
    if (section === 'logout' && activeSection !== 'logout') {
      setPreviousSection(activeSection);
    }
    setActiveSection(section);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const openQrScannerDirect = () => {
    navigate('coupons');
    setOpenScannerToken((prev) => prev + 1);
  };

  const openTeamDetails = (teamId: string) => {
    setSelectedTeamId(teamId);
    navigate('registration');
  };

  const handleAdminLogout = async (clearLocalCache: boolean) => {
    setLoggingOut(true);
    try {
      const token = window.localStorage.getItem('ignite_admin_access_token');
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      if (token && supabaseUrl && supabaseKey) {
        await fetch(`${supabaseUrl}/auth/v1/logout`, {
          method: 'POST',
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${token}`,
          },
        }).catch(() => {});
      }
      window.localStorage.removeItem('ignite_admin_access_token');
      window.localStorage.removeItem('ignite_admin_refresh_token');
      if (clearLocalCache) {
        window.localStorage.removeItem('ignite2_admin_portal_v1');
      }
      setLoginPassword('');
      setLoginError('');
      setActiveSection('overview');
      setAuthenticated(false);
      setSignedOutScreen(true);
    } finally {
      setLoggingOut(false);
    }
  };

  if (!authenticated && signedOutScreen) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] px-5 py-10 text-[#1A1715] dark:bg-[#12100E] dark:text-[#F5F1EB]">
        <div className="w-full max-w-md rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-7 text-center sm:p-9 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F3EFEA] text-[#3B6249] dark:bg-[#27211D] dark:text-[#6FA684]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="mt-5 text-xs font-semibold tracking-[0.2em] text-[#7C5A43] dark:text-[#C49A7B]">
            IGNITE 2.0 ADMIN
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight">
            You are signed out
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#6B5E53] dark:text-[#A89B8E]">
            Your administrator session has been safely closed on this browser. You can sign back in whenever you need to manage the event.
          </p>
          <button
            type="button"
            onClick={() => setSignedOutScreen(false)}
            className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#231F1D] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#3A322E] dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
          >
            Return to Admin Sign In
          </button>
          <a
            href="https://pesceignite2finale.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#7C5A43] hover:text-[#1A1715] dark:text-[#C49A7B] dark:hover:text-[#F5F1EB]"
          >
            <span>Open Finalist Portal</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F1EB] px-5 py-10 text-[#1A1715] dark:bg-[#100E0D] dark:text-[#F5F1EB]">
        <form onSubmit={handleAdminLogin} className="w-full max-w-md rounded-2xl border border-black/10 bg-white p-7 shadow-xl dark:border-white/10 dark:bg-[#1A1715] sm:p-9">
          <div className="mb-7">
            <div className="text-xs font-semibold tracking-[0.22em] text-[#A62626]">IGNITE 2.0</div>
            <h1 className="mt-2 font-display text-3xl font-semibold">Admin sign in</h1>
            <p className="mt-2 text-sm text-[#6B5E53] dark:text-[#A89B8E]">Sign in with the authorized Supabase administrator account to publish updates to the participant portal.</p>
          </div>
          <label className="mb-1.5 block text-xs font-semibold">Admin email</label>
          <input type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} className="mb-4 h-11 w-full rounded-lg border border-black/15 bg-transparent px-3 text-sm outline-none focus:border-[#A62626] dark:border-white/15" />
          <label className="mb-1.5 block text-xs font-semibold">Password</label>
          <input type="password" required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} className="h-11 w-full rounded-lg border border-black/15 bg-transparent px-3 text-sm outline-none focus:border-[#A62626] dark:border-white/15" />
          {loginError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">{loginError}</p>}
          <button type="submit" disabled={loginBusy} className="mt-6 h-11 w-full rounded-lg bg-[#231F1D] text-sm font-semibold text-white disabled:opacity-60 dark:bg-[#F5F1EB] dark:text-[#161311]">{loginBusy ? 'Signing in…' : 'Sign in securely'}</button>
          <p className="mt-4 text-[11px] leading-relaxed text-[#6B5E53] dark:text-[#A89B8E]">Only tejavardhan017@gmail.com is authorized. If this account has not been created in Supabase Auth yet, an administrator must invite/create it in Supabase Dashboard first.</p>
        </form>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div className="overflow-y-auto px-4 py-5">
        <div className="flex items-center justify-between px-2 pb-5">
          <div>
            <span className="font-display text-base font-semibold tracking-tight text-[#1A1715] whitespace-nowrap dark:text-[#F5F1EB]">
              {data.eventConfig.eventName || 'IGNITE 2.0'}
            </span>
            <span className="ml-2 text-[11px] font-medium text-[#A62626] dark:text-[#C94A4A]">
              Admin
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6B5E53] hover:bg-white/60 lg:hidden dark:text-[#A89B8E] dark:hover:bg-[#27211D]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-6" aria-label="Primary administration">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-2.5 text-[11px] font-medium text-[#7C5A43] dark:text-[#C49A7B]">
                {group.label}
              </p>
              <div className="mt-1.5 space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className={`flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#231F1D] font-medium text-white dark:bg-[#F5F1EB] dark:text-[#161311]'
                          : 'text-[#6B5E53] hover:bg-white hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:bg-[#27211D] dark:hover:text-[#F5F1EB]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Quiet Admin Footer */}
      <div className="border-t border-[rgba(26,23,21,0.1)] p-4 dark:border-[rgba(245,241,235,0.1)]">
        <p className="text-xs font-medium text-[#1A1715] dark:text-[#F5F1EB]">
          IGNITE 2.0 Admin
        </p>
        <p className="mt-0.5 truncate text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
          {data.eventConfig.venueDisplay || 'AICTE IDEA Lab, PESCE, Mandya'}
        </p>
        <a
          href="https://pesceignite2finale.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#7C5A43] transition-colors hover:text-[#1A1715] dark:text-[#C49A7B] dark:hover:text-[#F5F1EB]"
        >
          <span>View Finalist Portal</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1A1715] dark:bg-[#12100E] dark:text-[#F5F1EB]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-[rgba(26,23,21,0.1)] bg-[#F3EFEA] lg:block dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614]">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1A1715]/50 lg:hidden dark:bg-black/70"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="h-full w-72 max-w-[82vw] border-r border-[rgba(26,23,21,0.1)] bg-[#F3EFEA] dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614]"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Workspace Main Shell */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-20 flex h-13 items-center justify-between gap-3 border-b border-[rgba(26,23,21,0.1)] bg-[#FAF8F5]/95 px-4 backdrop-blur-sm sm:h-14 sm:px-8 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#12100E]/95">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6B5E53] hover:bg-[#F3EFEA] lg:hidden dark:text-[#A89B8E] dark:hover:bg-[#1E1A17]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-[#6B5E53] sm:inline dark:text-[#A89B8E]">
                IGNITE 2.0 Admin
              </span>
              <span className="hidden text-[#6B5E53]/40 sm:inline dark:text-[#A89B8E]/40">/</span>
              <h1 className="truncate font-display text-sm font-semibold tracking-tight text-[#1A1715] dark:text-[#F5F1EB]">
                {SECTION_LABELS[activeSection]}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Switch color theme"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[rgba(26,23,21,0.12)] bg-white px-3 text-xs font-medium text-[#6B5E53] transition-colors hover:text-[#1A1715] whitespace-nowrap dark:border-[rgba(245,241,235,0.12)] dark:bg-[#1E1A17] dark:text-[#A89B8E] dark:hover:text-[#F5F1EB]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('logout')}
              aria-label="Open log out page"
              className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                activeSection === 'logout'
                  ? 'border-[#A62626] bg-[#A62626] text-white dark:border-[#C94A4A] dark:bg-[#C94A4A]'
                  : 'border-[rgba(26,23,21,0.12)] bg-white text-[#A62626] hover:bg-[#A62626]/10 dark:border-[rgba(245,241,235,0.12)] dark:bg-[#1E1A17] dark:text-[#C94A4A] dark:hover:bg-[#C94A4A]/15'
              }`}
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Log Out</span>
            </button>
          </div>
        </header>

        {/* Main Viewport Content */}
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-5 pb-24 sm:px-8 sm:py-8 lg:pb-8">
          {activeSection === 'overview' && (
            <OverviewView
              eventConfig={data.eventConfig}
              teams={data.teams}
              timeline={data.timeline}
              pitchingSlots={data.pitchingSlots}
              foodCoupons={data.foodCoupons}
              announcements={data.announcements}
              people={data.people}
              auditLogs={data.auditLogs}
              dataLoading={data.dataLoading}
              onNavigate={navigate}
              onOpenQrScanner={openQrScannerDirect}
              onOpenTeamDetails={openTeamDetails}
              onToggleTeamCheckIn={data.toggleTeamCheckIn}
              onUpdateTimelineStatus={data.updateTimelineStatus}
            />
          )}

          {activeSection === 'timeline' && (
            <TimelineView
              timeline={data.timeline}
              eventConfig={data.eventConfig}
              dataLoading={data.dataLoading}
              syncing={data.syncing}
              onSyncOfficialAgenda={data.syncOfficialAgenda}
              onInitializePortalData={data.initializePortalData}
              onSaveEvent={data.saveTimelineEvent}
              onUpdateStatus={data.updateTimelineStatus}
              onDeleteEvent={data.deleteTimelineEvent}
            />
          )}

          {activeSection === 'teams' && (
            <TeamsView
              teams={data.teams}
              onSaveTeam={data.saveTeam}
              onImportTeams={data.importTeamsBulk}
              onToggleCheckIn={data.toggleTeamCheckIn}
              onDeleteTeam={data.deleteTeam}
              onOpenDetails={openTeamDetails}
            />
          )}

          {activeSection === 'registration' && (
            <TeamDetailsView
              teams={data.teams}
              pitchingSlots={data.pitchingSlots}
              people={data.people}
              foodCoupons={data.foodCoupons}
              selectedTeamId={selectedTeamId}
              onSelectTeam={setSelectedTeamId}
              onSaveTeam={data.saveTeam}
              onToggleCheckIn={data.toggleTeamCheckIn}
              onDeleteTeam={data.deleteTeam}
            />
          )}

          {activeSection === 'assigned-volunteers' && (
            <AssignedVolunteerView
              people={data.people}
              teams={data.teams}
              onSavePerson={data.savePerson}
              onDeletePerson={data.deletePerson}
            />
          )}

          {activeSection === 'pitching' && (
            <PitchingView
              slots={data.pitchingSlots}
              onSaveSlot={data.savePitchingSlot}
              onUpdateStatus={data.updatePitchingStatus}
              onDeleteSlot={data.deletePitchingSlot}
            />
          )}

          {activeSection === 'coupons' && (
            <CouponsView
              coupons={data.foodCoupons}
              openScannerToken={openScannerToken}
              onSaveCoupon={data.saveFoodCoupon}
              onToggleRedeem={data.toggleCouponRedemption}
              onDeleteCoupon={data.deleteFoodCoupon}
            />
          )}

          {activeSection === 'announcements' && (
            <AnnouncementsView
              announcements={data.announcements}
              onSave={data.saveAnnouncement}
              onDelete={data.deleteAnnouncement}
            />
          )}

          {activeSection === 'people' && (
            <PeopleView
              people={data.people}
              onSavePerson={data.savePerson}
              onDeletePerson={data.deletePerson}
            />
          )}

          {activeSection === 'helpdesk' && (
            <HelpDeskView
              items={data.helpDesk}
              onSave={data.saveHelpDeskItem}
              onDelete={data.deleteHelpDeskItem}
            />
          )}

          {activeSection === 'reports' && (
            <ReportsSettingsView
              eventConfig={data.eventConfig}
              teams={data.teams}
              timeline={data.timeline}
              pitchingSlots={data.pitchingSlots}
              foodCoupons={data.foodCoupons}
              announcements={data.announcements}
              people={data.people}
              helpDesk={data.helpDesk}
              auditLogs={data.auditLogs}
              onSaveConfig={data.saveEventConfig}
            />
          )}

          {activeSection === 'logout' && (
            <LogoutView
              adminEmail={loginEmail || 'tejavardhan017@gmail.com'}
              eventConfig={data.eventConfig}
              checkedInTeams={data.teams.filter((t) => t.checkedIn).length}
              totalTeams={data.teams.length}
              redeemedCoupons={data.foodCoupons.filter((c) => c.status === 'Redeemed').length}
              totalCoupons={data.foodCoupons.length}
              loggingOut={loggingOut}
              onConfirmLogout={handleAdminLogout}
              onCancel={() => navigate(previousSection === 'logout' ? 'overview' : previousSection)}
            />
          )}
        </main>
      </div>

      {/* Mobile Thumb-Zone Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="no-print pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[rgba(26,23,21,0.1)] bg-[#FAF8F5]/95 backdrop-blur-sm lg:hidden dark:border-[rgba(245,241,235,0.1)] dark:bg-[#12100E]/95"
      >
        <div className="grid h-14 grid-cols-5">
          {(
            [
              { id: 'overview' as const, label: 'Overview', icon: LayoutDashboard },
              { id: 'timeline' as const, label: 'Agenda', icon: CalendarClock },
              { id: 'registration' as const, label: 'Register', icon: ClipboardCheck },
              { id: 'coupons' as const, label: 'Scan QR', icon: QrCode },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => (item.id === 'coupons' ? openQrScannerDirect() : navigate(item.id))}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-[#A62626] dark:text-[#C94A4A]'
                    : 'text-[#6B5E53] dark:text-[#A89B8E]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
              MORE_SECTIONS.has(activeSection)
                ? 'text-[#A62626] dark:text-[#C94A4A]'
                : 'text-[#6B5E53] dark:text-[#A89B8E]'
            }`}
          >
            <Menu className="h-5 w-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Subtle Toast Confirmation */}
      {data.toastMessage && (
        <div
          role="status"
          className="no-print fixed right-4 bottom-20 z-50 rounded-lg border border-[rgba(26,23,21,0.14)] bg-[#1A1715] px-4 py-2.5 text-xs font-medium text-[#FAF8F5] lg:right-5 lg:bottom-5 dark:border-[rgba(245,241,235,0.18)] dark:bg-[#F5F1EB] dark:text-[#161311]"
        >
          {data.toastMessage}
        </div>
      )}
    </div>
  );
}
