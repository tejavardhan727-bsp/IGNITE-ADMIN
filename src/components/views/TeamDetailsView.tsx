import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { INPUT_CLASS, LABEL_CLASS } from '../ui/ModalShell';
import type {
  DirectoryPersonDoc,
  FoodCouponDoc,
  PitchingSlotDoc,
  TeamDoc,
} from '../../types/admin';

interface TeamDetailsViewProps {
  teams: TeamDoc[];
  pitchingSlots: PitchingSlotDoc[];
  people: DirectoryPersonDoc[];
  foodCoupons: FoodCouponDoc[];
  selectedTeamId: string | null;
  onSelectTeam: (id: string | null) => void;
  onSaveTeam: (team: Omit<TeamDoc, 'id'>, existingId?: string) => Promise<void>;
  onToggleCheckIn: (team: TeamDoc) => Promise<void>;
  onDeleteTeam: (team: TeamDoc) => Promise<void>;
}

const EMPTY_TEAM: Omit<TeamDoc, 'id'> = {
  teamId: '',
  registrationId: '',
  teamName: '',
  college: 'P.E.S. College of Engineering, Mandya',
  department: '',
  track: 'AgriTech & Rural Innovation',
  registrationStatus: 'Confirmed Finalist',
  checkedIn: false,
  projectTitle: '',
  projectAbstract: '',
  memberCount: 1,
  leaderName: '',
  leaderEmail: '',
  leaderPhone: '',
  memberNames: [''],
  assignedPitchSlotId: '',
  assignedVolunteerId: '',
};

