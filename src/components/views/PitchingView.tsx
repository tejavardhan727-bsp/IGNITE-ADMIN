import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { INPUT_CLASS, LABEL_CLASS, ModalShell } from '../ui/ModalShell';
import { downloadExcel, downloadPdf } from '../../utils/exportUtils';
import type { PitchingSlotDoc } from '../../types/admin';

interface PitchingViewProps {
  slots: PitchingSlotDoc[];
  onSaveSlot: (slot: Omit<PitchingSlotDoc, 'id'>, existingId?: string) => Promise<void>;
  onUpdateStatus: (slot: PitchingSlotDoc, next: PitchingSlotDoc['status']) => Promise<void>;
  onDeleteSlot: (slot: PitchingSlotDoc) => Promise<void>;
}

const EMPTY_SLOT: Omit<PitchingSlotDoc, 'id'> = {
  sequenceNumber: 1,
  slotCode: '',
  teamLabel: '',
  teamId: '',
  reportingTime: '3:30 PM',
  presentationDuration: '7 min',
  qaDuration: '3 min',
  venue: 'Stage Alpha — IDEA Lab',
  stageWing: 'Stage Left Holding Bay',
  status: 'Scheduled',
};

export function PitchingView({
  slots,
  onSaveSlot,
  onUpdateStatus,
  onDeleteSlot,
}: PitchingViewProps) {
  const [stageFilter, setStageFilter] = useState<'all' | 'alpha' | 'beta'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState<Omit<PitchingSlotDoc, 'id'>>(EMPTY_SLOT);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    return slots.filter((s) => {
      if (stageFilter === 'alpha') return s.venue.toLowerCase().includes('alpha');
      if (stageFilter === 'beta') return s.venue.toLowerCase().includes('beta');
      return true;
    });
  }, [slots, stageFilter]);

  const openCreate = () => {
    const nextSeq = slots.length + 1;
    setEditingId(undefined);
    setForm({
      ...EMPTY_SLOT,
      sequenceNumber: nextSeq,
      slotCode: `SLOT-${String(nextSeq).padStart(2, '0')}`,
    });
    setModalOpen(true);
  };

  const openEdit = (slot: PitchingSlotDoc) => {
    setEditingId(slot.id);
    const { id: _id, ...rest } = slot;
    setForm(rest);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSlot(form, editingId);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const pitchColumns = [
    { key: 'sequenceNumber', label: 'Seq' },
    { key: 'slotCode', label: 'Slot Code' },
    { key: 'teamId', label: 'Team ID' },
    { key: 'teamLabel', label: 'Team' },
    { key: 'reportingTime', label: 'Reporting Time' },
    { key: 'venue', label: 'Stage Venue' },
    { key: 'stageWing', label: 'Holding Wing' },
    { key: 'status', label: 'Status' },
  ] as const;

  const handleExportExcel = () => {
    downloadExcel(
      'ignite2-pitching-queue.xlsx',
      'Pitching Queue',
      pitchColumns,
      filtered.map((s) => ({ ...s })),
    );
  };

  const handleExportPdf = () => {
    downloadPdf(
      'ignite2-pitching-queue.pdf',
      'Final Evaluation Pitching Queue',
      `${filtered.length} scheduled slots · 3:30 – 5:30 PM`,
      pitchColumns,
      filtered.map((s) => ({ ...s })),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[rgba(26,23,21,0.1)] pb-5 sm:flex-row sm:items-end dark:border-[rgba(245,241,235,0.1)]">
        <div>
          <p className="text-xs font-medium text-[#7C5A43] dark:text-[#C49A7B]">
            Final Evaluation · 3:30 – 5:30 PM
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">
            Pitching Slots &amp; Stage Queue
          </h2>
          <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            {slots.length} scheduled slots across Stage Alpha and Stage Beta
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB]"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#231F1D] px-4 text-xs font-medium text-white hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Slot</span>
          </button>
        </div>
      </div>

      <div className="inline-flex items-center gap-1 rounded-xl border border-[rgba(26,23,21,0.1)] bg-[#F3EFEA] p-1 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614]">
        {(
          [
            { id: 'all', label: 'All Stages' },
            { id: 'alpha', label: 'Stage Alpha' },
            { id: 'beta', label: 'Stage Beta' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStageFilter(tab.id)}
            className={`min-h-[36px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              stageFilter === tab.id
                ? 'bg-white text-[#1A1715] dark:bg-[#27211D] dark:text-[#F5F1EB]'
                : 'text-[#6B5E53] dark:text-[#A89B8E]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Mobile Touch Cards */}
      <div className="space-y-3 md:hidden">
        {filtered.map((slot) => (
          <div
            key={slot.id}
            className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-4 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono-num text-xs font-semibold text-[#7C5A43] dark:text-[#C49A7B]">
                  {slot.slotCode} · {slot.reportingTime}
                </p>
                <p className="mt-1 font-display text-sm font-semibold">{slot.teamLabel}</p>
                <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                  {slot.venue} · {slot.stageWing}
                </p>
              </div>
              <span
                className={`text-xs font-medium ${
                  slot.status === 'Assigned'
                    ? 'text-[#A62626] dark:text-[#C94A4A]'
                    : slot.status === 'Previous'
                      ? 'text-[#3B6249] dark:text-[#6FA684]'
                      : 'text-[#6B5E53] dark:text-[#A89B8E]'
                }`}
              >
                {slot.status === 'Assigned'
                  ? 'On Stage'
                  : slot.status === 'Previous'
                    ? 'Completed'
                    : slot.status}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2 border-t border-[rgba(26,23,21,0.08)] pt-3 dark:border-[rgba(245,241,235,0.08)]">
              <select
                value={slot.status}
                onChange={(e) => onUpdateStatus(slot, e.target.value as PitchingSlotDoc['status'])}
                aria-label={`Queue status for ${slot.slotCode}`}
                className="min-h-[44px] flex-1 rounded-xl border border-[rgba(26,23,21,0.14)] bg-[#FAF8F5] px-3 text-xs font-medium text-[#1A1715] dark:border-[rgba(245,241,235,0.14)] dark:bg-[#12100E] dark:text-[#F5F1EB]"
              >
                <option value="Previous">Completed</option>
                <option value="Assigned">On Stage</option>
                <option value="Upcoming">On Deck</option>
                <option value="Scheduled">Scheduled</option>
              </select>
              <button
                type="button"
                onClick={() => openEdit(slot)}
                aria-label={`Edit ${slot.slotCode}`}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[rgba(26,23,21,0.12)] text-[#6B5E53] dark:border-[rgba(245,241,235,0.12)] dark:text-[#A89B8E]"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteSlot(slot)}
                aria-label={`Delete ${slot.slotCode}`}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[rgba(26,23,21,0.12)] text-[#6B5E53] hover:text-[#A62626] dark:border-[rgba(245,241,235,0.12)] dark:text-[#A89B8E]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-hidden rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white md:block dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[rgba(26,23,21,0.1)] bg-[#F3EFEA]/70 text-[#6B5E53] dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614]/80 dark:text-[#A89B8E]">
                <th className="px-4 py-3 font-medium">Slot</th>
                <th className="px-4 py-3 font-medium">Team</th>
                <th className="px-4 py-3 font-medium">Reporting &amp; Format</th>
                <th className="px-4 py-3 font-medium">Stage &amp; Wing</th>
                <th className="px-4 py-3 font-medium">Queue State</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(26,23,21,0.07)] dark:divide-[rgba(245,241,235,0.08)]">
              {filtered.map((slot) => (
                <tr key={slot.id} className="hover:bg-[#FAF8F5] dark:hover:bg-[#191614]/60">
                  <td className="px-4 py-3.5 font-mono-num font-semibold">{slot.slotCode}</td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium">{slot.teamLabel}</div>
                    <div className="font-mono-num text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                      {slot.teamId}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-mono-num font-medium">{slot.reportingTime}</div>
                    <div className="text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                      {slot.presentationDuration} pitch · {slot.qaDuration} Q&amp;A
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div>{slot.venue}</div>
                    <div className="text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
                      {slot.stageWing}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      value={slot.status}
                      onChange={(e) =>
                        onUpdateStatus(slot, e.target.value as PitchingSlotDoc['status'])
                      }
                      aria-label={`Queue status for ${slot.slotCode}`}
                      className="rounded-lg border border-[rgba(26,23,21,0.14)] bg-[#FAF8F5] px-2.5 py-1.5 text-xs font-medium text-[#1A1715] focus:border-[#7C5A43] focus:outline-none dark:border-[rgba(245,241,235,0.14)] dark:bg-[#12100E] dark:text-[#F5F1EB]"
                    >
                      <option value="Previous">Completed</option>
                      <option value="Assigned">On Stage</option>
                      <option value="Upcoming">On Deck</option>
                      <option value="Scheduled">Scheduled</option>
                    </select>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(slot)}
                        aria-label={`Edit ${slot.slotCode}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B5E53] hover:bg-[#F3EFEA] hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:bg-[#191614]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSlot(slot)}
                        aria-label={`Delete ${slot.slotCode}`}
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
                    No pitching slots found for this stage.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ModalShell
        open={modalOpen}
        title={editingId ? 'Edit Pitching Slot' : 'Add Pitching Slot'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLASS}>Sequence #</label>
              <input
                type="number"
                min={1}
                max={500}
                required
                value={form.sequenceNumber}
                onChange={(e) => setForm({ ...form, sequenceNumber: Number(e.target.value) })}
                className={`${INPUT_CLASS} font-mono-num`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Slot Code</label>
              <input
                required
                maxLength={32}
                value={form.slotCode}
                onChange={(e) => setForm({ ...form, slotCode: e.target.value })}
                className={`${INPUT_CLASS} font-mono-num`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Reporting Time</label>
              <input
                required
                maxLength={32}
                value={form.reportingTime}
                onChange={(e) => setForm({ ...form, reportingTime: e.target.value })}
                className={`${INPUT_CLASS} font-mono-num`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Team Name</label>
              <input
                required
                maxLength={120}
                value={form.teamLabel}
                onChange={(e) => setForm({ ...form, teamLabel: e.target.value })}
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
              <label className={LABEL_CLASS}>Stage Venue</label>
              <input
                required
                maxLength={120}
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Holding Wing</label>
              <input
                maxLength={64}
                value={form.stageWing}
                onChange={(e) => setForm({ ...form, stageWing: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Pitch Duration</label>
              <input
                maxLength={32}
                value={form.presentationDuration}
                onChange={(e) => setForm({ ...form, presentationDuration: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Q&amp;A Duration</label>
              <input
                maxLength={32}
                value={form.qaDuration}
                onChange={(e) => setForm({ ...form, qaDuration: e.target.value })}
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
              {saving ? 'Saving...' : editingId ? 'Save Slot' : 'Add Slot'}
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
