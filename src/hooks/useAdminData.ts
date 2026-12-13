import { useCallback, useEffect, useState } from 'react';
import { subscribeSupabaseChanges } from '../utils/supabaseRealtime';
import {
  DEFAULT_EVENT_CONFIG,
  OFFICIAL_AGENDA_TIMELINE,
  SEED_ANNOUNCEMENTS,
  SEED_COUPONS,
  SEED_HELP_DESK,
  SEED_PEOPLE,
  SEED_PITCHING_SLOTS,
  SEED_TEAMS,
} from '../data/seedData';
import {
  sanitizeDocId,
  truncateStr,
  type AnnouncementDoc,
  type AuditLogDoc,
  type DirectoryPersonDoc,
  type EventConfigDoc,
  type FoodCouponDoc,
  type HelpDeskDoc,
  type PitchingSlotDoc,
  type TeamDoc,
  type TeamMemberDetail,
  type TimelineDoc,
} from '../types/admin';

const STORAGE_KEY = 'ignite2_admin_portal_v1';
const ADMIN_ACTOR_UID = 'ignite2-admin';
const ADMIN_ACTOR_NAME = 'IGNITE 2.0 Admin';
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
const ADMIN_TOKEN_KEY = 'ignite_admin_access_token';

async function getValidAdminToken(): Promise<string | null> {
  let access = window.localStorage.getItem(ADMIN_TOKEN_KEY);
  const refreshToken = window.localStorage.getItem('ignite_admin_refresh_token');
  if (!access) return null;
  try {
    const payload = JSON.parse(atob(access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (payload.exp && payload.exp * 1000 > Date.now() + 60_000) return access;
  } catch {
    // Refresh malformed or expired tokens below.
  }
  if (!refreshToken) return access;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  if (!response.ok) {
    window.localStorage.removeItem(ADMIN_TOKEN_KEY);
    window.localStorage.removeItem('ignite_admin_refresh_token');
    return null;
  }
  const session = await response.json();
  access = session.access_token;
  window.localStorage.setItem(ADMIN_TOKEN_KEY, session.access_token);
  if (session.refresh_token) window.localStorage.setItem('ignite_admin_refresh_token', session.refresh_token);
  return access;
}

function adminHeaders(token: string) {
  return { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}


async function saveFinalistTeamRecord(team: TeamDoc, existingId?: string): Promise<string> {
  const token = await getValidAdminToken();
  if (!token) throw new Error('Sign in to save finalist changes.');
  const payload = {
    registration_id: team.registrationId || null,
    team_name: team.teamName,
    track: team.track,
    project_title: team.projectTitle,
    project_summary: team.projectAbstract,
    problem_statement: team.projectTitle,
    college_name: team.college,
    department: team.department,
    registration_status: team.registrationStatus,
    checked_in: team.checkedIn,
    checked_in_at: team.checkedIn ? (team.checkedInAt || new Date().toISOString()) : null,
    leader_email: team.leaderEmail,
    leader_phone: team.leaderPhone,
    assigned_pitch_slot_id: team.assignedPitchSlotId || null,
    assigned_volunteer_id: team.assignedVolunteerId || null,
    updated_at: new Date().toISOString(),
  };
  const base = `${SUPABASE_URL}/rest/v1/finalist_teams`;
  const isUuid = Boolean(existingId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(existingId));
  if (isUuid) {
    const response = await fetch(`${base}?id=eq.${existingId}`, {
      method: 'PATCH',
      headers: { ...adminHeaders(token), Prefer: 'return=representation' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error(`Could not update finalist team (${response.status}).`);
    const rows = await response.json();
    if (!rows.length) throw new Error('The finalist team was not updated. Check database permissions.');
    return rows[0].id;
  }
  const slug = team.teamName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const response = await fetch(base, {
    method: 'POST',
    headers: { ...adminHeaders(token), Prefer: 'return=representation' },
    body: JSON.stringify({ ...payload, team_slug: slug || `finalist-${Date.now()}`, display_order: 999, technologies: [] }),
  });
  if (!response.ok) throw new Error(`Could not create finalist team (${response.status}).`);
  const rows = await response.json();
  return rows[0].id;
}


async function syncFinalistMemberNames(teamId: string, names: string[]) {
  const token = await getValidAdminToken();
  if (!token) throw new Error('Sign in to edit participant names.');
  const base = `${SUPABASE_URL}/rest/v1/finalist_members`;
  const headers = adminHeaders(token);
  const query = new URLSearchParams({ select: 'id,display_order', team_id: `eq.${teamId}`, order: 'display_order.asc' });
  const read = await fetch(`${base}?${query.toString()}`, { headers });
  if (!read.ok) throw new Error(`Could not load team members (${read.status}).`);
  const existing: Array<{ id: string; display_order: number }> = await read.json();
  const cleanNames = names.map((name) => truncateStr(name, 100)).filter(Boolean);
  for (let index = 0; index < cleanNames.length; index += 1) {
    if (existing[index]) {
      const update = await fetch(`${base}?id=eq.${existing[index].id}`, {
        method: 'PATCH', headers, body: JSON.stringify({ member_name: cleanNames[index], display_order: index }),
      });
      if (!update.ok) throw new Error(`Could not update participant ${index + 1} (${update.status}).`);
    } else {
      const create = await fetch(base, {
        method: 'POST', headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify({ team_id: teamId, member_name: cleanNames[index], member_role: 'Member', display_order: index }),
      });
      if (!create.ok) throw new Error(`Could not add participant ${index + 1} (${create.status}).`);
    }
  }
  for (const stale of existing.slice(cleanNames.length)) {
    const remove = await fetch(`${base}?id=eq.${stale.id}`, { method: 'DELETE', headers });
    if (!remove.ok) throw new Error(`Could not remove an extra participant (${remove.status}).`);
  }
}

async function updateFinalistTeamCheckIn(team: TeamDoc, checkedIn: boolean, status: TeamDoc['registrationStatus']) {
  const token = await getValidAdminToken();
  if (!token) throw new Error('Sign in to save check-in changes.');
  const response = await fetch(`${SUPABASE_URL}/rest/v1/finalist_teams?id=eq.${team.id}`, {
    method: 'PATCH',
    headers: { ...adminHeaders(token), Prefer: 'return=representation' },
    body: JSON.stringify({ checked_in: checkedIn, checked_in_at: checkedIn ? new Date().toISOString() : null, registration_status: status, updated_at: new Date().toISOString() }),
  });
  if (!response.ok) throw new Error(`Could not save check-in status (${response.status}).`);
  const rows = await response.json();
  if (!rows.length) throw new Error('No finalist team was updated.');
}

async function readRestError(response: Response): Promise<string> {
  const body = await response.text();
  if (!body) return `HTTP ${response.status}`;
  try {
    const parsed = JSON.parse(body);
    return parsed.message || parsed.details || parsed.hint || body;
  } catch {
    return body;
  }
}

async function saveAdminRecord(
  module: string,
  recordKey: string,
  payload: unknown,
  token: string,
  isUpdate: boolean,
): Promise<void> {
  const base = `${SUPABASE_URL}/rest/v1/admin_records`;
  const query = new URLSearchParams({
    select: 'id,record_key',
    module: `eq.${module}`,
    record_key: `eq.${recordKey}`,
  });
  const response = isUpdate
    ? await fetch(`${base}?${query.toString()}`, {
        method: 'PATCH',
        headers: { ...adminHeaders(token), Prefer: 'return=representation' },
        body: JSON.stringify({ payload, updated_at: new Date().toISOString() }),
      })
    : await fetch(base, {
        method: 'POST',
        headers: { ...adminHeaders(token), Prefer: 'return=representation' },
        body: JSON.stringify({ module, record_key: recordKey, payload }),
      });
  if (!response.ok) {
    throw new Error(`Supabase could not ${isUpdate ? 'update' : 'create'} ${module} record: ${await readRestError(response)}`);
  }
  const rows = await response.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error(`Supabase accepted the request but returned no saved ${module} record. Check the admin account's row permissions.`);
  }
}

async function syncAdminRecords(state: LocalPortalState, token: string) {
  const modules: Array<{ module: string; items: Array<{ key: string; payload: unknown }> }> = [
    { module: 'timeline', items: [...state.timeline.map((item) => ({ key: item.id, payload: item })), { key: '__module_state__', payload: { __initialized: true } }] },
    { module: 'pitchingSlots', items: [...state.pitchingSlots.map((item) => ({ key: item.id, payload: item })), { key: '__module_state__', payload: { __initialized: true } }] },
    { module: 'foodCoupons', items: [...state.foodCoupons.map((item) => ({ key: item.id, payload: item })), { key: '__module_state__', payload: { __initialized: true } }] },
    { module: 'announcements', items: [...state.announcements.map((item) => ({ key: item.id, payload: item })), { key: '__module_state__', payload: { __initialized: true } }] },
    { module: 'people', items: [...state.people.map((item) => ({ key: item.id, payload: item })), { key: '__module_state__', payload: { __initialized: true } }] },
    { module: 'helpDesk', items: [...state.helpDesk.map((item) => ({ key: item.id, payload: item })), { key: '__module_state__', payload: { __initialized: true } }] },
    { module: 'eventConfig', items: [{ key: 'global', payload: state.eventConfig }] },
  ];
  const rows = modules.flatMap((entry) =>
    entry.items.map((item) => ({ module: entry.module, record_key: item.key, payload: item.payload }))
  );
  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/admin_records?on_conflict=module,record_key`,
    {
      method: 'POST',
      headers: { ...adminHeaders(token), Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows),
    },
  );
  if (!response.ok) {
    throw new Error(`Could not sync admin workspace: ${await readRestError(response)}`);
  }
}


interface LocalPortalState {
  teams: TeamDoc[];
  timeline: TimelineDoc[];
  pitchingSlots: PitchingSlotDoc[];
  foodCoupons: FoodCouponDoc[];
  announcements: AnnouncementDoc[];
  people: DirectoryPersonDoc[];
  helpDesk: HelpDeskDoc[];
  auditLogs: AuditLogDoc[];
  eventConfig: EventConfigDoc;
}

function nowLabel(): string {
  const d = new Date();
  return (
    d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
    ' · ' +
    d.toLocaleDateString([], { month: 'short', day: 'numeric' })
  );
}

function createInitialState(): LocalPortalState {
  return {
    teams: [...SEED_TEAMS],
    timeline: [...OFFICIAL_AGENDA_TIMELINE],
    pitchingSlots: [...SEED_PITCHING_SLOTS],
    foodCoupons: [...SEED_COUPONS],
    announcements: [...SEED_ANNOUNCEMENTS],
    people: [...SEED_PEOPLE],
    helpDesk: [...SEED_HELP_DESK],
    auditLogs: [
      {
        id: 'log-init-local',
        actorUid: ADMIN_ACTOR_UID,
        actorName: ADMIN_ACTOR_NAME,
        actorRole: 'Admin',
        module: 'System',
        action: 'Ready',
        target: 'IGNITE 2.0 Portal',
        summary: 'Loaded 16-session agenda and starter admin workspace in local browser storage.',
        createdAtLabel: nowLabel(),
      },
    ],
    eventConfig: { ...DEFAULT_EVENT_CONFIG, seeded: true },
  };
}

function readStoredState(): LocalPortalState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<LocalPortalState>;
    const fallback = createInitialState();
    const savedPeople = Array.isArray(parsed.people) ? parsed.people : fallback.people;
    const hasTrackVolunteerUpdate = savedPeople.some((person) => person.name === 'Harshit') && savedPeople.some((person) => person.name === 'Monisha');
    const people = hasTrackVolunteerUpdate
      ? savedPeople
      : [...savedPeople.filter((person) => person.directoryType !== 'Volunteer'), ...SEED_PEOPLE.filter((person) => person.directoryType === 'Volunteer')];
    return {
      teams: Array.isArray(parsed.teams) ? parsed.teams : fallback.teams,
      timeline: Array.isArray(parsed.timeline) ? parsed.timeline : fallback.timeline,
      pitchingSlots: Array.isArray(parsed.pitchingSlots)
        ? parsed.pitchingSlots
        : fallback.pitchingSlots,
      foodCoupons: Array.isArray(parsed.foodCoupons) ? parsed.foodCoupons : fallback.foodCoupons,
      announcements: Array.isArray(parsed.announcements)
        ? parsed.announcements
        : fallback.announcements,
      people,
      helpDesk: Array.isArray(parsed.helpDesk) ? parsed.helpDesk : fallback.helpDesk,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : fallback.auditLogs,
      eventConfig: parsed.eventConfig ? { ...DEFAULT_EVENT_CONFIG, ...parsed.eventConfig } : fallback.eventConfig,
    };
  } catch {
    return createInitialState();
  }
}

function appendAudit(
  logs: AuditLogDoc[],
  module: string,
  action: string,
  target: string,
  summary: string,
): AuditLogDoc[] {
  const entry: AuditLogDoc = {
    id: sanitizeDocId(`log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
    actorUid: ADMIN_ACTOR_UID,
    actorName: ADMIN_ACTOR_NAME,
    actorRole: 'Admin',
    module: truncateStr(module, 48),
    action: truncateStr(action, 48),
    target: truncateStr(target, 160),
    summary: truncateStr(summary, 300),
    createdAtLabel: nowLabel(),
  };
  return [entry, ...logs].slice(0, 60);
}

export function useAdminData() {
  const [state, setState] = useState<LocalPortalState>(() => readStoredState());
  const [syncing, setSyncing] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [recordsLoaded, setRecordsLoaded] = useState(false);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Load the authoritative finalist teams and participant roster from Supabase.
  // The public read policies intentionally allow the participation portal and admin
  // portal to show the same approved finalist data.
  useEffect(() => {
    let cancelled = false;
    const loadFinalists = async () => {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      if (!supabaseUrl || !supabaseKey) {
        setDataLoading(false);
        notify('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
        return;
      }
      try {
        const headers = { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` };
        const teamsResponse = await fetch(
          `${SUPABASE_URL}/rest/v1/finalist_teams?select=*,finalist_members(*)&order=display_order.asc`,
          { headers },
        );
        if (!teamsResponse.ok) throw new Error(`Teams query failed (${teamsResponse.status}).`);
        const teamRows = await teamsResponse.json();
        const memberRows = teamRows.flatMap((row: any) => row.finalist_members || []);
        const mapped: TeamDoc[] = teamRows.map((row: any) => {
          const members = [...(row.finalist_members || [])]
            .sort((a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0));
          const leader = members.find((member: any) => /lead/i.test(member.member_role || '')) || members[0];
          const memberDetails: TeamMemberDetail[] = members.map((member: any, idx: number) => {
            const isLeader =
              /lead/i.test(member.member_role || '') ||
              (leader && member.member_name === leader.member_name) ||
              idx === 0;
            return {
              name: member.member_name || '',
              role: member.member_role || (isLeader ? 'Team Leader' : 'Member'),
              usn: member.usn || member.college_id || member.roll_number || '',
              email: member.email || member.member_email || (isLeader ? row.leader_email || '' : ''),
              phone: member.phone || member.member_phone || (isLeader ? row.leader_phone || '' : ''),
              department: member.department || row.department || '',
              college: member.college || member.college_name || row.college_name || '',
              idVerified: Boolean(member.id_verified || row.checked_in),
              checkedIn: Boolean(member.checked_in || row.checked_in),
            };
          });
          return {
            id: row.id,
            teamId: row.registration_id || row.team_slug || `TEAM-${row.display_order}`,
            profileSlug: row.team_slug || '',
            registrationId: row.registration_id || '',
            teamName: row.team_name || '',
            college: row.college_name || '',
            department: row.department || '',
            track: row.track || '',
            registrationStatus: row.registration_status || 'Confirmed Finalist',
            checkedIn: Boolean(row.checked_in),
            checkedInAt: row.checked_in_at || '',
            idCardsVerified: Boolean(row.id_cards_verified || row.checked_in),
            kitIssued: Boolean(row.kit_issued),
            couponsIssued: Boolean(row.coupons_issued),
            registrationNotes: row.registration_notes || '',
            projectTitle: row.project_title || '',
            projectAbstract: row.project_summary || '',
            memberCount: members.length,
            leaderName: leader?.member_name || '',
            leaderEmail: row.leader_email || '',
            leaderPhone: row.leader_phone || '',
            memberNames: members.map((member: any) => member.member_name).filter(Boolean),
            memberDetails,
            assignedPitchSlotId: row.assigned_pitch_slot_id || '',
            assignedVolunteerId: row.assigned_volunteer_id || '',
          };
        });
        if (!cancelled) {
          setState((prev) => ({ ...prev, teams: mapped }));
          notify(`Loaded ${mapped.length} finalist teams and ${memberRows.length} participants from Supabase.`);
        }
      } catch (error) {
        if (!cancelled) notify(error instanceof Error ? error.message : 'Could not load finalist data from Supabase.');
      } finally {
        if (!cancelled) setDataLoading(false);
      }
    };
    void loadFinalists();
    const unsubscribe = subscribeSupabaseChanges(SUPABASE_URL, SUPABASE_KEY, ['finalist_teams', 'finalist_members'], () => void loadFinalists());
    const fallback = window.setInterval(() => void loadFinalists(), 60000);
    return () => { cancelled = true; unsubscribe(); window.clearInterval(fallback); };
  }, [notify]);


  // Load the shared operational workspace from Supabase after admin authentication.
  useEffect(() => {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      setRecordsLoaded(false);
      return;
    }
    let cancelled = false;
    const loadRecords = async () => {
      try {
        const token = await getValidAdminToken();
        if (!token) { setRecordsLoaded(false); return; }
        const response = await fetch(`${SUPABASE_URL}/rest/v1/admin_records?select=module,record_key,payload&module=neq.auditLogs`, {
          headers: adminHeaders(token),
        });
        if (!response.ok) throw new Error(`Admin records could not be loaded (${response.status}).`);
        const rows: Array<{ module: string; record_key: string; payload: any }> = await response.json();
        const grouped = new Map<string, any[]>();
        const initialized = new Set<string>();
        rows.forEach((row) => {
          if (row.payload?.__initialized) { initialized.add(row.module); return; }
          const list = grouped.get(row.module) ?? [];
          list.push(row.payload);
          grouped.set(row.module, list);
          initialized.add(row.module);
        });
        if (cancelled) return;
        setState((prev) => {
          const next = {
            ...prev,
            timeline: initialized.has('timeline') ? (grouped.get('timeline') || []) as TimelineDoc[] : prev.timeline,
            pitchingSlots: initialized.has('pitchingSlots') ? (grouped.get('pitchingSlots') || []) as PitchingSlotDoc[] : prev.pitchingSlots,
            foodCoupons: initialized.has('foodCoupons') ? (grouped.get('foodCoupons') || []) as FoodCouponDoc[] : prev.foodCoupons,
            announcements: initialized.has('announcements') ? (grouped.get('announcements') || []) as AnnouncementDoc[] : prev.announcements,
            people: initialized.has('people') ? (grouped.get('people') || []) as DirectoryPersonDoc[] : prev.people,
            helpDesk: initialized.has('helpDesk') ? (grouped.get('helpDesk') || []) as HelpDeskDoc[] : prev.helpDesk,
            eventConfig: grouped.get('eventConfig')?.[0] ? { ...DEFAULT_EVENT_CONFIG, ...grouped.get('eventConfig')?.[0] } : prev.eventConfig,
          };
          const keys: Array<keyof LocalPortalState> = ['timeline', 'pitchingSlots', 'foodCoupons', 'announcements', 'people', 'helpDesk', 'eventConfig'];
          return keys.every((key) => JSON.stringify(prev[key]) === JSON.stringify(next[key])) ? prev : next;
        });
      } catch (error) {
        if (!cancelled) notify(error instanceof Error ? error.message : 'Could not load shared admin records.');
      } finally {
        if (!cancelled) setRecordsLoaded(true);
      }
    };
    void loadRecords();
    const unsubscribe = subscribeSupabaseChanges(SUPABASE_URL, SUPABASE_KEY, ['admin_records'], () => void loadRecords());
    const fallback = window.setInterval(() => void loadRecords(), 60000);
    return () => { cancelled = true; unsubscribe(); window.clearInterval(fallback); };
  }, [notify]);

  // Persist all admin-managed modules to the shared database (not just this browser).
  useEffect(() => {
    if (!recordsLoaded) return;
    let cancelled = false;
    const persist = async () => {
      const token = await getValidAdminToken();
      if (!token) return;
      setSyncing(true);
      try {
        await syncAdminRecords(state, token);
      } catch (error) {
        if (!cancelled) notify(error instanceof Error ? error.message : 'Database save failed.');
      } finally {
        if (!cancelled) setSyncing(false);
      }
    };
    const debounce = window.setTimeout(() => void persist(), 350);
    return () => {
      cancelled = true;
      window.clearTimeout(debounce);
    };
  }, [state, recordsLoaded, notify]);

  // Persist to localStorage whenever state updates
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  // Cross-tab synchronization via storage events
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        setState(readStoredState());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Load exact 16-session IGNITE 2.0 PDF Agenda
  const syncOfficialAgenda = useCallback(async () => {
    setSyncing(true);
    try {
      setState((prev) => ({
        ...prev,
        timeline: [...OFFICIAL_AGENDA_TIMELINE],
        auditLogs: appendAudit(
          prev.auditLogs,
          'Timeline',
          'Load Agenda',
          'IGNITE 2.0 Participant Agenda',
          'Loaded all 16 official sessions from the IGNITE 2.0 Participant Agenda PDF.',
        ),
      }));
      notify('Loaded official 16-session IGNITE 2.0 agenda.');
    } finally {
      setSyncing(false);
    }
  }, [notify]);

  // Reset / restore starter baseline records across all modules
  const initializePortalData = useCallback(async () => {
    setSyncing(true);
    try {
      setState(createInitialState());
      notify('IGNITE 2.0 portal data initialized.');
    } finally {
      setSyncing(false);
    }
  }, [notify]);

  // --- CRUD Operations ---

  const saveTeam = useCallback(
    async (team: Omit<TeamDoc, 'id'>, existingId?: string) => {
      const id = existingId || sanitizeDocId(`team-${team.teamId || Date.now()}`);
      const sanitizedDetails: TeamMemberDetail[] | undefined = Array.isArray(team.memberDetails)
        ? team.memberDetails
            .slice(0, 8)
            .filter((m) => m.name.trim().length > 0)
            .map((m) => ({
              name: truncateStr(m.name, 100),
              role: truncateStr(m.role || 'Member', 48),
              usn: truncateStr(m.usn || '', 40),
              email: truncateStr(m.email || '', 160),
              phone: truncateStr(m.phone || '', 32),
              department: truncateStr(m.department || '', 120),
              college: truncateStr(m.college || '', 160),
              idVerified: Boolean(m.idVerified),
              checkedIn: Boolean(m.checkedIn),
            }))
        : undefined;

      const memberNames =
        sanitizedDetails && sanitizedDetails.length > 0
          ? sanitizedDetails.map((m) => m.name)
          : team.memberNames.slice(0, 8).map((n) => truncateStr(n, 100)).filter(Boolean);

      const sanitized: TeamDoc = {
        id,
        teamId: truncateStr(team.teamId, 32),
        registrationId: truncateStr(team.registrationId, 32),
        teamName: truncateStr(team.teamName, 100),
        college: truncateStr(team.college, 160),
        department: truncateStr(team.department, 120),
        track: truncateStr(team.track, 100),
        registrationStatus: team.registrationStatus,
        checkedIn: Boolean(team.checkedIn),
        checkedInAt: truncateStr(team.checkedInAt || '', 64),
        idCardsVerified: Boolean(team.idCardsVerified),
        kitIssued: Boolean(team.kitIssued),
        couponsIssued: Boolean(team.couponsIssued),
        registrationNotes: truncateStr(team.registrationNotes || '', 600),
        projectTitle: truncateStr(team.projectTitle, 180),
        projectAbstract: truncateStr(team.projectAbstract, 1200),
        memberCount:
          memberNames.length > 0
            ? memberNames.length
            : Math.max(1, Math.min(10, Number(team.memberCount) || 4)),
        leaderName: truncateStr(team.leaderName, 100),
        leaderEmail: truncateStr(team.leaderEmail, 160),
        leaderPhone: truncateStr(team.leaderPhone, 32),
        memberNames,
        ...(sanitizedDetails ? { memberDetails: sanitizedDetails } : {}),
        assignedPitchSlotId: truncateStr(team.assignedPitchSlotId, 32),
        assignedVolunteerId: truncateStr(team.assignedVolunteerId, 32),
      };

      const savedId = await saveFinalistTeamRecord(sanitized, existingId);
      sanitized.id = savedId;
      await syncFinalistMemberNames(savedId, sanitized.memberNames);

      setState((prev) => {
        const exists = prev.teams.some((t) => t.id === savedId);
        const teams = exists
          ? prev.teams.map((t) => (t.id === savedId ? sanitized : t))
          : [...prev.teams, sanitized];
        teams.sort((a, b) => a.teamId.localeCompare(b.teamId));
        return {
          ...prev,
          teams,
          auditLogs: appendAudit(
            prev.auditLogs,
            'Registration',
            exists ? 'Update' : 'Register',
            sanitized.teamName,
            `${exists ? 'Updated' : 'Registered'} team ${sanitized.teamId}${sanitized.checkedIn ? ' (Checked In)' : ''}.`,
          ),
        };
      });
      notify(
        `${sanitized.teamName}: ${sanitized.checkedIn ? 'Saved & Check-In Confirmed.' : existingId ? 'Details saved.' : 'Team registered.'}`,
      );
    },
    [notify],
  );

  const importTeamsBulk = useCallback(
    async (items: Omit<TeamDoc, 'id'>[]) => {
      if (items.length === 0) return;
      const incoming: TeamDoc[] = items.slice(0, 60).map((team, idx) => {
        const teamId = truncateStr(team.teamId || `IGN2-FIN-${String(idx + 1).padStart(3, '0')}`, 32);
        return {
          id: sanitizeDocId(`team-${teamId}-${idx}`),
          teamId,
          registrationId: truncateStr(team.registrationId || `REG-2026-${101 + idx}`, 32),
          teamName: truncateStr(team.teamName, 100),
          college: truncateStr(team.college || 'P.E.S. College of Engineering, Mandya', 160),
          department: truncateStr(team.department || '', 120),
          track: truncateStr(team.track || 'General Track', 100),
          registrationStatus: team.registrationStatus || 'Check-In Required',
          checkedIn: Boolean(team.checkedIn),
          projectTitle: truncateStr(team.projectTitle || 'Finalist Project', 180),
          projectAbstract: truncateStr(team.projectAbstract || '', 1200),
          memberCount: Math.max(1, Math.min(10, Number(team.memberCount) || 4)),
          leaderName: truncateStr(team.leaderName || 'Team Leader', 100),
          leaderEmail: truncateStr(team.leaderEmail || '', 160),
          leaderPhone: truncateStr(team.leaderPhone || '', 32),
          memberNames: team.memberNames.slice(0, 8).map((n) => truncateStr(n, 100)).filter(Boolean),
          assignedPitchSlotId: truncateStr(team.assignedPitchSlotId || '', 32),
          assignedVolunteerId: truncateStr(team.assignedVolunteerId || '', 32),
        };
      });

      setState((prev) => {
        const byTeamId = new Map(prev.teams.map((t) => [t.teamId.toLowerCase(), t]));
        incoming.forEach((t) => byTeamId.set(t.teamId.toLowerCase(), t));
        const teams = Array.from(byTeamId.values()).sort((a, b) => a.teamId.localeCompare(b.teamId));
        return {
          ...prev,
          teams,
          auditLogs: appendAudit(
            prev.auditLogs,
            'Teams',
            'CSV Import',
            `${incoming.length} teams`,
            `Imported ${incoming.length} teams via CSV.`,
          ),
        };
      });
      notify(`Imported ${incoming.length} teams.`);
    },
    [notify],
  );

  const confirmTeamCheckIn = useCallback(
    async (team: TeamDoc) => {
      if (team.checkedIn) return;
      await updateFinalistTeamCheckIn(team, true, 'Confirmed Finalist');
      const checkedInAt = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        teams: prev.teams.map((t) => t.id === team.id
          ? { ...t, checkedIn: true, checkedInAt, registrationStatus: 'Confirmed Finalist', idCardsVerified: true,
              memberDetails: t.memberDetails?.map((member) => ({ ...member, checkedIn: true, idVerified: true })) }
          : t),
        auditLogs: appendAudit(prev.auditLogs, 'Registration', 'Confirm Check-In', team.teamName,
          `Confirmed final check-in for ${team.teamId}.`),
      }));
      notify(`${team.teamName}: Final check-in confirmed.`);
    },
    [notify],
  );

  const toggleTeamCheckIn = useCallback(
    async (team: TeamDoc) => {
      const nextCheckedIn = !team.checkedIn;
      const nextStatus: TeamDoc['registrationStatus'] = nextCheckedIn
        ? 'Confirmed Finalist'
        : 'Check-In Required';
      const checkedInAt = nextCheckedIn ? nowLabel() : '';

      await updateFinalistTeamCheckIn(team, nextCheckedIn, nextStatus);
      setState((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === team.id
            ? { ...t, checkedIn: nextCheckedIn, checkedInAt, registrationStatus: nextStatus }
            : t,
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          'Registration',
          nextCheckedIn ? 'Confirm Check-In' : 'Revert Check-In',
          team.teamName,
          `${nextCheckedIn ? 'Confirmed check-in for' : 'Reverted check-in for'} ${team.teamId}.`,
        ),
      }));
      notify(`${team.teamName}: ${nextCheckedIn ? 'Check-in confirmed' : 'Check-in reverted'}.`);
    },
    [notify],
  );

  const deleteTeam = useCallback(
    async (team: TeamDoc) => {
      const token = await getValidAdminToken();
      if (!token) throw new Error('Sign in to remove finalist teams.');
      const response = await fetch(`${SUPABASE_URL}/rest/v1/finalist_teams?id=eq.${team.id}`, {
        method: 'DELETE', headers: adminHeaders(token),
      });
      if (!response.ok) throw new Error(`Could not remove finalist team (${response.status}).`);
      setState((prev) => ({
        ...prev,
        teams: prev.teams.filter((t) => t.id !== team.id),
        auditLogs: appendAudit(
          prev.auditLogs,
          'Teams',
          'Delete',
          team.teamName,
          `Removed team ${team.teamId}.`,
        ),
      }));
      notify(`Removed ${team.teamName}.`);
    },
    [notify],
  );

  const saveTimelineEvent = useCallback(
    async (ev: Omit<TimelineDoc, 'id'>, existingId?: string) => {
      const id = existingId || sanitizeDocId(`tl-${Date.now()}`);
      const sanitized: TimelineDoc = {
        id,
        phaseNumber: truncateStr(ev.phaseNumber, 8),
        timeLabel: truncateStr(ev.timeLabel, 64),
        relativeWindow: truncateStr(ev.relativeWindow || `SESSION ${ev.phaseNumber}`, 32),
        duration: truncateStr(ev.duration, 32),
        title: truncateStr(ev.title, 140),
        category: ev.category,
        venue: truncateStr(ev.venue, 160),
        description: truncateStr(ev.description, 800),
        highlights: ev.highlights.slice(0, 6).map((h) => truncateStr(h, 200)).filter(Boolean),
        status: ev.status,
        sortOrder: Math.max(0, Math.min(500, Number(ev.sortOrder) || 1)),
      };

      setState((prev) => {
        const exists = prev.timeline.some((item) => item.id === id);
        const timeline = exists
          ? prev.timeline.map((item) => (item.id === id ? sanitized : item))
          : [...prev.timeline, sanitized];
        timeline.sort((a, b) => a.sortOrder - b.sortOrder);
        return {
          ...prev,
          timeline,
          auditLogs: appendAudit(
            prev.auditLogs,
            'Timeline',
            exists ? 'Update' : 'Create',
            sanitized.title,
            `${exists ? 'Edited' : 'Added'} session ${sanitized.phaseNumber}.`,
          ),
        };
      });
      notify(`${existingId ? 'Updated' : 'Added'} session ${sanitized.phaseNumber}.`);
    },
    [notify],
  );

  const updateTimelineStatus = useCallback(
    async (ev: TimelineDoc, nextStatus: TimelineDoc['status']) => {
      setState((prev) => ({
        ...prev,
        timeline: prev.timeline.map((item) =>
          item.id === ev.id ? { ...item, status: nextStatus } : item,
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          'Timeline',
          'Status',
          ev.title,
          `Session ${ev.phaseNumber} marked ${nextStatus}.`,
        ),
      }));
      notify(`Session ${ev.phaseNumber}: ${nextStatus}.`);
    },
    [notify],
  );

  const deleteTimelineEvent = useCallback(
    async (ev: TimelineDoc) => {
      setState((prev) => ({
        ...prev,
        timeline: prev.timeline.filter((item) => item.id !== ev.id),
        auditLogs: appendAudit(
          prev.auditLogs,
          'Timeline',
          'Delete',
          ev.title,
          `Removed session ${ev.phaseNumber}.`,
        ),
      }));
      notify(`Deleted session ${ev.phaseNumber}.`);
    },
    [notify],
  );

  const savePitchingSlot = useCallback(
    async (slot: Omit<PitchingSlotDoc, 'id'>, existingId?: string) => {
      const id = existingId || sanitizeDocId(`slot-${slot.slotCode || Date.now()}`);
      const sanitized: PitchingSlotDoc = {
        id,
        sequenceNumber: Math.max(1, Math.min(500, Number(slot.sequenceNumber) || 1)),
        slotCode: truncateStr(slot.slotCode, 32),
        teamLabel: truncateStr(slot.teamLabel, 120),
        teamId: truncateStr(slot.teamId, 32),
        reportingTime: truncateStr(slot.reportingTime, 32),
        presentationDuration: truncateStr(slot.presentationDuration, 32),
        qaDuration: truncateStr(slot.qaDuration, 32),
        venue: truncateStr(slot.venue, 120),
        stageWing: truncateStr(slot.stageWing, 64),
        status: slot.status,
      };

      setState((prev) => {
        const exists = prev.pitchingSlots.some((s) => s.id === id);
        const pitchingSlots = exists
          ? prev.pitchingSlots.map((s) => (s.id === id ? sanitized : s))
          : [...prev.pitchingSlots, sanitized];
        pitchingSlots.sort((a, b) => a.sequenceNumber - b.sequenceNumber);
        return {
          ...prev,
          pitchingSlots,
          auditLogs: appendAudit(
            prev.auditLogs,
            'Pitching',
            exists ? 'Update' : 'Create',
            sanitized.slotCode,
            `${exists ? 'Updated' : 'Scheduled'} ${sanitized.teamLabel}.`,
          ),
        };
      });
      notify(`${existingId ? 'Updated' : 'Added'} ${sanitized.slotCode}.`);
    },
    [notify],
  );

  const updatePitchingStatus = useCallback(
    async (slot: PitchingSlotDoc, nextStatus: PitchingSlotDoc['status']) => {
      setState((prev) => ({
        ...prev,
        pitchingSlots: prev.pitchingSlots.map((s) =>
          s.id === slot.id ? { ...s, status: nextStatus } : s,
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          'Pitching',
          'Status',
          slot.slotCode,
          `Set ${slot.teamLabel} to ${nextStatus}.`,
        ),
      }));
      notify(`${slot.slotCode}: ${nextStatus}.`);
    },
    [notify],
  );

  const deletePitchingSlot = useCallback(
    async (slot: PitchingSlotDoc) => {
      setState((prev) => ({
        ...prev,
        pitchingSlots: prev.pitchingSlots.filter((s) => s.id !== slot.id),
        auditLogs: appendAudit(
          prev.auditLogs,
          'Pitching',
          'Delete',
          slot.slotCode,
          `Removed ${slot.slotCode}.`,
        ),
      }));
      notify(`Deleted ${slot.slotCode}.`);
    },
    [notify],
  );

  const saveFoodCoupon = useCallback(
    async (coupon: Omit<FoodCouponDoc, 'id'>, existingId?: string) => {
      const id = existingId || sanitizeDocId(`cpn-${coupon.couponCode || Date.now()}`);
      const sanitized: FoodCouponDoc = {
        id,
        couponCode: truncateStr(coupon.couponCode, 40),
        participantId: truncateStr(coupon.participantId, 40),
        participantName: truncateStr(coupon.participantName, 100),
        teamId: truncateStr(coupon.teamId, 32),
        teamName: truncateStr(coupon.teamName, 100),
        mealCategory: truncateStr(coupon.mealCategory || 'Finalist Lunch', 40),
        availabilityWindow: truncateStr(coupon.availabilityWindow || '12:45 – 1:30 PM', 64),
        counterLocation: truncateStr(coupon.counterLocation, 120),
        dietaryNote: truncateStr(coupon.dietaryNote, 120),
        dietType: coupon.dietType,
        status: coupon.status,
        redeemedAt: truncateStr(coupon.redeemedAt, 64),
      };

      setState((prev) => {
        const exists = prev.foodCoupons.some((c) => c.id === id);
        const foodCoupons = exists
          ? prev.foodCoupons.map((c) => (c.id === id ? sanitized : c))
          : [...prev.foodCoupons, sanitized];
        foodCoupons.sort((a, b) => a.couponCode.localeCompare(b.couponCode));
        return {
          ...prev,
          foodCoupons,
          auditLogs: appendAudit(
            prev.auditLogs,
            'Food Coupons',
            exists ? 'Update' : 'Create',
            sanitized.couponCode,
            `${exists ? 'Updated' : 'Issued'} pass for ${sanitized.participantName}.`,
          ),
        };
      });
      notify(`${existingId ? 'Updated' : 'Issued'} ${sanitized.couponCode}.`);
    },
    [notify],
  );

  const toggleCouponRedemption = useCallback(
    async (coupon: FoodCouponDoc) => {
      const nextStatus: FoodCouponDoc['status'] =
        coupon.status === 'Redeemed' ? 'Available' : 'Redeemed';
      const redeemedAt =
        nextStatus === 'Redeemed'
          ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : '';

      setState((prev) => ({
        ...prev,
        foodCoupons: prev.foodCoupons.map((c) =>
          c.id === coupon.id ? { ...c, status: nextStatus, redeemedAt } : c,
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          'Food Coupons',
          nextStatus === 'Redeemed' ? 'Redeem' : 'Reset',
          coupon.couponCode,
          `${nextStatus === 'Redeemed' ? 'Redeemed' : 'Reset'} meal pass for ${coupon.participantName}.`,
        ),
      }));
      notify(`${coupon.couponCode}: ${nextStatus}.`);
    },
    [notify],
  );

  const deleteFoodCoupon = useCallback(
    async (coupon: FoodCouponDoc) => {
      setState((prev) => ({
        ...prev,
        foodCoupons: prev.foodCoupons.filter((c) => c.id !== coupon.id),
        auditLogs: appendAudit(
          prev.auditLogs,
          'Food Coupons',
          'Delete',
          coupon.couponCode,
          `Revoked ${coupon.couponCode}.`,
        ),
      }));
      notify(`Revoked ${coupon.couponCode}.`);
    },
    [notify],
  );

  const saveAnnouncement = useCallback(
    async (ann: Omit<AnnouncementDoc, 'id'>, existingId?: string) => {
      const id = existingId || sanitizeDocId(`ann-${Date.now()}`);
      const sanitized: AnnouncementDoc = {
        id,
        title: truncateStr(ann.title, 160),
        category: ann.category,
        timestampLabel: truncateStr(
          ann.timestampLabel ||
            new Date().toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }),
          64,
        ),
        priority: ann.priority,
        author: truncateStr(ann.author || ADMIN_ACTOR_NAME, 100),
        body: truncateStr(ann.body, 1500),
        actionNote: truncateStr(ann.actionNote, 300),
      };

      setState((prev) => {
        const exists = prev.announcements.some((a) => a.id === id);
        const announcements = exists
          ? prev.announcements.map((a) => (a.id === id ? sanitized : a))
          : [sanitized, ...prev.announcements];
        return {
          ...prev,
          announcements,
          auditLogs: appendAudit(
            prev.auditLogs,
            'Announcements',
            exists ? 'Update' : 'Publish',
            sanitized.title,
            exists ? 'Edited announcement.' : 'Published announcement.',
          ),
        };
      });
      notify(existingId ? 'Announcement updated.' : 'Announcement published.');
    },
    [notify],
  );

  const deleteAnnouncement = useCallback(
    async (ann: AnnouncementDoc) => {
      setState((prev) => ({
        ...prev,
        announcements: prev.announcements.filter((a) => a.id !== ann.id),
        auditLogs: appendAudit(
          prev.auditLogs,
          'Announcements',
          'Delete',
          ann.title,
          'Deleted announcement.',
        ),
      }));
      notify('Announcement deleted.');
    },
    [notify],
  );

  const savePerson = useCallback(
    async (person: Omit<DirectoryPersonDoc, 'id'>, existingId?: string) => {
      const id = existingId || sanitizeDocId(`person-${Date.now()}`);
      const sanitized: DirectoryPersonDoc = {
        id,
        directoryType: person.directoryType,
        code: truncateStr(person.code, 32),
        name: truncateStr(person.name, 100),
        roleTitle: truncateStr(person.roleTitle, 140),
        group: truncateStr(person.group, 40),
        category: truncateStr(person.category, 64),
        department: truncateStr(person.department, 120),
        college: truncateStr(person.college, 160),
        phone: truncateStr(person.phone, 32),
        email: truncateStr(person.email, 160),
        linkedin: truncateStr(person.linkedin || '', 300),
        location: truncateStr(person.location, 160),
        assignedTeamId: truncateStr(person.assignedTeamId, 32),
        assignedTeamName: truncateStr(person.assignedTeamName, 100),
        priority: Boolean(person.priority),
        usnOrId: truncateStr(person.usnOrId || '', 40),
        shiftWindow: truncateStr(person.shiftWindow || '', 64),
        notes: truncateStr(person.notes || '', 600),
      };

      const token = await getValidAdminToken();
      if (!token) throw new Error('Your admin session has expired. Sign in again before saving.');
      await saveAdminRecord('people', id, sanitized, token, Boolean(existingId));

      setState((prev) => {
        const exists = prev.people.some((p) => p.id === id);
        const people = exists
          ? prev.people.map((p) => (p.id === id ? sanitized : p))
          : [...prev.people, sanitized];
        people.sort((a, b) => a.name.localeCompare(b.name));
        return {
          ...prev,
          people,
          auditLogs: appendAudit(
            prev.auditLogs,
            'People',
            exists ? 'Update' : 'Create',
            sanitized.name,
            `${exists ? 'Updated' : 'Added'} ${sanitized.directoryType}.`,
          ),
        };
      });
      notify(`${existingId ? 'Updated' : 'Added'} ${sanitized.name} in the shared database.`);
    },
    [notify],
  );

  const deletePerson = useCallback(
    async (person: DirectoryPersonDoc) => {
      const token = await getValidAdminToken();
      if (!token) throw new Error('Your admin session has expired. Sign in again before deleting.');
      const query = new URLSearchParams({ module: 'eq.people', record_key: `eq.${person.id}` });
      const response = await fetch(`${SUPABASE_URL}/rest/v1/admin_records?${query.toString()}`, {
        method: 'DELETE',
        headers: { ...adminHeaders(token), Prefer: 'return=representation' },
      });
      if (!response.ok) throw new Error(`Could not delete volunteer: ${await readRestError(response)}`);
      const deleted = await response.json();
      if (!Array.isArray(deleted) || deleted.length === 0) {
        throw new Error('No volunteer record was deleted. Check that this volunteer exists and your admin session is valid.');
      }
      setState((prev) => ({
        ...prev,
        people: prev.people.filter((p) => p.id !== person.id),
        auditLogs: appendAudit(prev.auditLogs, 'People', 'Delete', person.name, `Removed ${person.directoryType}.`),
      }));
      notify(`Removed ${person.name} from the shared database.`);
    },
    [notify],
  );

  const saveHelpDeskItem = useCallback(
    async (entry: Omit<HelpDeskDoc, 'id'>, existingId?: string) => {
      const id = existingId || sanitizeDocId(`hd-${Date.now()}`);
      const sanitized: HelpDeskDoc = {
        id,
        itemType: entry.itemType,
        category: truncateStr(entry.category, 64),
        title: truncateStr(entry.title, 200),
        detail: truncateStr(entry.detail, 1200),
        phone: truncateStr(entry.phone, 32),
        email: truncateStr(entry.email, 160),
        location: truncateStr(entry.location, 160),
        availability: truncateStr(entry.availability, 64),
        priority: Boolean(entry.priority),
      };

      setState((prev) => {
        const exists = prev.helpDesk.some((h) => h.id === id);
        const helpDesk = exists
          ? prev.helpDesk.map((h) => (h.id === id ? sanitized : h))
          : [...prev.helpDesk, sanitized];
        return {
          ...prev,
          helpDesk,
          auditLogs: appendAudit(
            prev.auditLogs,
            'Help Desk',
            exists ? 'Update' : 'Create',
            sanitized.title,
            `${exists ? 'Updated' : 'Added'} ${sanitized.itemType}.`,
          ),
        };
      });
      notify(`${existingId ? 'Updated' : 'Added'} ${sanitized.itemType}.`);
    },
    [notify],
  );

  const deleteHelpDeskItem = useCallback(
    async (entry: HelpDeskDoc) => {
      setState((prev) => ({
        ...prev,
        helpDesk: prev.helpDesk.filter((h) => h.id !== entry.id),
        auditLogs: appendAudit(
          prev.auditLogs,
          'Help Desk',
          'Delete',
          entry.title,
          `Deleted ${entry.itemType}.`,
        ),
      }));
      notify(`Removed ${entry.itemType}.`);
    },
    [notify],
  );

  const saveEventConfig = useCallback(
    async (next: EventConfigDoc) => {
      const sanitized: EventConfigDoc = {
        eventName: truncateStr(next.eventName, 80),
        subtitle: truncateStr(next.subtitle, 120),
        tagline: truncateStr(next.tagline, 200),
        eventDateISO: truncateStr(next.eventDateISO, 40),
        eventDateDisplay: truncateStr(next.eventDateDisplay, 80),
        venueDisplay: truncateStr(next.venueDisplay, 160),
        institutionName: truncateStr(next.institutionName, 160),
        departmentName: truncateStr(next.departmentName, 160),
        organizerEmail: truncateStr(next.organizerEmail, 160),
        organizerPhone: truncateStr(next.organizerPhone, 32),
        totalFinalistTeams: Math.max(1, Math.min(500, Number(next.totalFinalistTeams) || 30)),
        seeded: Boolean(next.seeded),
      };

      setState((prev) => ({
        ...prev,
        eventConfig: sanitized,
        auditLogs: appendAudit(
          prev.auditLogs,
          'Settings',
          'Update Config',
          sanitized.eventName,
          'Saved global IGNITE 2.0 configuration.',
        ),
      }));
      notify('Event configuration saved.');
    },
    [notify],
  );

  return {
    dataLoading,
    syncing,
    toastMessage,
    teams: state.teams,
    timeline: state.timeline,
    pitchingSlots: state.pitchingSlots,
    foodCoupons: state.foodCoupons,
    announcements: state.announcements,
    people: state.people,
    helpDesk: state.helpDesk,
    auditLogs: state.auditLogs,
    eventConfig: state.eventConfig,
    syncOfficialAgenda,
    initializePortalData,
    saveTeam,
    importTeamsBulk,
    toggleTeamCheckIn,
    confirmTeamCheckIn,
    deleteTeam,
    saveTimelineEvent,
    updateTimelineStatus,
    deleteTimelineEvent,
    savePitchingSlot,
    updatePitchingStatus,
    deletePitchingSlot,
    saveFoodCoupon,
    toggleCouponRedemption,
    deleteFoodCoupon,
    saveAnnouncement,
    deleteAnnouncement,
    savePerson,
    deletePerson,
    saveHelpDeskItem,
    deleteHelpDeskItem,
    saveEventConfig,
  };
}
