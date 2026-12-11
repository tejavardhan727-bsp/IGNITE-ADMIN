import React, { useMemo, useRef, useState } from 'react';
import { Check, FileSpreadsheet, FileText, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { INPUT_CLASS, LABEL_CLASS, ModalShell } from '../ui/ModalShell';
import { downloadExcel, downloadPdf } from '../../utils/exportUtils';
import type { TeamDoc } from '../../types/admin';

interface TeamsViewProps {
  teams: TeamDoc[];
  onSaveTeam: (team: Omit<TeamDoc, 'id'>, existingId?: string) => Promise<void>;
  onImportTeams: (items: Omit<TeamDoc, 'id'>[]) => Promise<void>;
  onToggleCheckIn: (team: TeamDoc) => Promise<void>;
  onDeleteTeam: (team: TeamDoc) => Promise<void>;
  onOpenDetails: (teamId: string) => void;
}

const EMPTY_TEAM: Omit<TeamDoc, 'id'> = {
  teamId: '',
  registrationId: '',
  teamName: '',
  college: '',
  department: '',
  track: 'AgriTech & Rural Innovation',
  registrationStatus: 'Confirmed Finalist',
  checkedIn: false,
  projectTitle: '',
  projectAbstract: '',
  memberCount: 4,
  leaderName: '',
  leaderEmail: '',
  leaderPhone: '',
  memberNames: [],
  assignedPitchSlotId: '',
  assignedVolunteerId: '',
};

function parseCsvRows(csvText: string): Omit<TeamDoc, 'id'>[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/^"|"$/g, ''));

  return lines.slice(1).map((line, idx) => {
    const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const get = (...keys: string[]) => {
      for (const k of keys) {
        const i = headers.findIndex((h) => h.includes(k));
        if (i >= 0 && cols[i]) return cols[i];
      }
      return '';
    };
    const teamName = get('team name', 'team', 'name') || `Imported Team ${idx + 1}`;
    const teamId = get('team id', 'teamid', 'id') || `IGN2-FIN-${String(idx + 1).padStart(3, '0')}`;
    const membersRaw = get('members');
    const memberNames = membersRaw
      ? membersRaw.split(/[;|]/).map((s) => s.trim()).filter(Boolean).slice(0, 8)
      : [];

    return {
      teamId,
      registrationId: get('reg', 'registration') || `REG-2026-${101 + idx}`,
      teamName,
      college: get('college', 'institution') || 'P.E.S. College of Engineering, Mandya',
      department: get('dept', 'department') || '',
      track: get('track', 'domain') || 'General Innovation',
      registrationStatus: 'Check-In Required',
      checkedIn: false,
      projectTitle: get('project', 'title') || 'Finalist Project',
      projectAbstract: get('abstract', 'description') || '',
      memberCount: memberNames.length || Number(get('count')) || 4,
      leaderName: get('leader', 'captain') || memberNames[0] || 'Team Leader',
      leaderEmail: get('email') || '',
      leaderPhone: get('phone', 'mobile', 'contact') || '',
      memberNames,
      assignedPitchSlotId: get('slot') || '',
      assignedVolunteerId: get('volunteer') || '',
    };
  });
}

