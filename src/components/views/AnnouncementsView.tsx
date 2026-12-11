import React, { useMemo, useState } from 'react';
import { Pencil, Pin, Plus, Trash2 } from 'lucide-react';
import { INPUT_CLASS, LABEL_CLASS, ModalShell } from '../ui/ModalShell';
import type { AnnouncementDoc } from '../../types/admin';

interface AnnouncementsViewProps {
  announcements: AnnouncementDoc[];
  onSave: (ann: Omit<AnnouncementDoc, 'id'>, existingId?: string) => Promise<void>;
  onDelete: (ann: AnnouncementDoc) => Promise<void>;
}

const EMPTY_ANN: Omit<AnnouncementDoc, 'id'> = {
  title: '',
  category: 'Instructions',
  timestampLabel: '',
  priority: 'Update',
  author: 'IGNITE 2.0 Admin',
  body: '',
  actionNote: '',
};

export function AnnouncementsView({
  announcements,
  onSave,
  onDelete,
}: AnnouncementsViewProps) {
  const [catFilter, setCatFilter] = useState<'all' | AnnouncementDoc['category']>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState<Omit<AnnouncementDoc, 'id'>>(EMPTY_ANN);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const list = announcements.filter((a) => (catFilter === 'all' ? true : a.category === catFilter));
    return [...list].sort((a, b) => (a.priority === 'Pinned' ? -1 : b.priority === 'Pinned' ? 1 : 0));
  }, [announcements, catFilter]);

  const openCreate = () => {
    setEditingId(undefined);
    setForm({
      ...EMPTY_ANN,
      author: 'IGNITE 2.0 Admin',
      timestampLabel: new Date().toLocaleString([], {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
    setModalOpen(true);
  };

  const openEdit = (ann: AnnouncementDoc) => {
    setEditingId(ann.id);
    const { id: _id, ...rest } = ann;
    setForm(rest);
    setModalOpen(true);
  };

  const togglePin = async (ann: AnnouncementDoc) => {
    const { id, ...rest } = ann;
    await onSave(
      {
        ...rest,
        priority: ann.priority === 'Pinned' ? 'Update' : 'Pinned',
      },
      id,
    );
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
            Announcements &amp; Broadcasts
          </h2>
          <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            {announcements.length} active notices · Pin check-in and stage updates for finalists
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#231F1D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
        >
          <Plus className="h-4 w-4" />
          <span>New Broadcast</span>
        </button>
      </div>

      <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[rgba(26,23,21,0.1)] bg-[#F3EFEA] p-1 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614]">
        {(['all', 'Instructions', 'Schedule', 'Pitching', 'Reminder'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`h-9 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              catFilter === cat
                ? 'bg-white text-[#1A1715] dark:bg-[#27211D] dark:text-[#F5F1EB]'
                : 'text-[#6B5E53] hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:text-[#F5F1EB]'
            }`}
          >
            {cat === 'all' ? 'All Categories' : cat}
          </button>
        ))}
      </div>

      <div className="divide-y divide-[rgba(26,23,21,0.08)] overflow-hidden rounded-xl border border-[rgba(26,23,21,0.1)] bg-white dark:divide-[rgba(245,241,235,0.08)] dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
        {filtered.map((ann) => (
          <article key={ann.id} className="p-4 sm:p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                  <span
                    className={`font-medium ${
                      ann.priority === 'Pinned'
                        ? 'text-[#A62626] dark:text-[#C94A4A]'
                        : ann.priority === 'Update'
                          ? 'text-[#7C5A43] dark:text-[#C49A7B]'
                          : 'text-[#6B5E53] dark:text-[#A89B8E]'
                    }`}
                  >
                    {ann.priority}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{ann.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">{ann.timestampLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{ann.author}</span>
                </div>
                <h3 className="mt-1.5 font-display text-base font-semibold tracking-tight text-[#1A1715] dark:text-[#F5F1EB]">
                  {ann.title}
                </h3>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#6B5E53] dark:text-[#A89B8E]">
                  {ann.body}
                </p>
                {ann.actionNote && (
                  <p className="mt-2.5 text-xs font-medium text-[#7C5A43] dark:text-[#C49A7B]">
                    Action note: {ann.actionNote}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1 border-t border-[rgba(26,23,21,0.06)] pt-2 sm:border-t-0 sm:pt-0 dark:border-[rgba(245,241,235,0.06)]">
                <button
                  type="button"
                  onClick={() => togglePin(ann)}
                  title={ann.priority === 'Pinned' ? 'Unpin' : 'Pin announcement'}
                  aria-label={ann.priority === 'Pinned' ? 'Unpin announcement' : 'Pin announcement'}
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                    ann.priority === 'Pinned'
                      ? 'text-[#A62626] hover:bg-[#F3EFEA] dark:text-[#C94A4A] dark:hover:bg-[#27211D]'
                      : 'text-[#6B5E53] hover:bg-[#F3EFEA] hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:bg-[#27211D] dark:hover:text-[#F5F1EB]'
                  }`}
                >
                  <Pin className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(ann)}
                  aria-label={`Edit ${ann.title}`}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6B5E53] hover:bg-[#F3EFEA] hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:bg-[#27211D] dark:hover:text-[#F5F1EB]"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(ann)}
                  aria-label={`Delete ${ann.title}`}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6B5E53] hover:bg-[#A62626]/10 hover:text-[#A62626] dark:text-[#A89B8E] dark:hover:text-[#C94A4A]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </article>
        ))}
        {filtered.length === 0 && (
          <div className="p-10 text-center text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            No announcements in this category.
          </div>
        )}
      </div>

      <ModalShell
        open={modalOpen}
        title={editingId ? 'Edit Broadcast Announcement' : 'Publish Broadcast Announcement'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={LABEL_CLASS}>Headline</label>
            <input
              required
              maxLength={160}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLASS}>Category</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as AnnouncementDoc['category'] })
                }
                className={INPUT_CLASS}
              >
                <option value="Instructions">Instructions</option>
                <option value="Schedule">Schedule</option>
                <option value="Pitching">Pitching</option>
                <option value="Reminder">Reminder</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Priority</label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm({ ...form, priority: e.target.value as AnnouncementDoc['priority'] })
                }
                className={INPUT_CLASS}
              >
                <option value="Pinned">Pinned</option>
                <option value="Update">Update</option>
                <option value="Notice">Notice</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Timestamp Label</label>
              <input
                maxLength={64}
                value={form.timestampLabel}
                onChange={(e) => setForm({ ...form, timestampLabel: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Issued By</label>
            <input
              required
              maxLength={100}
              value={form.author}
              onChange={(e) => setForm({ ...form, author: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>Message Body</label>
            <textarea
              required
              rows={4}
              maxLength={1500}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>Action Note (optional)</label>
            <input
              maxLength={300}
              value={form.actionNote}
              onChange={(e) => setForm({ ...form, actionNote: e.target.value })}
              className={INPUT_CLASS}
            />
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
              {saving ? 'Publishing...' : editingId ? 'Save Changes' : 'Publish'}
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
