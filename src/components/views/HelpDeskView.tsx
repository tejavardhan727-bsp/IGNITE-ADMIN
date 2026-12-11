import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { INPUT_CLASS, LABEL_CLASS, ModalShell } from '../ui/ModalShell';
import type { HelpDeskDoc } from '../../types/admin';

interface HelpDeskViewProps {
  items: HelpDeskDoc[];
  onSave: (entry: Omit<HelpDeskDoc, 'id'>, existingId?: string) => Promise<void>;
  onDelete: (entry: HelpDeskDoc) => Promise<void>;
}

const EMPTY_ENTRY: Omit<HelpDeskDoc, 'id'> = {
  itemType: 'Contact',
  category: 'Event Coordination',
  title: '',
  detail: '',
  phone: '',
  email: '',
  location: '',
  availability: '8:00 AM – 6:30 PM',
  priority: false,
};

export function HelpDeskView({ items, onSave, onDelete }: HelpDeskViewProps) {
  const [tab, setTab] = useState<'Contact' | 'FAQ'>('Contact');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState<Omit<HelpDeskDoc, 'id'>>(EMPTY_ENTRY);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => items.filter((i) => i.itemType === tab), [items, tab]);

  const openCreate = () => {
    setEditingId(undefined);
    setForm({
      ...EMPTY_ENTRY,
      itemType: tab,
      category: tab === 'Contact' ? 'Technical Assistance' : 'Pitching & AV',
    });
    setModalOpen(true);
  };

  const openEdit = (entry: HelpDeskDoc) => {
    setEditingId(entry.id);
    const { id: _id, ...rest } = entry;
    setForm(rest);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form, editingId);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight">
            Help Desk &amp; Participant FAQs
          </h2>
          <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            Manage emergency response lines, support desks, and finalist guidance
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#231F1D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
        >
          <Plus className="h-4 w-4" />
          <span>{tab === 'Contact' ? 'Add Support Desk' : 'Add FAQ'}</span>
        </button>
      </div>

      <div className="inline-flex items-center gap-1 rounded-lg border border-[rgba(26,23,21,0.1)] bg-[#F3EFEA] p-1 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614]">
        {(
          [
            { id: 'Contact', label: `Support Desks (${items.filter((i) => i.itemType === 'Contact').length})` },
            { id: 'FAQ', label: `Participant FAQs (${items.filter((i) => i.itemType === 'FAQ').length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`h-9 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-white text-[#1A1715] dark:bg-[#27211D] dark:text-[#F5F1EB]'
                : 'text-[#6B5E53] hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:text-[#F5F1EB]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="divide-y divide-[rgba(26,23,21,0.08)] overflow-hidden rounded-xl border border-[rgba(26,23,21,0.1)] bg-white dark:divide-[rgba(245,241,235,0.08)] dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
        {filtered.map((entry) => (
          <div key={entry.id} className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-start sm:p-5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                <span
                  className={
                    entry.priority
                      ? 'font-medium text-[#A62626] dark:text-[#C94A4A]'
                      : 'font-medium text-[#7C5A43] dark:text-[#C49A7B]'
                  }
                >
                  {entry.category}
                </span>
                {entry.availability && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{entry.availability}</span>
                  </>
                )}
                {entry.location && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{entry.location}</span>
                  </>
                )}
              </div>
              <h3 className="mt-1 font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                {entry.title}
              </h3>
              <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-[#6B5E53] dark:text-[#A89B8E]">
                {entry.detail}
              </p>
              {(entry.phone || entry.email) && (
                <div className="mt-2 flex flex-wrap items-center gap-x-3 text-xs text-[#1A1715] dark:text-[#F5F1EB]">
                  {entry.phone && <span className="font-mono-num">{entry.phone}</span>}
                  {entry.email && <span className="text-[#6B5E53] dark:text-[#A89B8E]">{entry.email}</span>}
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1 border-t border-[rgba(26,23,21,0.06)] pt-2 sm:border-t-0 sm:pt-0 dark:border-[rgba(245,241,235,0.06)]">
              <button
                type="button"
                onClick={() => openEdit(entry)}
                aria-label={`Edit ${entry.title}`}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6B5E53] hover:bg-[#F3EFEA] hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:bg-[#27211D] dark:hover:text-[#F5F1EB]"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(entry)}
                aria-label={`Delete ${entry.title}`}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6B5E53] hover:bg-[#A62626]/10 hover:text-[#A62626] dark:text-[#A89B8E] dark:hover:text-[#C94A4A]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="p-10 text-center text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            No entries in this tab yet.
          </div>
        )}
      </div>

      <ModalShell
        open={modalOpen}
        title={editingId ? `Edit ${form.itemType}` : `Add ${form.itemType}`}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Entry Type</label>
              <select
                value={form.itemType}
                onChange={(e) => setForm({ ...form, itemType: e.target.value as 'Contact' | 'FAQ' })}
                className={INPUT_CLASS}
              >
                <option value="Contact">Support Desk</option>
                <option value="FAQ">FAQ</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Category</label>
              <input
                required
                maxLength={64}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>
              {form.itemType === 'Contact' ? 'Desk Title' : 'Question'}
            </label>
            <input
              required
              maxLength={200}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>
              {form.itemType === 'Contact' ? 'Point of Contact / Notes' : 'Answer'}
            </label>
            <textarea
              required
              rows={3}
              maxLength={1200}
              value={form.detail}
              onChange={(e) => setForm({ ...form, detail: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          {form.itemType === 'Contact' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              <div>
                <label className={LABEL_CLASS}>Location</label>
                <input
                  maxLength={160}
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Availability Window</label>
                <input
                  maxLength={64}
                  value={form.availability}
                  onChange={(e) => setForm({ ...form, availability: e.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          )}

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
              {saving ? 'Saving...' : 'Save Entry'}
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
