import React, { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { INPUT_CLASS, LABEL_CLASS } from '../ui/ModalShell';
import { downloadExcel, downloadPdf } from '../../utils/exportUtils';
import type { DirectoryPersonDoc, TeamDoc } from '../../types/admin';

interface AssignedCoordinatorViewProps {
  people: DirectoryPersonDoc[];
  teams: TeamDoc[];
  onSavePerson: (person: Omit<DirectoryPersonDoc, 'id'>, existingId?: string) => Promise<void>;
  onDeletePerson: (person: DirectoryPersonDoc) => Promise<void>;
}

const EMPTY_VOLUNTEER: Omit<DirectoryPersonDoc, 'id'> = {
  directoryType: 'Organiser',
  code: '',
  name: '',
  roleTitle: 'Jury Coordinator',
  group: 'Jury Coordinators',
  category: 'Jury & Track Coordination',
  department: '',
  college: 'P.E.S. College of Engineering, Mandya',
  phone: '',
  email: '',
  linkedin: '',
  location: 'AICTE IDEA Lab, PESCE, Mandya',
  assignedTeamId: '',
  assignedTeamName: '',
  priority: false,
  usnOrId: '',
  shiftWindow: '8:00 AM – 6:30 PM',
  notes: '',
};

export function AssignedCoordinatorView({
  people,
  teams,
  onSavePerson,
  onDeletePerson,
}: AssignedCoordinatorViewProps) {
  const coordinators = useMemo(
    () => people.filter((p) => p.group === 'Jury Coordinators'),
    [people],
  );

  const [search, setSearch] = useState('');
  const [assignmentFilter, setAssignmentFilter] = useState<'all' | 'assigned' | 'unassigned'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creatingNew, setCreatingNew] = useState(false);
  const [form, setForm] = useState<Omit<DirectoryPersonDoc, 'id'>>(EMPTY_VOLUNTEER);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return coordinators.filter((v) => {
      const hasTeam = Boolean(v.assignedTeamId.trim() || v.assignedTeamName.trim());
      if (assignmentFilter === 'assigned' && !hasTeam) return false;
      if (assignmentFilter === 'unassigned' && hasTeam) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.code.toLowerCase().includes(q) ||
        v.phone.toLowerCase().includes(q) ||
        v.email.toLowerCase().includes(q) ||
        (v.linkedin || '').toLowerCase().includes(q) ||
        v.department.toLowerCase().includes(q) ||
        v.assignedTeamId.toLowerCase().includes(q) ||
        v.assignedTeamName.toLowerCase().includes(q) ||
        v.location.toLowerCase().includes(q)
      );
    });
  }, [coordinators, search, assignmentFilter]);

  const activeCoordinator = useMemo(() => {
    if (creatingNew) return null;
    if (selectedId) {
      const found = coordinators.find((v) => v.id === selectedId);
      if (found) return found;
    }
    return coordinators[0] ?? null;
  }, [creatingNew, selectedId, coordinators]);

  useEffect(() => {
    if (creatingNew) return;
    if (activeCoordinator) {
      const { id: _id, ...rest } = activeCoordinator;
      setForm({
        ...EMPTY_VOLUNTEER,
        ...rest,
        directoryType: 'Organiser',
      });
      setDirty(false);
      setConfirmDelete(false);
    }
  }, [activeCoordinator, creatingNew]);

  const updateField = <K extends keyof Omit<DirectoryPersonDoc, 'id'>>(
    key: K,
    value: Omit<DirectoryPersonDoc, 'id'>[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSelectTeamAssignment = (teamIdValue: string) => {
    if (!teamIdValue) {
      setForm((prev) => ({ ...prev, assignedTeamId: '', assignedTeamName: '' }));
      setDirty(true);
      return;
    }
    const matched = teams.find((t) => t.teamId === teamIdValue || t.id === teamIdValue);
    setForm((prev) => ({
      ...prev,
      assignedTeamId: matched ? matched.teamId : teamIdValue,
      assignedTeamName: matched ? matched.teamName : prev.assignedTeamName,
    }));
    setDirty(true);
  };

  const startNewCoordinator = () => {
    const nextNum = String(coordinators.length + 1).padStart(3, '0');
    setCreatingNew(true);
    setConfirmDelete(false);
    setForm({
      ...EMPTY_VOLUNTEER,
      code: `IGN2-JCO-${nextNum}`,
    });
    setDirty(true);
  };

  const selectCoordinator = (id: string) => {
    setCreatingNew(false);
    setConfirmDelete(false);
    setSelectedId(id);
  };

  const handleReset = () => {
    if (creatingNew) {
      setCreatingNew(false);
      return;
    }
    if (activeCoordinator) {
      const { id: _id, ...rest } = activeCoordinator;
      setForm({
        ...EMPTY_VOLUNTEER,
        ...rest,
        directoryType: 'Organiser',
      });
      setDirty(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      await onSavePerson(
        {
          ...form,
          directoryType: 'Organiser',
          group: 'Jury Coordinators',
        },
        creatingNew ? undefined : activeCoordinator?.id,
      );
      setDirty(false);
      if (creatingNew) setCreatingNew(false);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'The coordinator could not be saved. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!activeCoordinator) return;
    setSaveError(null);
    try {
      await onDeletePerson(activeCoordinator);
      setConfirmDelete(false);
      setSelectedId(null);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'The coordinator could not be deleted. Please try again.');
    }
  };

  const coordinatorExportColumns = [
    { key: 'code', label: 'Coordinator ID' },
    { key: 'name', label: 'Full Name' },
    { key: 'usnOrId', label: 'USN / Roll No' },
    { key: 'roleTitle', label: 'Role / Duty' },
    { key: 'category', label: 'Duty Category' },
    { key: 'department', label: 'Department' },
    { key: 'college', label: 'College' },
    { key: 'phone', label: 'Phone' },
    { key: 'email', label: 'Email' },
    { key: 'linkedin', label: 'LinkedIn' },
    { key: 'location', label: 'Station / Location' },
    { key: 'shiftWindow', label: 'Shift Window' },
    { key: 'assignedTeamId', label: 'Assigned Team ID' },
    { key: 'assignedTeamName', label: 'Assigned Team Name' },
    { key: 'priority', label: 'Lead Coordinator' },
    { key: 'notes', label: 'Notes' },
  ] as const;

  const coordinatorExportRows = () =>
    coordinators.map((v) => ({
      ...v,
      usnOrId: v.usnOrId || '',
      shiftWindow: v.shiftWindow || '',
      linkedin: (v as unknown as { linkedin?: string }).linkedin || '',
      notes: v.notes || '',
      priority: v.priority ? 'Yes' : 'No',
    }));

  const handleExportCoordinatorsExcel = () => {
    downloadExcel(
      'ignite2-assigned-coordinators.xlsx',
      'Jury Coordinators',
      coordinatorExportColumns,
      coordinatorExportRows(),
    );
  };

  const handleExportCoordinatorsPdf = () => {
    downloadPdf(
      'ignite2-assigned-coordinators.pdf',
      'Assigned Coordinators Roster',
      `${coordinators.length} coordinators · ${assignedCount} assigned to teams`,
      [
        { key: 'code', label: 'ID' },
        { key: 'name', label: 'Name' },
        { key: 'roleTitle', label: 'Role' },
        { key: 'department', label: 'Dept' },
        { key: 'phone', label: 'Phone' },
        { key: 'email', label: 'Email' },
        { key: 'location', label: 'Station' },
        { key: 'assignedTeamId', label: 'Team ID' },
        { key: 'assignedTeamName', label: 'Assigned Team' },
      ],
      coordinatorExportRows(),
    );
  };

  const assignedCount = coordinators.filter(
    (v) => v.assignedTeamId.trim() || v.assignedTeamName.trim(),
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[rgba(26,23,21,0.1)] pb-5 sm:flex-row sm:items-end dark:border-[rgba(245,241,235,0.1)]">
        <div>
          <p className="text-xs font-medium text-[#7C5A43] dark:text-[#C49A7B]">
            Team Escorts &amp; Floor Coordination
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">
            Assigned Coordinators
          </h2>
          <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            {coordinators.length} coordinators · {assignedCount} assigned to finalist teams · Edit full contact, duty, station, and team assignment details
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCoordinatorsExcel}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportCoordinatorsPdf}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
          >
            <FileText className="h-4 w-4" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={startNewCoordinator}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#231F1D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Coordinator</span>
          </button>
        </div>
      </div>

      {/* Mobile Coordinator Picker (< lg) */}
      <div className="space-y-2 lg:hidden">
        <label htmlFor="mobile-coordinator-select" className={LABEL_CLASS}>
          Select Coordinator to Edit ({coordinators.length})
        </label>
        <select
          id="mobile-coordinator-select"
          value={creatingNew ? '__new__' : activeCoordinator?.id ?? ''}
          onChange={(e) => {
            if (e.target.value === '__new__') {
              startNewCoordinator();
            } else {
              selectCoordinator(e.target.value);
            }
          }}
          className={INPUT_CLASS}
        >
          {creatingNew && <option value="__new__">+ New Coordinator (Unsaved)</option>}
          {coordinators.map((v) => (
            <option key={v.id} value={v.id}>
              {v.code || 'VOL'} — {v.name}
              {v.assignedTeamName ? ` (${v.assignedTeamName})` : ' (Unassigned)'}
            </option>
          ))}
          {coordinators.length === 0 && !creatingNew && (
            <option value="">No coordinators available</option>
          )}
        </select>
      </div>

      {/* Master-Detail Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Directory Sidebar (Desktop >= lg) */}
        <aside className="hidden lg:col-span-4 lg:block">
          <div className="sticky top-20 overflow-hidden rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
            <div className="space-y-2.5 border-b border-[rgba(26,23,21,0.09)] p-3 dark:border-[rgba(245,241,235,0.09)]">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B5E53] dark:text-[#A89B8E]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search coordinator, code, team..."
                  className="h-10 w-full rounded-xl border border-[rgba(26,23,21,0.12)] bg-[#FAF8F5] pr-3 pl-9 text-xs text-[#1A1715] placeholder:text-[#6B5E53]/65 focus:border-[#7C5A43] focus:outline-none dark:border-[rgba(245,241,235,0.12)] dark:bg-[#12100E] dark:text-[#F5F1EB] dark:placeholder:text-[#A89B8E]/60"
                />
              </div>

              <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F3EFEA] p-1 dark:bg-[#191614]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'assigned', label: 'Assigned' },
                    { id: 'unassigned', label: 'Open' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAssignmentFilter(f.id)}
                    className={`h-8 rounded-md text-[11px] font-medium transition-colors ${
                      assignmentFilter === f.id
                        ? 'bg-white text-[#1A1715] dark:bg-[#27211D] dark:text-[#F5F1EB]'
                        : 'text-[#6B5E53] hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:text-[#F5F1EB]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[calc(100vh-17rem)] divide-y divide-[rgba(26,23,21,0.07)] overflow-y-auto dark:divide-[rgba(245,241,235,0.07)]">
              {filtered.map((vol) => {
                const isSelected = !creatingNew && activeCoordinator?.id === vol.id;
                const hasTeam = Boolean(vol.assignedTeamId || vol.assignedTeamName);
                return (
                  <button
                    key={vol.id}
                    type="button"
                    onClick={() => selectCoordinator(vol.id)}
                    className={`w-full px-4 py-3.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-[#F3EFEA] dark:bg-[#27211D]'
                        : 'hover:bg-[#FAF8F5] dark:hover:bg-[#191614]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[11px] font-semibold text-[#7C5A43] dark:text-[#C49A7B]">
                        {vol.code || 'UNASSIGNED ID'}
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          hasTeam
                            ? 'text-[#3B6249] dark:text-[#6FA684]'
                            : 'text-[#6B5E53] dark:text-[#A89B8E]'
                        }`}
                      >
                        {hasTeam ? vol.assignedTeamId || 'Assigned' : 'Open'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                      {vol.name}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                      {vol.assignedTeamName
                        ? `Team: ${vol.assignedTeamName}`
                        : vol.roleTitle || 'Floor Support'}
                      {vol.phone ? ` · ${vol.phone}` : ''}
                    </p>
                  </button>
                );
              })}
              {filtered.length === 0 && (
                <div className="p-6 text-center text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                  No coordinators match your search.
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Right Full Coordinator Details Editor */}
        <section className="lg:col-span-8">
          {!activeCoordinator && !creatingNew ? (
            <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-10 text-center dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
              <p className="font-display text-base font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                No assigned coordinators yet
              </p>
              <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                Add your first coordinator to manage their contact info, station, shift, and team assignment.
              </p>
              <button
                type="button"
                onClick={startNewCoordinator}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#231F1D] px-4 text-xs font-medium text-white hover:bg-[#3A322E] dark:bg-[#F5F1EB] dark:text-[#161311]"
              >
                <Plus className="h-4 w-4" />
                <span>Add Coordinator</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {saveError && (
                <div role="alert" className="rounded-xl border border-[#A62626]/30 bg-[#A62626]/5 px-4 py-3 text-sm text-[#A62626] dark:border-[#C94A4A]/30 dark:bg-[#C94A4A]/10 dark:text-[#F08A8A]">
                  <p className="font-semibold">Save failed</p>
                  <p className="mt-1 break-words">{saveError}</p>
                  <button type="button" onClick={() => setSaveError(null)} className="mt-2 text-xs font-semibold underline">Dismiss</button>
                </div>
              )}
              {/* Summary Strip */}
              <div className="flex flex-col justify-between gap-2 rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:flex-row sm:items-center dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                    <span className="font-mono-num font-semibold text-[#7C5A43] dark:text-[#C49A7B]">
                      {form.code || 'NEW VOLUNTEER'}
                    </span>
                    {form.assignedTeamName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-[#3B6249] dark:text-[#6FA684]">
                          Assigned to {form.assignedTeamName}
                        </span>
                      </>
                    )}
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
                    {creatingNew ? form.name || 'New Assigned Coordinator' : form.name}
                  </h3>
                </div>
                {form.priority && (
                  <span className="shrink-0 text-xs font-medium text-[#A62626] dark:text-[#C94A4A]">
                    Lead Coordinator
                  </span>
                )}
              </div>

              {/* Section 1: Coordinator Identity & Academic Info */}
              <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <h4 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                  1. Coordinator Identity &amp; Role
                </h4>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className={LABEL_CLASS}>Coordinator ID / Badge Code</label>
                    <input
                      required
                      maxLength={32}
                      value={form.code}
                      onChange={(e) => updateField('code', e.target.value)}
                      placeholder="IGN2-VOL-001"
                      className={`${INPUT_CLASS} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>USN / College Roll Number</label>
                    <input
                      maxLength={40}
                      value={form.usnOrId || ''}
                      onChange={(e) => updateField('usnOrId', e.target.value)}
                      placeholder="4PS23CS001"
                      className={`${INPUT_CLASS} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Full Name</label>
                    <input
                      required
                      maxLength={100}
                      value={form.name}
                      onChange={(e) => updateField('name', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Role / Duty Title</label>
                    <input
                      required
                      maxLength={140}
                      value={form.roleTitle}
                      onChange={(e) => updateField('roleTitle', e.target.value)}
                      placeholder="Assigned Team Coordinator"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Duty Category</label>
                    <input
                      maxLength={64}
                      value={form.category}
                      onChange={(e) => updateField('category', e.target.value)}
                      placeholder="Team Escort / Registration / Stage"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Coordinator Group / Wing</label>
                    <input
                      maxLength={40}
                      value={form.group}
                      onChange={(e) => updateField('group', e.target.value)}
                      placeholder="Coordinator"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Department / Branch</label>
                    <input
                      maxLength={120}
                      value={form.department}
                      onChange={(e) => updateField('department', e.target.value)}
                      placeholder="Computer Science & Engineering"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>College / Institution</label>
                    <input
                      maxLength={160}
                      value={form.college}
                      onChange={(e) => updateField('college', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Contact, Station & Shift */}
              <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <h4 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                  2. Contact, Station &amp; Shift Details
                </h4>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className={LABEL_CLASS}>Phone / WhatsApp Number</label>
                    <input
                      maxLength={32}
                      value={form.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="+91 98765 43210"
                      className={`${INPUT_CLASS} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Email Address</label>
                    <input
                      type="email"
                      maxLength={160}
                      value={form.email}
                      onChange={(e) => updateField('email', e.target.value)}
                      placeholder="coordinator@pesce.ac.in"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={LABEL_CLASS}>LinkedIn Profile URL</label>
                    <input
                      type="url"
                      maxLength={300}
                      value={form.linkedin || ''}
                      onChange={(e) => updateField('linkedin', e.target.value)}
                      placeholder="https://www.linkedin.com/in/..."
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Assigned Station / Hall Location</label>
                    <input
                      maxLength={160}
                      value={form.location}
                      onChange={(e) => updateField('location', e.target.value)}
                      placeholder="AICTE IDEA Lab · Workstation Bay A"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Shift / Availability Window</label>
                    <input
                      maxLength={64}
                      value={form.shiftWindow || ''}
                      onChange={(e) => updateField('shiftWindow', e.target.value)}
                      placeholder="8:00 AM – 6:30 PM"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <label className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs font-medium text-[#1A1715] dark:text-[#F5F1EB]">
                  <input
                    type="checkbox"
                    checked={Boolean(form.priority)}
                    onChange={(e) => updateField('priority', e.target.checked)}
                    className="h-4 w-4 rounded border-[rgba(26,23,21,0.25)] accent-[#231F1D] dark:accent-[#C49A7B]"
                  />
                  <span>Mark as Lead / Priority Floor Coordinator</span>
                </label>
              </div>

              {/* Section 3: Team Assignment & Notes */}
              <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <h4 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                  3. Finalist Team Assignment &amp; Notes
                </h4>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={LABEL_CLASS}>Quick Assign to Finalist Team</label>
                    <select
                      value={
                        teams.some((t) => t.teamId === form.assignedTeamId)
                          ? form.assignedTeamId
                          : ''
                      }
                      onChange={(e) => handleSelectTeamAssignment(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      <option value="">— Select a team (or type manually below) —</option>
                      {teams.map((t) => (
                        <option key={t.id} value={t.teamId}>
                          {t.teamId} — {t.teamName} ({t.college})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Assigned Team ID</label>
                    <input
                      maxLength={32}
                      value={form.assignedTeamId}
                      onChange={(e) => updateField('assignedTeamId', e.target.value)}
                      placeholder="IGN2-FIN-001"
                      className={`${INPUT_CLASS} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Assigned Team Name</label>
                    <input
                      maxLength={100}
                      value={form.assignedTeamName}
                      onChange={(e) => updateField('assignedTeamName', e.target.value)}
                      placeholder="Team Name"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={LABEL_CLASS}>Coordinator Notes / Special Instructions</label>
                    <textarea
                      rows={3}
                      maxLength={600}
                      value={form.notes || ''}
                      onChange={(e) => updateField('notes', e.target.value)}
                      placeholder="Hardware escort, AV check support, hospitality reminders..."
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>

              {/* Action Footer */}
              <div className="flex flex-col-reverse justify-between gap-3 rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-4 sm:flex-row sm:items-center dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <div>
                  {activeCoordinator && !creatingNew && (
                    confirmDelete ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-[#A62626] dark:text-[#C94A4A]">
                          Remove coordinator?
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
                        <span>Delete Coordinator</span>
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
                          ? 'Add Coordinator'
                          : 'Save Coordinator Details'}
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
