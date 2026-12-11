import React, { useState } from 'react';
import { Download, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { INPUT_CLASS, LABEL_CLASS, ModalShell } from '../ui/ModalShell';
import type { EventConfigDoc, TimelineDoc } from '../../types/admin';

interface TimelineViewProps {
  timeline: TimelineDoc[];
  eventConfig: EventConfigDoc;
  dataLoading: boolean;
  syncing: boolean;
  onSyncOfficialAgenda: () => Promise<void>;
  onInitializePortalData: () => Promise<void>;
  onSaveEvent: (ev: Omit<TimelineDoc, 'id'>, existingId?: string) => Promise<void>;
  onUpdateStatus: (ev: TimelineDoc, next: TimelineDoc['status']) => Promise<void>;
  onDeleteEvent: (ev: TimelineDoc) => Promise<void>;
}

const EMPTY_PHASE: Omit<TimelineDoc, 'id'> = {
  phaseNumber: '',
  timeLabel: '',
  relativeWindow: '',
  duration: '',
  title: '',
  category: 'Competition',
  venue: 'AICTE IDEA Lab, PESCE, Mandya',
  description: '',
  highlights: [],
  status: 'Upcoming',
  sortOrder: 1,
};

const KEY_MILESTONES = new Set([
  'Inauguration',
  'Final evaluation',
  'Valedictory and prize distribution',
]);

export function TimelineView({
  timeline,
  eventConfig,
  dataLoading,
  syncing,
  onSyncOfficialAgenda,
  onInitializePortalData,
  onSaveEvent,
  onUpdateStatus,
  onDeleteEvent,
}: TimelineViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState<Omit<TimelineDoc, 'id'>>(EMPTY_PHASE);
  const [highlightsText, setHighlightsText] = useState('');
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    const nextOrder = timeline.length + 1;
    setEditingId(undefined);
    setForm({
      ...EMPTY_PHASE,
      phaseNumber: String(nextOrder).padStart(2, '0'),
      relativeWindow: `SESSION ${String(nextOrder).padStart(2, '0')}`,
      sortOrder: nextOrder,
    });
    setHighlightsText('');
    setModalOpen(true);
  };

  const openEdit = (ev: TimelineDoc) => {
    setEditingId(ev.id);
    const { id: _id, ...rest } = ev;
    setForm(rest);
    setHighlightsText(ev.highlights.join('\n'));
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const highlights = highlightsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);
      await onSaveEvent({ ...form, highlights }, editingId);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const completedCount = timeline.filter((t) => t.status === 'Completed').length;
  const liveSession = timeline.find((t) => t.status === 'Live');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[rgba(26,23,21,0.1)] pb-5 sm:flex-row sm:items-end dark:border-[rgba(245,241,235,0.1)]">
        <div>
          <p className="text-xs font-medium text-[#7C5A43] dark:text-[#C49A7B]">
            {eventConfig.eventDateDisplay} · {eventConfig.venueDisplay}
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">
            Event Timeline &amp; Agenda
          </h2>
          <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            {timeline.length} sessions · {completedCount} completed
            {liveSession ? ` · Live now: ${liveSession.title}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/assets/aistudio/IGNITE_2.0_-_Participant_Agenda_dfb405f2.pdf"
            download="IGNITE_2.0_Participant_Agenda.pdf"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#191614]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Agenda PDF</span>
          </a>
          <button
            type="button"
            disabled={syncing}
            onClick={timeline.length === 0 ? onInitializePortalData : onSyncOfficialAgenda}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] disabled:opacity-60 whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#191614]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing...' : 'Load Official 16 Sessions'}</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#231F1D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Session</span>
          </button>
        </div>
      </div>

      {/* Sync Prompt if Firestore still has fewer than 16 sessions */}
      {!dataLoading && timeline.length > 0 && timeline.length < 16 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[rgba(26,23,21,0.1)] bg-[#F3EFEA] p-4 sm:flex-row sm:items-center dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614]">
          <p className="text-xs text-[#1A1715] dark:text-[#F5F1EB]">
            Your saved timeline currently has <span className="font-mono-num font-semibold">{timeline.length}</span> sessions. Sync the official 16-session IGNITE 2.0 PDF agenda whenever you are ready.
          </p>
          <button
            type="button"
            disabled={syncing}
            onClick={onSyncOfficialAgenda}
            className="inline-flex min-h-[40px] shrink-0 items-center rounded-xl bg-[#231F1D] px-3.5 text-xs font-medium text-white hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311]"
          >
            Sync All 16 Sessions
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {dataLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-2xl border border-[rgba(26,23,21,0.08)] bg-white dark:border-[rgba(245,241,235,0.08)] dark:bg-[#1E1A17]"
            />
          ))}
        </div>
      ) : timeline.length === 0 ? (
        <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-8 text-center dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
          <h3 className="font-display text-base font-semibold">
            Ready to load the IGNITE 2.0 Offline Final Agenda
          </h3>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#6B5E53] dark:text-[#A89B8E]">
            Initialize the 16 chronological sessions from the official Participant Agenda PDF along
            with starter portal modules. Every session remains fully editable.
          </p>
          <button
            type="button"
            disabled={syncing}
            onClick={onInitializePortalData}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#231F1D] px-5 text-xs font-medium text-white hover:bg-[#3A322E] dark:bg-[#F5F1EB] dark:text-[#161311]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Loading...' : 'Initialize Portal & 16-Session Agenda'}</span>
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
          <div className="divide-y divide-[rgba(26,23,21,0.08)] dark:divide-[rgba(245,241,235,0.08)]">
            {timeline.map((ev) => {
              const isKeyMilestone = KEY_MILESTONES.has(ev.title);
              const isBuildOrBreak =
                ev.title.toLowerCase().startsWith('build time') ||
                ev.category === 'Break';
              const isLive = ev.status === 'Live';

              return (
                <div
                  key={ev.id}
                  className={`flex flex-col justify-between gap-4 p-4 transition-colors sm:p-5 lg:flex-row lg:items-center ${
                    isKeyMilestone
                      ? 'bg-[#F3EFEA]/75 dark:bg-[#27211D]/75'
                      : 'hover:bg-[#FAF8F5] dark:hover:bg-[#191614]/60'
                  }`}
                >
                  <div className="flex items-start gap-3.5 sm:gap-4">
                    <div className="w-8 shrink-0 pt-0.5 font-mono-num text-xs font-semibold text-[#7C5A43] dark:text-[#C49A7B]">
                      {ev.phaseNumber}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                        <span className="font-mono-num font-medium text-[#1A1715] dark:text-[#F5F1EB]">
                          {ev.timeLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{ev.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ev.duration}</span>
                        {isLive && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#A62626] dark:text-[#C94A4A]">
                              Live Now
                            </span>
                          </>
                        )}
                      </div>
                      <h3
                        className={`mt-1 font-display text-sm tracking-tight sm:text-[15px] ${
                          isBuildOrBreak
                            ? 'font-medium italic text-[#6B5E53] dark:text-[#D5C9BC]'
                            : 'font-semibold text-[#1A1715] dark:text-[#F5F1EB]'
                        }`}
                      >
                        {ev.title}
                      </h3>
                      <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#6B5E53] dark:text-[#A89B8E]">
                        {ev.venue} — {ev.description}
                      </p>
                    </div>
                  </div>

                  {/* Mobile-Friendly Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pl-11 sm:pl-12 lg:shrink-0 lg:justify-end lg:pl-0">
                    <div className="inline-flex items-center gap-1 rounded-xl border border-[rgba(26,23,21,0.1)] bg-[#FAF8F5] p-1 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#12100E]">
                      {(['Completed', 'Live', 'Upcoming'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => onUpdateStatus(ev, st)}
                          className={`min-h-[36px] rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            ev.status === st
                              ? st === 'Live'
                                ? 'bg-[#A62626] text-white dark:bg-[#C94A4A]'
                                : st === 'Completed'
                                  ? 'bg-[#231F1D] text-white dark:bg-[#F5F1EB] dark:text-[#161311]'
                                  : 'bg-white text-[#1A1715] shadow-xs dark:bg-[#27211D] dark:text-[#F5F1EB]'
                              : 'text-[#6B5E53] hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:text-[#F5F1EB]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(ev)}
                        aria-label={`Edit ${ev.title}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#6B5E53] transition-colors hover:bg-[#F3EFEA] hover:text-[#1A1715] dark:text-[#A89B8E] dark:hover:bg-[#191614] dark:hover:text-[#F5F1EB]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEvent(ev)}
                        aria-label={`Delete ${ev.title}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#6B5E53] transition-colors hover:bg-[#A62626]/10 hover:text-[#A62626] dark:text-[#A89B8E] dark:hover:text-[#C94A4A]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Official "Before you come" note from PDF */}
      <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-[#F3EFEA] p-5 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#191614]">
        <p className="font-display text-xs font-semibold text-[#7C5A43] dark:text-[#C49A7B]">
          Official Participant Guidance (Agenda Footer)
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-[#1A1715] dark:text-[#F5F1EB]">
          Carry your college ID card and complete registration by 9:00 AM. Arrive with a working
          prototype that shows at least what you described in your submission—event time is for
          improving what you have already built.
        </p>
        <p className="mt-2 text-[11px] text-[#6B5E53] dark:text-[#A89B8E]">
          Organised in partnership with Inunity · IIC-PESCE · NAIN · IIIT Bangalore
        </p>
      </div>

      {/* Add / Edit Session Modal */}
      <ModalShell
        open={modalOpen}
        title={editingId ? 'Edit Agenda Session' : 'Add Agenda Session'}
        subtitle="Changes sync immediately to Firestore"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLASS}>Session #</label>
              <input
                required
                maxLength={8}
                value={form.phaseNumber}
                onChange={(e) => setForm({ ...form, phaseNumber: e.target.value })}
                className={`${INPUT_CLASS} font-mono-num`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Order</label>
              <input
                type="number"
                min={1}
                max={500}
                required
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                className={`${INPUT_CLASS} font-mono-num`}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Category</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as TimelineDoc['category'] })
                }
                className={INPUT_CLASS}
              >
                <option value="Registration">Registration</option>
                <option value="Ceremony">Ceremony</option>
                <option value="Technical">Technical</option>
                <option value="Competition">Competition</option>
                <option value="Break">Break</option>
                <option value="Finale">Finale</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Time Window</label>
              <input
                required
                maxLength={64}
                value={form.timeLabel}
                onChange={(e) => setForm({ ...form, timeLabel: e.target.value })}
                placeholder="10:00 – 11:30 AM"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Duration</label>
              <input
                required
                maxLength={32}
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
                placeholder="90 min"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Session Title</label>
            <input
              required
              maxLength={140}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>Venue</label>
            <input
              required
              maxLength={160}
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>Description</label>
            <textarea
              rows={3}
              maxLength={800}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>Highlights (one per line, max 6)</label>
            <textarea
              rows={2}
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
              className={INPUT_CLASS}
            />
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
              {saving ? 'Saving...' : editingId ? 'Save Session' : 'Add Session'}
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