export function TeamDetailsView({
  teams,
  pitchingSlots,
  people,
  foodCoupons,
  selectedTeamId,
  onSelectTeam,
  onSaveTeam,
  onToggleCheckIn,
  onDeleteTeam,
}: TeamDetailsViewProps) {
  const [search, setSearch] = useState('');
  const [creatingNew, setCreatingNew] = useState(false);
  const [form, setForm] = useState<Omit<TeamDoc, 'id'>>(EMPTY_TEAM);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const volunteers = useMemo(
    () => people.filter((p) => p.directoryType === 'Volunteer'),
    [people],
  );

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return teams;
    return teams.filter(
      (t) =>
        t.teamName.toLowerCase().includes(q) ||
        t.teamId.toLowerCase().includes(q) ||
        t.college.toLowerCase().includes(q) ||
        t.leaderName.toLowerCase().includes(q),
    );
  }, [teams, search]);

  const activeTeam = useMemo(() => {
    if (creatingNew) return null;
    if (selectedTeamId) {
      const found = teams.find((t) => t.id === selectedTeamId);
      if (found) return found;
    }
    return teams[0] ?? null;
  }, [creatingNew, selectedTeamId, teams]);

  // Sync form whenever activeTeam changes
  useEffect(() => {
    if (creatingNew) return;
    if (activeTeam) {
      const { id: _id, ...rest } = activeTeam;
      setForm({
        ...rest,
        memberNames: rest.memberNames.length > 0 ? [...rest.memberNames] : [''],
      });
      setDirty(false);
      setConfirmDelete(false);
    }
  }, [activeTeam, creatingNew]);

  const linkedCoupons = useMemo(() => {
    if (!activeTeam) return [];
    return foodCoupons.filter(
      (c) =>
        c.teamId.toLowerCase() === activeTeam.teamId.toLowerCase() ||
        c.teamName.toLowerCase() === activeTeam.teamName.toLowerCase(),
    );
  }, [activeTeam, foodCoupons]);

  const linkedSlot = useMemo(() => {
    if (!activeTeam) return null;
    return (
      pitchingSlots.find(
        (s) =>
          s.slotCode.toLowerCase() === activeTeam.assignedPitchSlotId.toLowerCase() ||
          s.teamId.toLowerCase() === activeTeam.teamId.toLowerCase(),
      ) ?? null
    );
  }, [activeTeam, pitchingSlots]);

  const updateField = <K extends keyof Omit<TeamDoc, 'id'>>(
    key: K,
    value: Omit<TeamDoc, 'id'>[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleMemberChange = (idx: number, value: string) => {
    setForm((prev) => {
      const next = [...prev.memberNames];
      next[idx] = value;
      return { ...prev, memberNames: next };
    });
    setDirty(true);
  };

  const handleAddMember = () => {
    if (form.memberNames.length >= 8) return;
    setForm((prev) => ({ ...prev, memberNames: [...prev.memberNames, ''] }));
    setDirty(true);
  };

  const handleRemoveMember = (idx: number) => {
    setForm((prev) => {
      const next = prev.memberNames.filter((_, i) => i !== idx);
      return { ...prev, memberNames: next.length > 0 ? next : [''] };
    });
    setDirty(true);
  };

  const startNewTeam = () => {
    const nextNum = String(teams.length + 1).padStart(3, '0');
    setCreatingNew(true);
    setConfirmDelete(false);
    setForm({
      ...EMPTY_TEAM,
      teamId: `IGN2-FIN-${nextNum}`,
      registrationId: `REG-2026-${101 + teams.length}`,
      memberNames: [''],
    });
    setDirty(true);
  };

  const selectExistingTeam = (id: string) => {
    setCreatingNew(false);
    setConfirmDelete(false);
    onSelectTeam(id);
  };

  const handleReset = () => {
    if (creatingNew) {
      setCreatingNew(false);
      return;
    }
    if (activeTeam) {
      const { id: _id, ...rest } = activeTeam;
      setForm({
        ...rest,
        memberNames: rest.memberNames.length > 0 ? [...rest.memberNames] : [''],
      });
      setDirty(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanedMembers = form.memberNames
        .map((m) => m.trim())
        .filter(Boolean)
        .slice(0, 8);
      await onSaveTeam(
        {
          ...form,
          memberNames: cleanedMembers,
          memberCount: cleanedMembers.length > 0 ? cleanedMembers.length : form.memberCount,
        },
        creatingNew ? undefined : activeTeam?.id,
      );
      setDirty(false);
      if (creatingNew) {
        setCreatingNew(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!activeTeam) return;
    await onDeleteTeam(activeTeam);
    setConfirmDelete(false);
    onSelectTeam(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[rgba(26,23,21,0.1)] pb-5 sm:flex-row sm:items-end dark:border-[rgba(245,241,235,0.1)]">
        <div>
          <p className="text-xs font-medium text-[#7C5A43] dark:text-[#C49A7B]">
            Team Profile &amp; Record Editor
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">
            Team Details
          </h2>
          <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            Inspect and edit complete finalist team profiles, roster members, project details, and assignments
          </p>
        </div>

        <button
          type="button"
          onClick={startNewTeam}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#231F1D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
        >
          <Plus className="h-4 w-4" />
          <span>New Team</span>
        </button>
      </div>

      {/* Mobile Team Picker (< lg) */}
      <div className="space-y-2 lg:hidden">
        <label htmlFor="mobile-team-select" className={LABEL_CLASS}>
          Select Team to Edit ({teams.length})
        </label>
        <select
          id="mobile-team-select"
          value={creatingNew ? '__new__' : activeTeam?.id ?? ''}
          onChange={(e) => {
            if (e.target.value === '__new__') {
              startNewTeam();
            } else {
              selectExistingTeam(e.target.value);
            }
          }}
          className={INPUT_CLASS}
        >
          {creatingNew && <option value="__new__">+ New Finalist Team (Unsaved)</option>}
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.teamId} — {t.teamName} ({t.checkedIn ? 'Checked In' : 'Pending'})
            </option>
          ))}
          {teams.length === 0 && !creatingNew && (
            <option value="">No teams available</option>
          )}
        </select>
      </div>

      {/* Master-Detail Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Directory List (Desktop >= lg) */}
        <aside className="hidden lg:col-span-4 lg:block">
          <div className="sticky top-20 overflow-hidden rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
            <div className="border-b border-[rgba(26,23,21,0.09)] p-3 dark:border-[rgba(245,241,235,0.09)]">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B5E53] dark:text-[#A89B8E]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter teams..."
                  className="h-10 w-full rounded-xl border border-[rgba(26,23,21,0.12)] bg-[#FAF8F5] pr-3 pl-9 text-xs text-[#1A1715] placeholder:text-[#6B5E53]/65 focus:border-[#7C5A43] focus:outline-none dark:border-[rgba(245,241,235,0.12)] dark:bg-[#12100E] dark:text-[#F5F1EB] dark:placeholder:text-[#A89B8E]/60"
                />
              </div>
            </div>

            <div className="max-h-[calc(100vh-14rem)] divide-y divide-[rgba(26,23,21,0.07)] overflow-y-auto dark:divide-[rgba(245,241,235,0.07)]">
              {filteredTeams.map((team) => {
                const isSelected = !creatingNew && activeTeam?.id === team.id;
                return (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => selectExistingTeam(team.id)}
                    className={`w-full px-4 py-3.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-[#F3EFEA] dark:bg-[#27211D]'
                        : 'hover:bg-[#FAF8F5] dark:hover:bg-[#191614]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[11px] font-semibold text-[#7C5A43] dark:text-[#C49A7B]">
                        {team.teamId}
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          team.checkedIn
                            ? 'text-[#3B6249] dark:text-[#6FA684]'
                            : 'text-[#A62626] dark:text-[#C94A4A]'
                        }`}
                      >
                        {team.checkedIn ? 'Checked In' : 'Pending'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                      {team.teamName}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                      {team.college} · {team.memberCount} members
                    </p>
                  </button>
                );
              })}
              {filteredTeams.length === 0 && (
                <div className="p-6 text-center text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                  No matching teams found.
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Right Full Team Editor */}
        <section className="lg:col-span-8">
          {!activeTeam && !creatingNew ? (
            <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-10 text-center dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
              <p className="font-display text-base font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                No teams recorded yet
              </p>
              <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                Create your first finalist team record to edit its full profile, members, and assignments.
              </p>
              <button
                type="button"
                onClick={startNewTeam}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#231F1D] px-4 text-xs font-medium text-white hover:bg-[#3A322E] dark:bg-[#F5F1EB] dark:text-[#161311]"
              >
                <Plus className="h-4 w-4" />
                <span>Add First Team</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Summary Strip + Quick Check-In */}
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:flex-row sm:items-center dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                    <span className="font-mono-num font-semibold text-[#7C5A43] dark:text-[#C49A7B]">
                      {form.teamId || 'NEW TEAM'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{form.registrationId || 'Pending ID'}</span>
                    {dirty && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#A62626] dark:text-[#C94A4A]">
                          Unsaved edits
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 truncate font-display text-lg font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                    {creatingNew ? form.teamName || 'New Finalist Team' : form.teamName}
                  </h3>
                </div>

                {activeTeam && !creatingNew && (
                  <button
                    type="button"
                    onClick={() => onToggleCheckIn(activeTeam)}
                    className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-xs font-medium transition-colors whitespace-nowrap ${
                      activeTeam.checkedIn
                        ? 'border border-[#3B6249]/35 text-[#3B6249] hover:bg-[#3B6249]/10 dark:border-[#6FA684]/35 dark:text-[#6FA684]'
                        : 'bg-[#231F1D] text-white hover:bg-[#3A322E] dark:bg-[#F5F1EB] dark:text-[#161311]'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                    <span>{activeTeam.checkedIn ? 'Checked In' : 'Mark Checked In'}</span>
                  </button>
                )}
              </div>

              {/* Section 1: Identity & Institution */}
              <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <h4 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                  1. Team Identity &amp; Registration
                </h4>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className={LABEL_CLASS}>Team ID</label>
                    <input
                      required
                      maxLength={32}
                      value={form.teamId}
                      onChange={(e) => updateField('teamId', e.target.value)}
                      className={`${INPUT_CLASS} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Registration ID</label>
                    <input
                      required
                      maxLength={32}
                      value={form.registrationId}
                      onChange={(e) => updateField('registrationId', e.target.value)}
                      className={`${INPUT_CLASS} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Team Name</label>
                    <input
                      required
                      maxLength={100}
                      value={form.teamName}
                      onChange={(e) => updateField('teamName', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Registration Status</label>
                    <select
                      value={form.registrationStatus}
                      onChange={(e) =>
                        updateField(
                          'registrationStatus',
                          e.target.value as TeamDoc['registrationStatus'],
                        )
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
                      onChange={(e) => updateField('college', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Department</label>
                    <input
                      maxLength={120}
                      value={form.department}
                      onChange={(e) => updateField('department', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Competition Track</label>
                    <input
                      required
                      maxLength={100}
                      value={form.track}
                      onChange={(e) => updateField('track', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Leader & Team Members */}
              <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                    2. Team Leader &amp; Members
                  </h4>
                  <span className="font-mono-num text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                    {form.memberNames.filter((m) => m.trim()).length} / 8 members
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className={LABEL_CLASS}>Leader Name</label>
                    <input
                      required
                      maxLength={100}
                      value={form.leaderName}
                      onChange={(e) => updateField('leaderName', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Leader Phone</label>
                    <input
                      maxLength={32}
                      value={form.leaderPhone}
                      onChange={(e) => updateField('leaderPhone', e.target.value)}
                      className={`${INPUT_CLASS} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Leader Email</label>
                    <input
                      type="email"
                      maxLength={160}
                      value={form.leaderEmail}
                      onChange={(e) => updateField('leaderEmail', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div className="mt-5 border-t border-[rgba(26,23,21,0.08)] pt-4 dark:border-[rgba(245,241,235,0.08)]">
                  <div className="flex items-center justify-between gap-2">
                    <label className={LABEL_CLASS}>Member Roster</label>
                    <button
                      type="button"
                      onClick={handleAddMember}
                      disabled={form.memberNames.length >= 8}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[rgba(26,23,21,0.14)] px-3 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] disabled:opacity-45 dark:border-[rgba(245,241,235,0.14)] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Add Member</span>
                    </button>
                  </div>

                  <div className="mt-2.5 space-y-2">
                    {form.memberNames.map((member, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="font-mono-num w-6 shrink-0 text-right text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                          {idx + 1}.
                        </span>
                        <input
                          maxLength={100}
                          value={member}
                          onChange={(e) => handleMemberChange(idx, e.target.value)}
                          placeholder={`Member ${idx + 1} full name`}
                          className={INPUT_CLASS}
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(idx)}
                          aria-label={`Remove member ${idx + 1}`}
                          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[rgba(26,23,21,0.12)] text-[#6B5E53] hover:text-[#A62626] dark:border-[rgba(245,241,235,0.12)] dark:text-[#A89B8E] dark:hover:text-[#C94A4A]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Section 3: Project Information */}
              <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <h4 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                  3. Project Submission
                </h4>
                <div className="mt-4 space-y-4">
                  <div>
                    <label className={LABEL_CLASS}>Project Title</label>
                    <input
                      required
                      maxLength={180}
                      value={form.projectTitle}
                      onChange={(e) => updateField('projectTitle', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Project Abstract</label>
                    <textarea
                      rows={4}
                      maxLength={1200}
                      value={form.projectAbstract}
                      onChange={(e) => updateField('projectAbstract', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Event Assignments & Linked Passes */}
              <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <h4 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                  4. Stage Slot, Volunteer &amp; Linked Passes
                </h4>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className={LABEL_CLASS}>Assigned Pitch Slot</label>
                    <input
                      list="pitch-slot-options"
                      maxLength={32}
                      value={form.assignedPitchSlotId}
                      onChange={(e) => updateField('assignedPitchSlotId', e.target.value)}
                      placeholder="SLOT-01"
                      className={`${INPUT_CLASS} font-mono-num`}
                    />
                    <datalist id="pitch-slot-options">
                      {pitchingSlots.map((slot) => (
                        <option key={slot.id} value={slot.slotCode}>
                          {slot.slotCode} · {slot.reportingTime} · {slot.venue}
                        </option>
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Assigned Volunteer ID</label>
                    <input
                      list="volunteer-options"
                      maxLength={32}
                      value={form.assignedVolunteerId}
                      onChange={(e) => updateField('assignedVolunteerId', e.target.value)}
                      placeholder="IGN2-VOL-001"
                      className={`${INPUT_CLASS} font-mono-num`}
                    />
                    <datalist id="volunteer-options">
                      {volunteers.map((v) => (
                        <option key={v.id} value={v.code || v.name}>
                          {v.name} {v.phone ? `· ${v.phone}` : ''}
                        </option>
                      ))}
                    </datalist>
                  </div>
                </div>

                {activeTeam && !creatingNew && (
                  <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[rgba(26,23,21,0.08)] pt-4 text-xs sm:grid-cols-2 dark:border-[rgba(245,241,235,0.08)]">
                    <div className="rounded-xl bg-[#FAF8F5] p-3.5 dark:bg-[#12100E]">
                      <p className="text-[11px] font-medium text-[#7C5A43] dark:text-[#C49A7B]">
                        Linked Pitching Slot
                      </p>
                      {linkedSlot ? (
                        <p className="mt-1 text-[#1A1715] dark:text-[#F5F1EB]">
                          <span className="font-mono-num font-semibold">{linkedSlot.slotCode}</span>{' '}
                          · {linkedSlot.reportingTime} · {linkedSlot.venue}
                        </p>
                      ) : (
                        <p className="mt-1 text-[#6B5E53] dark:text-[#A89B8E]">
                          No matching slot scheduled yet.
                        </p>
                      )}
                    </div>
                    <div className="rounded-xl bg-[#FAF8F5] p-3.5 dark:bg-[#12100E]">
                      <p className="text-[11px] font-medium text-[#7C5A43] dark:text-[#C49A7B]">
                        Linked Food Coupons
                      </p>
                      <p className="mt-1 text-[#1A1715] dark:text-[#F5F1EB]">
                        <span className="font-mono-num font-semibold">{linkedCoupons.length}</span>{' '}
                        issued ·{' '}
                        <span className="font-mono-num font-semibold text-[#3B6249] dark:text-[#6FA684]">
                          {linkedCoupons.filter((c) => c.status === 'Redeemed').length}
                        </span>{' '}
                        redeemed
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Footer */}
              <div className="flex flex-col-reverse justify-between gap-3 rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-4 sm:flex-row sm:items-center dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <div>
                  {activeTeam && !creatingNew && (
                    confirmDelete ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-[#A62626] dark:text-[#C94A4A]">
                          Remove this team?
                        </span>
                        <button
                          type="button"
                          onClick={handleDelete}
                          className="min-h-[40px] rounded-xl bg-[#A62626] px-3.5 text-xs font-medium text-white hover:bg-[#8C1F1F]"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="min-h-[40px] rounded-xl border border-[rgba(26,23,21,0.14)] px-3 text-xs font-medium text-[#6B5E53] dark:border-[rgba(245,241,235,0.14)] dark:text-[#A89B8E]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-[#A62626] transition-colors hover:bg-[#A62626]/10 dark:text-[#C94A4A]"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>Delete Team</span>
                      </button>
                    )
                  )}
                </div>

                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={handleReset}
                    disabled={!dirty && !creatingNew}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[rgba(26,23,21,0.14)] px-4 text-xs font-medium text-[#6B5E53] transition-colors hover:bg-[#F3EFEA] disabled:opacity-40 dark:border-[rgba(245,241,235,0.14)] dark:text-[#A89B8E] dark:hover:bg-[#27211D]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{creatingNew ? 'Cancel' : 'Reset'}</span>
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#231F1D] px-5 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] disabled:opacity-60 dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
                  >
                    <Save className="h-4 w-4" />
                    <span>
                      {saving
                        ? 'Saving...'
                        : creatingNew
                          ? 'Create Team'
                          : 'Save Team Details'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
