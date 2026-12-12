import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { INPUT_CLASS, LABEL_CLASS, ModalShell } from '../ui/ModalShell';
import { downloadExcel, downloadPdf } from '../../utils/exportUtils';
import type { DirectoryPersonDoc } from '../../types/admin';

interface PeopleViewProps {
  people: DirectoryPersonDoc[];
  onSavePerson: (person: Omit<DirectoryPersonDoc, 'id'>, existingId?: string) => Promise<void>;
  onDeletePerson: (person: DirectoryPersonDoc) => Promise<void>;
}

const EMPTY_PERSON: Omit<DirectoryPersonDoc, 'id'> = {
  directoryType: 'Judge',
  code: '',
  name: '',
  roleTitle: '',
  group: 'Jury',
  category: 'Evaluation Panel',
  department: '',
  college: 'P.E.S. College of Engineering, Mandya',
  phone: '',
  email: '',
  location: '',
  assignedTeamId: '',
  assignedTeamName: '',
  priority: false,
};

export function PeopleView({
  people,
  onSavePerson,
  onDeletePerson,
}: PeopleViewProps) {
  const [tab, setTab] = useState<'all' | 'Judge' | 'Jury Coordinators' | 'Organiser'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState<Omit<DirectoryPersonDoc, 'id'>>(EMPTY_PERSON);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    return people.filter((p) => tab === 'all' ? true : tab === 'Jury Coordinators' ? p.group === 'Jury Coordinators' : p.directoryType === tab);
  }, [people, tab]);

  const trackGroups = useMemo(() => {
    if (tab !== 'Judge') return [{ track: '', members: filtered }];
    const grouped = new Map<string, DirectoryPersonDoc[]>();
    filtered.forEach((person) => {
      const track = person.category?.trim() || 'Unassigned Track';
      const members = grouped.get(track) || [];
      members.push(person);
      grouped.set(track, members);
    });
    return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([track, members]) => ({ track, members }));
  }, [filtered, tab]);

  const openCreate = () => {
    const defaultType = tab === 'all' || tab === 'Jury Coordinators' ? 'Judge' : tab;
    setEditingId(undefined);
    setForm({
      ...EMPTY_PERSON,
      directoryType: defaultType,
      group: tab === 'Jury Coordinators' ? 'Jury Coordinators' : defaultType === 'Judge' ? 'Jury' : 'Organising Team',
    });
    setModalOpen(true);
  };

  const openEdit = (person: DirectoryPersonDoc) => {
    setEditingId(person.id);
    const { id: _id, ...rest } = person;
    setForm(rest);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSavePerson(form, editingId);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const peopleExcelCols = [
    { key: 'directoryType', label: 'Directory' },
    { key: 'code', label: 'Code' },
    { key: 'name', label: 'Name' },
    { key: 'roleTitle', label: 'Role / Designation' },
    { key: 'department', label: 'Department' },
    { key: 'category', label: 'Track' },
    { key: 'college', label: 'College' },
    { key: 'phone', label: 'Phone' },
    { key: 'email', label: 'Email' },
    { key: 'linkedin', label: 'LinkedIn' },
    { key: 'location', label: 'Station / Location' },
    { key: 'assignedTeamName', label: 'Assigned Team' },
  ] as const;

  const peoplePdfCols = [
    { key: 'directoryType', label: 'Directory' },
    { key: 'code', label: 'Code' },
    { key: 'name', label: 'Name' },
    { key: 'roleTitle', label: 'Role' },
    { key: 'department', label: 'Dept' },
    { key: 'category', label: 'Track' },
    { key: 'phone', label: 'Phone' },
    { key: 'email', label: 'Email' },
    { key: 'location', label: 'Station' },
    { key: 'assignedTeamName', label: 'Assigned Team' },
  ] as const;

  const handleExportExcel = () => {
    downloadExcel(
      'ignite2-judges-coordinators-staff.xlsx',
      'Judges & Staff',
      peopleExcelCols,
      filtered.map((p) => ({ ...p, linkedin: p.linkedin || '' })),
    );
  };

  const handleExportPdf = () => {
    downloadPdf(
      'ignite2-judges-coordinators-staff.pdf',
      'Judges, Jury Coordinators & Organising Crew',
      `${filtered.length} personnel record(s)`,
      peoplePdfCols,
      filtered.map((p) => ({ ...p })),
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight">
            Judges, Jury Coordinators &amp; Organising Crew
          </h2>
          <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            {people.filter((p) => p.directoryType === 'Judge').length} judges ·{' '}
            {people.filter((p) => p.group === 'Jury Coordinators').length} coordinators ·{' '}
            {people.filter((p) => p.directoryType === 'Organiser').length} organising crew
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
          >
            <FileText className="h-4 w-4" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#231F1D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Member</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[rgba(26,23,21,0.1)] bg-[#F3EFEA] p-1 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614]">
        {(
          [
            { id: 'all', label: 'All Directory' },
            { id: 'Judge', label: 'Judges Panel' },
            { id: 'Jury Coordinators', label: 'Jury Coordinators' },
            { id: 'Organiser', label: 'Organisers' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`h-9 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-white text-[#1A1715] dark:bg-[#27211D] dark:text-[#F5F1EB]'
                : 'text-[#6B5E53] hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:text-[#F5F1EB]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Mobile Touch Cards */}
      <div className="space-y-3 md:hidden">
        {trackGroups.flatMap(({ track, members }) => [
          ...(track ? [<div key={'track-' + track} className="rounded-lg border border-[#3B6249]/20 bg-[#3B6249]/5 px-4 py-2 text-xs font-semibold text-[#3B6249] dark:text-[#8DBB9B]">{track} · {members.length} judge(s)</div>] : []),
          ...members.map((person) => (
          <div
            key={person.id}
            className="rounded-xl border border-[rgba(26,23,21,0.1)] bg-white p-4 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                  <span className="font-mono-num font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                    {person.code || '—'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#7C5A43] dark:text-[#C49A7B]">
                    {person.directoryType}
                  </span>
                </div>
                <h3 className="mt-1 font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                  {person.name}
                </h3>
                <p className="text-xs text-[#6B5E53] dark:text-[#A89B8E]">{person.roleTitle}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(person)}
                  aria-label={`Edit ${person.name}`}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6B5E53] hover:bg-[#F3EFEA] dark:text-[#A89B8E] dark:hover:bg-[#27211D]"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePerson(person)}
                  aria-label={`Delete ${person.name}`}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6B5E53] hover:bg-[#A62626]/10 hover:text-[#A62626] dark:text-[#A89B8E] dark:hover:text-[#C94A4A]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-3 space-y-1 border-t border-[rgba(26,23,21,0.07)] pt-2.5 text-xs text-[#6B5E53] dark:border-[rgba(245,241,235,0.07)] dark:text-[#A89B8E]">
              {(person.department || person.college) && (
                <p>
                  {person.department}
                  {person.department && person.college ? ' · ' : ''}
                  {person.college}
                </p>
              )}
              {person.category && <p className="font-medium text-[#3B6249] dark:text-[#6FA684]">Track: {person.category}</p>}
              {person.location && (
                <p className="text-[#1A1715] dark:text-[#F5F1EB]">Station: {person.location}</p>
              )}
              {person.assignedTeamName && (
                <p className="font-medium text-[#7C5A43] dark:text-[#C49A7B]">
                  Assigned: {person.assignedTeamName} ({person.assignedTeamId})
                </p>
              )}
              {(person.phone || person.email) && (
                <div className="flex flex-wrap items-center gap-x-3 pt-1">
                  {person.phone && (
                    <span className="font-mono-num text-[#1A1715] dark:text-[#F5F1EB]">
                      {person.phone}
                    </span>
                  )}
                  {person.email && <span className="truncate">{person.email}</span>}
                </div>
              )}
            </div>
          </div>
        )),
        ])}
        {filtered.length === 0 && (
          <div className="rounded-xl border border-[rgba(26,23,21,0.1)] bg-white p-10 text-center text-xs text-[#6B5E53] dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17] dark:text-[#A89B8E]">
            No directory members found.
          </div>
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-hidden rounded-xl border border-[rgba(26,23,21,0.1)] bg-white md:block dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead>
              <tr className="border-b border-[rgba(26,23,21,0.1)] bg-[#F3EFEA] text-[#6B5E53] dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614] dark:text-[#A89B8E]">
                <th className="px-4 py-3 font-medium">Code &amp; Group</th>
                <th className="px-4 py-3 font-medium">Name &amp; Role</th>
                <th className="px-4 py-3 font-medium">Station / Assignment</th>
                <th className="px-4 py-3 font-medium">Contact</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(26,23,21,0.07)] dark:divide-[rgba(245,241,235,0.08)]">
              {trackGroups.flatMap(({ track, members }) => [
                ...(track ? [<tr key={'track-' + track} className="bg-[#3B6249]/5 dark:bg-[#3B6249]/10"><td colSpan={5} className="px-4 py-2 font-semibold text-[#3B6249] dark:text-[#8DBB9B]">{track} · {members.length} judge(s)</td></tr>] : []),
                ...members.map((person) => (
                <tr key={person.id} className="hover:bg-[#FAF8F5] dark:hover:bg-[#27211D]/60">
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-mono-num font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                      {person.code || '—'}
                    </div>
                    <div className="mt-0.5 text-[11px] font-medium text-[#7C5A43] dark:text-[#C49A7B]">
                      {person.directoryType}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-medium text-[#1A1715] dark:text-[#F5F1EB]">
                      {person.name}
                    </div>
                    <div className="mt-0.5 text-[#6B5E53] dark:text-[#A89B8E]">
                      {person.roleTitle}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                      {person.department} · {person.college}
                    </div>
                    {person.category && <div className="mt-0.5 text-[11px] font-medium text-[#3B6249] dark:text-[#6FA684]">Track: {person.category}</div>}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <div className="text-[#1A1715] dark:text-[#F5F1EB]">{person.location || '—'}</div>
                    {person.assignedTeamName && (
                      <div className="mt-0.5 text-[11px] font-medium text-[#7C5A43] dark:text-[#C49A7B]">
                        Assigned: {person.assignedTeamName} ({person.assignedTeamId})
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-mono-num text-[#1A1715] dark:text-[#F5F1EB]">
                      {person.phone}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                      {person.email}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right align-top">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(person)}
                        aria-label={`Edit ${person.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#6B5E53] hover:bg-[#F3EFEA] hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:bg-[#27211D] dark:hover:text-[#F5F1EB]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePerson(person)}
                        aria-label={`Delete ${person.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#6B5E53] hover:bg-[#A62626]/10 hover:text-[#A62626] dark:text-[#A89B8E] dark:hover:text-[#C94A4A]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              )),
              ])}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[#6B5E53] dark:text-[#A89B8E]">
                    No directory members found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ModalShell
        open={modalOpen}
        title={editingId ? 'Edit Directory Profile' : 'Add Directory Member'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Directory Group</label>
              <select
                value={form.directoryType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    directoryType: e.target.value as DirectoryPersonDoc['directoryType'],
                  })
                }
                className={INPUT_CLASS}
              >
                <option value="Judge">Judge</option>
                <option value="Coordinator">Coordinator</option>
                <option value="Organiser">Organiser</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Seat / ID Code</label>
              <input
                maxLength={32}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="JURY-04 / IGN2-VOL-015"
                className={`${INPUT_CLASS} font-mono-num`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Full Name</label>
              <input
                required
                maxLength={100}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Role / Designation</label>
              <input
                required
                maxLength={140}
                value={form.roleTitle}
                onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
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
              <label className={LABEL_CLASS}>College / Organization</label>
              <input
                maxLength={160}
                value={form.college}
                onChange={(e) => setForm({ ...form, college: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Phone</label>
              <input
                maxLength={32}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Email</label>
              <input
                type="email"
                maxLength={160}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Station / Location</label>
              <input
                maxLength={160}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            {form.directoryType === 'Coordinator' && (
              <>
                <div>
                  <label className={LABEL_CLASS}>Assigned Team ID</label>
                  <input
                    maxLength={32}
                    value={form.assignedTeamId}
                    onChange={(e) => setForm({ ...form, assignedTeamId: e.target.value })}
                    className={`${INPUT_CLASS} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Assigned Team Name</label>
                  <input
                    maxLength={100}
                    value={form.assignedTeamName}
                    onChange={(e) => setForm({ ...form, assignedTeamName: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[rgba(26,23,21,0.1)] pt-4 dark:border-[rgba(245,241,235,0.1)]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-11 rounded-lg border border-[rgba(26,23,21,0.14)] px-4 text-xs font-medium text-[#6B5E53] dark:border-[rgba(245,241,235,0.14)] dark:text-[#A89B8E]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-11 rounded-lg bg-[#231F1D] px-5 text-xs font-medium text-white hover:bg-[#3A322E] disabled:opacity-60 dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
            >
              {saving ? 'Saving...' : editingId ? 'Save Profile' : 'Add Member'}
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