export function TeamsView({
  teams,
  onSaveTeam,
  onImportTeams,
  onToggleCheckIn,
  onDeleteTeam,
  onOpenDetails,
}: TeamsViewProps) {
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'checked-in' | 'pending'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState<Omit<TeamDoc, 'id'>>(EMPTY_TEAM);
  const [membersText, setMembersText] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams.filter((t) => {
      if (statusFilter === 'checked-in' && !t.checkedIn) return false;
      if (statusFilter === 'pending' && t.checkedIn) return false;
      if (!q) return true;
      return (
        t.teamName.toLowerCase().includes(q) ||
        t.teamId.toLowerCase().includes(q) ||
        t.college.toLowerCase().includes(q) ||
        t.track.toLowerCase().includes(q) ||
        t.leaderName.toLowerCase().includes(q) ||
        t.projectTitle.toLowerCase().includes(q)
      );
    });
  }, [teams, search, statusFilter]);

  const openCreate = () => {
    const nextNum = String(teams.length + 1).padStart(3, '0');
    setEditingId(undefined);
    setForm({
      ...EMPTY_TEAM,
      teamId: `IGN2-FIN-${nextNum}`,
      registrationId: `REG-2026-${100 + teams.length + 1}`,
    });
    setMembersText('');
    setModalOpen(true);
  };

  const openEdit = (team: TeamDoc) => {
    setEditingId(team.id);
    const { id: _id, ...rest } = team;
    setForm(rest);
    setMembersText(team.memberNames.join(', '));
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const parsedMembers = membersText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);
      await onSaveTeam(
        {
          ...form,
          memberNames: parsedMembers,
          memberCount: parsedMembers.length > 0 ? parsedMembers.length : form.memberCount,
        },
        editingId,
      );
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsvRows(text);
    if (parsed.length > 0) {
      await onImportTeams(parsed);
    }
    e.target.value = '';
  };

  const teamExportColumns = [
    { key: 'teamId', label: 'Team ID' },
    { key: 'registrationId', label: 'Registration ID' },
    { key: 'teamName', label: 'Team Name' },
    { key: 'college', label: 'College' },
    { key: 'track', label: 'Track' },
    { key: 'registrationStatus', label: 'Status' },
    { key: 'checkedIn', label: 'Checked In' },
    { key: 'leaderName', label: 'Leader' },
    { key: 'leaderPhone', label: 'Phone' },
    { key: 'leaderEmail', label: 'Leader Email' },
    { key: 'assignedPitchSlotId', label: 'Pitch Slot' },
    { key: 'projectTitle', label: 'Project Title' },
  ] as const;

  const handleExportExcel = () => {
    downloadExcel(
      'ignite2-finalist-teams.xlsx',
      'Finalist Teams',
      teamExportColumns,
      filtered.map((t) => ({ ...t, checkedIn: t.checkedIn ? 'Yes' : 'No' })),
    );
  };

  const handleExportPdf = () => {
    downloadPdf(
      'ignite2-finalist-teams.pdf',
      'Finalist Teams Roster',
      `${filtered.length} teams · ${filtered.filter((t) => t.checkedIn).length} checked in`,
      [
        { key: 'teamId', label: 'Team ID' },
        { key: 'teamName', label: 'Team Name' },
        { key: 'college', label: 'College' },
        { key: 'track', label: 'Track' },
        { key: 'leaderName', label: 'Leader' },
        { key: 'leaderPhone', label: 'Phone' },
        { key: 'memberCount', label: 'Members' },
        { key: 'checkedIn', label: 'Checked In' },
        { key: 'assignedPitchSlotId', label: 'Slot' },
      ],
      filtered.map((t) => ({ ...t, checkedIn: t.checkedIn ? 'Yes' : 'Pending' })),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[rgba(26,23,21,0.1)] pb-5 sm:flex-row sm:items-end dark:border-[rgba(245,241,235,0.1)]">
        <div>
          <p className="text-xs font-medium text-[#7C5A43] dark:text-[#C49A7B]">
            Finalist Roster &amp; Desk Check-In
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">
            Finalist Teams
          </h2>
          <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            {teams.length} teams · {teams.filter((t) => t.checkedIn).length} checked in · Export roster as Excel or PDF
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import</span>
          </button>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB]"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#231F1D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Team</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B5E53] dark:text-[#A89B8E]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search team, ID, college, or leader..."
            className="min-h-[44px] w-full rounded-xl border border-[rgba(26,23,21,0.12)] bg-white pr-3.5 pl-10 text-sm text-[#1A1715] placeholder:text-[#6B5E53]/65 focus:border-[#7C5A43] focus:outline-none dark:border-[rgba(245,241,235,0.12)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:placeholder:text-[#A89B8E]/60"
          />
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl border border-[rgba(26,23,21,0.1)] bg-[#F3EFEA] p-1 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614]">
          {(
            [
              { id: 'all', label: 'All Teams' },
              { id: 'checked-in', label: 'Checked In' },
              { id: 'pending', label: 'Pending' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-white text-[#1A1715] dark:bg-[#27211D] dark:text-[#F5F1EB]'
                  : 'text-[#6B5E53] hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:text-[#F5F1EB]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile Touch Cards (< md) */}
      <div className="space-y-3 md:hidden">
        {filtered.map((team) => (
          <div
            key={team.id}
            className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-4 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono-num text-xs font-semibold text-[#7C5A43] dark:text-[#C49A7B]">
                  {team.teamId} · {team.assignedPitchSlotId || 'No Slot'}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenDetails(team.id)}
                  className="mt-1 text-left font-display text-sm font-semibold underline-offset-2 hover:underline"
                >
                  {team.teamName}
                </button>
                <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">{team.college}</p>
              </div>
              <span
                className={`shrink-0 text-xs font-medium ${
                  team.checkedIn
                    ? 'text-[#3B6249] dark:text-[#6FA684]'
                    : 'text-[#A62626] dark:text-[#C94A4A]'
                }`}
              >
                {team.checkedIn ? 'Checked In' : 'Pending'}
              </span>
            </div>

            <p className="mt-2 text-xs text-[#1A1715] dark:text-[#F5F1EB]">{team.projectTitle}</p>
            <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
              Leader: {team.leaderName} · {team.memberCount} members
            </p>

            <div className="mt-3 flex items-center gap-2 border-t border-[rgba(26,23,21,0.08)] pt-3 dark:border-[rgba(245,241,235,0.08)]">
              <button
                type="button"
                onClick={() => onToggleCheckIn(team)}
                className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-medium ${
                  team.checkedIn
                    ? 'border border-[rgba(26,23,21,0.14)] text-[#6B5E53] dark:border-[rgba(245,241,235,0.14)] dark:text-[#A89B8E]'
                    : 'bg-[#231F1D] text-white dark:bg-[#F5F1EB] dark:text-[#161311]'
                }`}
              >
                <Check className="h-4 w-4" />
                <span>{team.checkedIn ? 'Undo Check-In' : 'Check In Team'}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenDetails(team.id)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[rgba(26,23,21,0.12)] px-3 text-xs font-medium text-[#7C5A43] dark:border-[rgba(245,241,235,0.12)] dark:text-[#C49A7B]"
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => openEdit(team)}
                aria-label={`Edit ${team.teamName}`}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[rgba(26,23,21,0.12)] text-[#6B5E53] dark:border-[rgba(245,241,235,0.12)] dark:text-[#A89B8E]"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteTeam(team)}
                aria-label={`Delete ${team.teamName}`}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[rgba(26,23,21,0.12)] text-[#6B5E53] hover:text-[#A62626] dark:border-[rgba(245,241,235,0.12)] dark:text-[#A89B8E]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-8 text-center text-xs text-[#6B5E53] dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17] dark:text-[#A89B8E]">
            No teams yet. Add a team or import your participants CSV.
          </div>
        )}
      </div>

      {/* Desktop Data Table (>= md) */}
      <div className="hidden overflow-hidden rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white md:block dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[rgba(26,23,21,0.1)] bg-[#F3EFEA]/70 text-[#6B5E53] dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614]/80 dark:text-[#A89B8E]">
                <th className="px-4 py-3 font-medium">Team ID</th>
                <th className="px-4 py-3 font-medium">Team &amp; Institution</th>
                <th className="px-4 py-3 font-medium">Track &amp; Project</th>
                <th className="px-4 py-3 font-medium">Leader</th>
                <th className="px-4 py-3 text-right font-medium">Members</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(26,23,21,0.07)] dark:divide-[rgba(245,241,235,0.08)]">
              {filtered.map((team) => (
                <tr key={team.id} className="hover:bg-[#FAF8F5] dark:hover:bg-[#191614]/60">
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-mono-num font-semibold">{team.teamId}</div>
                    <div className="mt-0.5 font-mono-num text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                      {team.assignedPitchSlotId || 'Unassigned'}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(team.id)}
                      className="text-left font-medium text-[#1A1715] underline-offset-2 hover:text-[#7C5A43] hover:underline dark:text-[#F5F1EB] dark:hover:text-[#C49A7B]"
                    >
                      {team.teamName}
                    </button>
                    <div className="mt-0.5 text-[#6B5E53] dark:text-[#A89B8E]">{team.college}</div>
                  </td>
                  <td className="max-w-xs px-4 py-3.5 align-top">
                    <div className="text-[#7C5A43] dark:text-[#C49A7B]">{team.track}</div>
                    <div className="mt-0.5 truncate font-medium">{team.projectTitle}</div>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-medium">{team.leaderName}</div>
                    <div className="mt-0.5 text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                      {team.leaderPhone}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right align-top font-mono-num font-medium">
                    {team.memberCount}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <span
                      className={`font-medium ${
                        team.checkedIn
                          ? 'text-[#3B6249] dark:text-[#6FA684]'
                          : 'text-[#A62626] dark:text-[#C94A4A]'
                      }`}
                    >
                      {team.checkedIn ? 'Checked In' : team.registrationStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right align-top">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenDetails(team.id)}
                        className="inline-flex h-8 items-center rounded-lg border border-[rgba(26,23,21,0.14)] px-2.5 text-xs font-medium text-[#7C5A43] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:text-[#C49A7B] dark:hover:bg-[#191614]"
                      >
                        Register
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleCheckIn(team)}
                        className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          team.checkedIn
                            ? 'border-[rgba(26,23,21,0.14)] text-[#6B5E53] hover:text-[#1A1715] dark:border-[rgba(245,241,235,0.14)] dark:text-[#A89B8E]'
                            : 'border-[#3B6249]/35 text-[#3B6249] hover:bg-[#3B6249]/10 dark:border-[#6FA684]/35 dark:text-[#6FA684]'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{team.checkedIn ? 'Undo' : 'Check In'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(team)}
                        aria-label={`Edit ${team.teamName}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B5E53] hover:bg-[#F3EFEA] hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:bg-[#191614]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTeam(team)}
                        aria-label={`Delete ${team.teamName}`}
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
                  <td colSpan={7} className="px-4 py-10 text-center text-[#6B5E53] dark:text-[#A89B8E]">
                    No teams match the current search or filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Team Modal */}
      <ModalShell
        open={modalOpen}
        title={editingId ? 'Edit Finalist Team' : 'Register Finalist Team'}
        subtitle="Saved directly to IGNITE 2.0 participant records"
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Team ID</label>
              <input
                required
                maxLength={32}
                value={form.teamId}
                onChange={(e) => setForm({ ...form, teamId: e.target.value })}
                className={`${INPUT_CLASS} font-mono-num`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Registration ID</label>
              <input
                required
                maxLength={32}
                value={form.registrationId}
                onChange={(e) => setForm({ ...form, registrationId: e.target.value })}
                className={`${INPUT_CLASS} font-mono-num`}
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
              <label className={LABEL_CLASS}>Registration Status</label>
              <select
                value={form.registrationStatus}
                onChange={(e) =>
                  setForm({
                    ...form,
                    registrationStatus: e.target.value as TeamDoc['registrationStatus'],
                  })
                }
                className={INPUT_CLASS}
              >
                <option value="Confirmed Finalist">Confirmed Finalist</option>
                <option value="Check-In Required">Check-In Required</option>
                <option value="Verification Pending">Verification Pending</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>College / Institution</label>
              <input
                required
                maxLength={160}
                value={form.college}
                onChange={(e) => setForm({ ...form, college: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Department</label>
              <input
                maxLength={120}
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Track</label>
              <input
                required
                maxLength={100}
                value={form.track}
                onChange={(e) => setForm({ ...form, track: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Leader Name</label>
              <input
                required
                maxLength={100}
                value={form.leaderName}
                onChange={(e) => setForm({ ...form, leaderName: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Leader Phone</label>
              <input
                maxLength={32}
                value={form.leaderPhone}
                onChange={(e) => setForm({ ...form, leaderPhone: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Leader Email</label>
              <input
                type="email"
                maxLength={160}
                value={form.leaderEmail}
                onChange={(e) => setForm({ ...form, leaderEmail: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Pitch Slot</label>
              <input
                maxLength={32}
                value={form.assignedPitchSlotId}
                onChange={(e) => setForm({ ...form, assignedPitchSlotId: e.target.value })}
                placeholder="SLOT-01"
                className={`${INPUT_CLASS} font-mono-num`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Member Names (comma-separated, max 8)</label>
              <input
                value={membersText}
                onChange={(e) => setMembersText(e.target.value)}
                placeholder="Member 1, Member 2, Member 3, Member 4"
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Project Title</label>
              <input
                required
                maxLength={180}
                value={form.projectTitle}
                onChange={(e) => setForm({ ...form, projectTitle: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Project Abstract</label>
              <textarea
                rows={3}
                maxLength={1200}
                value={form.projectAbstract}
                onChange={(e) => setForm({ ...form, projectAbstract: e.target.value })}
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
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Register Team'}
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
