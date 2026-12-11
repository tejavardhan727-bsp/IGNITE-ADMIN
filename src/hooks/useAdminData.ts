import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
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
  type TimelineDoc,
} from '../types/admin';

const ADMIN_ACTOR_UID = 'ignite2-admin';
const ADMIN_ACTOR_NAME = 'IGNITE 2.0 Admin';

function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    const d = (ts as Timestamp).toDate();
    return (
      d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
      ' · ' +
      d.toLocaleDateString([], { month: 'short', day: 'numeric' })
    );
  }
  return String(ts);
}

export function useAdminData() {
  const [teams, setTeams] = useState<TeamDoc[]>([]);
  const [timeline, setTimeline] = useState<TimelineDoc[]>([]);
  const [pitchingSlots, setPitchingSlots] = useState<PitchingSlotDoc[]>([]);
  const [foodCoupons, setFoodCoupons] = useState<FoodCouponDoc[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementDoc[]>([]);
  const [people, setPeople] = useState<DirectoryPersonDoc[]>([]);
  const [helpDesk, setHelpDesk] = useState<HelpDeskDoc[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDoc[]>([]);
  const [eventConfig, setEventConfig] = useState<EventConfigDoc>(DEFAULT_EVENT_CONFIG);
  const [dataLoading, setDataLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  // Real-time bounded Firestore listeners
  useEffect(() => {
    setDataLoading(true);
    let initialResolved = false;
    const markLoaded = () => {
      if (!initialResolved) {
        initialResolved = true;
        setDataLoading(false);
      }
    };

    const unsubscribers: (() => void)[] = [];

    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'timeline'), orderBy('sortOrder'), limit(50)),
        (snap) => {
          setTimeline(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TimelineDoc, 'id'>) })),
          );
          markLoaded();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'timeline'),
      ),
    );

    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'teams'), orderBy('teamId'), limit(150)),
        (snap) => {
          setTeams(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TeamDoc, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'teams'),
      ),
    );

    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'pitchingSlots'), orderBy('sequenceNumber'), limit(100)),
        (snap) => {
          setPitchingSlots(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PitchingSlotDoc, 'id'>) })),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'pitchingSlots'),
      ),
    );

    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'foodCoupons'), orderBy('couponCode'), limit(200)),
        (snap) => {
          setFoodCoupons(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FoodCouponDoc, 'id'>) })),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'foodCoupons'),
      ),
    );

    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(50)),
        (snap) => {
          setAnnouncements(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AnnouncementDoc, 'id'>) })),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'announcements'),
      ),
    );

    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'people'), orderBy('name'), limit(100)),
        (snap) => {
          setPeople(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DirectoryPersonDoc, 'id'>) })),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'people'),
      ),
    );

    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'helpDesk'), orderBy('category'), limit(60)),
        (snap) => {
          setHelpDesk(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HelpDeskDoc, 'id'>) })),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'helpDesk'),
      ),
    );

    unsubscribers.push(
      onSnapshot(
        doc(db, 'eventConfig', 'ignite2_main'),
        (snap) => {
          if (snap.exists()) {
            setEventConfig(snap.data() as EventConfigDoc);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'eventConfig/ignite2_main'),
      ),
    );

    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(40)),
        (snap) => {
          setAuditLogs(
            snap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                actorUid: raw.actorUid,
                actorName: raw.actorName,
                actorRole: raw.actorRole,
                module: raw.module,
                action: raw.action,
                target: raw.target,
                summary: raw.summary,
                createdAtLabel: formatTimestamp(raw.createdAt),
              };
            }),
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs'),
      ),
    );

    return () => {
      unsubscribers.forEach((u) => u());
    };
  }, []);

  const logAudit = useCallback(
    async (module: string, action: string, target: string, summary: string) => {
      const logId = sanitizeDocId(`log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
      try {
        await setDoc(doc(db, 'auditLogs', logId), {
          actorUid: ADMIN_ACTOR_UID,
          actorName: ADMIN_ACTOR_NAME,
          actorRole: 'Admin',
          module: truncateStr(module, 48),
          action: truncateStr(action, 48),
          target: truncateStr(target, 160),
          summary: truncateStr(summary, 300),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `auditLogs/${logId}`);
      }
    },
    [],
  );

  // Sync exact 16-session IGNITE 2.0 PDF Agenda into Firestore
  const syncOfficialAgenda = useCallback(async () => {
    setSyncing(true);
    try {
      const batch = writeBatch(db);
      OFFICIAL_AGENDA_TIMELINE.forEach((ev) => {
        const { id, ...rest } = ev;
        batch.set(doc(db, 'timeline', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      await logAudit(
        'Timeline',
        'Load Agenda',
        'IGNITE 2.0 Participant Agenda',
        'Loaded all 16 official sessions from the IGNITE 2.0 Participant Agenda PDF.',
      );
      notify('Loaded official 16-session IGNITE 2.0 agenda.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'timeline');
    } finally {
      setSyncing(false);
    }
  }, [logAudit, notify]);

  // Initialize starter baseline records across modules
  const initializePortalData = useCallback(async () => {
    setSyncing(true);
    try {
      const batch = writeBatch(db);

      OFFICIAL_AGENDA_TIMELINE.forEach((ev) => {
        const { id, ...rest } = ev;
        batch.set(doc(db, 'timeline', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_TEAMS.forEach((t) => {
        const { id, ...rest } = t;
        batch.set(doc(db, 'teams', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_PITCHING_SLOTS.forEach((slot) => {
        const { id, ...rest } = slot;
        batch.set(doc(db, 'pitchingSlots', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_COUPONS.forEach((cpn) => {
        const { id, ...rest } = cpn;
        batch.set(doc(db, 'foodCoupons', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_ANNOUNCEMENTS.forEach((ann) => {
        const { id, ...rest } = ann;
        batch.set(doc(db, 'announcements', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_PEOPLE.forEach((p) => {
        const { id, ...rest } = p;
        batch.set(doc(db, 'people', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_HELP_DESK.forEach((h) => {
        const { id, ...rest } = h;
        batch.set(doc(db, 'helpDesk', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      batch.set(doc(db, 'eventConfig', 'ignite2_main'), {
        ...DEFAULT_EVENT_CONFIG,
        seeded: true,
        updatedAt: serverTimestamp(),
      });

      const seedLogId = sanitizeDocId(`log-init-${Date.now()}`);
      batch.set(doc(db, 'auditLogs', seedLogId), {
        actorUid: ADMIN_ACTOR_UID,
        actorName: ADMIN_ACTOR_NAME,
        actorRole: 'Admin',
        module: 'System',
        action: 'Initialize',
        target: 'IGNITE 2.0 Portal',
        summary: 'Initialized 16-session agenda, starter teams, coupons, announcements, judges, and help desk.',
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      notify('IGNITE 2.0 portal data initialized.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'batch-init');
    } finally {
      setSyncing(false);
    }
  }, [notify]);

  // --- CRUD Operations ---

  const saveTeam = useCallback(
    async (team: Omit<TeamDoc, 'id'>, existingId?: string) => {
      const id = existingId || sanitizeDocId(`team-${team.teamId || Date.now()}`);
      const sanitized = {
        teamId: truncateStr(team.teamId, 32),
        registrationId: truncateStr(team.registrationId, 32),
        teamName: truncateStr(team.teamName, 100),
        college: truncateStr(team.college, 160),
        department: truncateStr(team.department, 120),
        track: truncateStr(team.track, 100),
        registrationStatus: team.registrationStatus,
        checkedIn: Boolean(team.checkedIn),
        projectTitle: truncateStr(team.projectTitle, 180),
        projectAbstract: truncateStr(team.projectAbstract, 1200),
        memberCount: Math.max(1, Math.min(10, Number(team.memberCount) || 4)),
        leaderName: truncateStr(team.leaderName, 100),
        leaderEmail: truncateStr(team.leaderEmail, 160),
        leaderPhone: truncateStr(team.leaderPhone, 32),
        memberNames: team.memberNames.slice(0, 8).map((n) => truncateStr(n, 100)).filter(Boolean),
        assignedPitchSlotId: truncateStr(team.assignedPitchSlotId, 32),
        assignedVolunteerId: truncateStr(team.assignedVolunteerId, 32),
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, 'teams', id), { ...sanitized, updatedAt: serverTimestamp() });
          await logAudit('Teams', 'Update', sanitized.teamName, `Updated team ${sanitized.teamId}.`);
          notify(`Saved ${sanitized.teamName}.`);
        } else {
          await setDoc(doc(db, 'teams', id), {
            ...sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await logAudit('Teams', 'Create', sanitized.teamName, `Added team ${sanitized.teamId}.`);
          notify(`Added ${sanitized.teamName}.`);
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `teams/${id}`);
      }
    },
    [logAudit, notify],
  );

  const importTeamsBulk = useCallback(
    async (items: Omit<TeamDoc, 'id'>[]) => {
      if (items.length === 0) return;
      const batch = writeBatch(db);
      items.slice(0, 60).forEach((team, idx) => {
        const id = sanitizeDocId(`team-${team.teamId || `${Date.now()}-${idx}`}`);
        batch.set(doc(db, 'teams', id), {
          teamId: truncateStr(team.teamId || `IGN2-FIN-${String(idx + 1).padStart(3, '0')}`, 32),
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
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      try {
        await batch.commit();
        await logAudit('Teams', 'CSV Import', `${items.length} teams`, `Imported ${items.length} teams via CSV.`);
        notify(`Imported ${items.length} teams.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'teams-import');
      }
    },
    [logAudit, notify],
  );

  const toggleTeamCheckIn = useCallback(
    async (team: TeamDoc) => {
      const nextCheckedIn = !team.checkedIn;
      const nextStatus = nextCheckedIn ? 'Confirmed Finalist' : 'Check-In Required';
      try {
        await updateDoc(doc(db, 'teams', team.id), {
          checkedIn: nextCheckedIn,
          registrationStatus: nextStatus,
          updatedAt: serverTimestamp(),
        });
        await logAudit(
          'Teams',
          nextCheckedIn ? 'Check-In' : 'Revert Check-In',
          team.teamName,
          `${nextCheckedIn ? 'Checked in' : 'Reverted check-in for'} ${team.teamId}.`,
        );
        notify(`${team.teamName}: ${nextCheckedIn ? 'Checked in' : 'Check-in reverted'}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `teams/${team.id}`);
      }
    },
    [logAudit, notify],
  );

  const deleteTeam = useCallback(
    async (team: TeamDoc) => {
      try {
        await deleteDoc(doc(db, 'teams', team.id));
        await logAudit('Teams', 'Delete', team.teamName, `Removed team ${team.teamId}.`);
        notify(`Removed ${team.teamName}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `teams/${team.id}`);
      }
    },
    [logAudit, notify],
  );

  const saveTimelineEvent = useCallback(
    async (ev: Omit<TimelineDoc, 'id'>, existingId?: string) => {
      const id = existingId || sanitizeDocId(`tl-${Date.now()}`);
      const sanitized = {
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
      try {
        if (existingId) {
          await updateDoc(doc(db, 'timeline', id), { ...sanitized, updatedAt: serverTimestamp() });
          await logAudit('Timeline', 'Update', sanitized.title, `Edited session ${sanitized.phaseNumber}.`);
          notify(`Updated session ${sanitized.phaseNumber}.`);
        } else {
          await setDoc(doc(db, 'timeline', id), {
            ...sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await logAudit('Timeline', 'Create', sanitized.title, `Added session ${sanitized.phaseNumber}.`);
          notify(`Added session ${sanitized.phaseNumber}.`);
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `timeline/${id}`);
      }
    },
    [logAudit, notify],
  );

  const updateTimelineStatus = useCallback(
    async (ev: TimelineDoc, nextStatus: TimelineDoc['status']) => {
      try {
        await updateDoc(doc(db, 'timeline', ev.id), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        await logAudit('Timeline', 'Status', ev.title, `Session ${ev.phaseNumber} marked ${nextStatus}.`);
        notify(`Session ${ev.phaseNumber}: ${nextStatus}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `timeline/${ev.id}`);
      }
    },
    [logAudit, notify],
  );

  const deleteTimelineEvent = useCallback(
    async (ev: TimelineDoc) => {
      try {
        await deleteDoc(doc(db, 'timeline', ev.id));
        await logAudit('Timeline', 'Delete', ev.title, `Removed session ${ev.phaseNumber}.`);
        notify(`Deleted session ${ev.phaseNumber}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `timeline/${ev.id}`);
      }
    },
    [logAudit, notify],
  );

  const savePitchingSlot = useCallback(
    async (slot: Omit<PitchingSlotDoc, 'id'>, existingId?: string) => {
      const id = existingId || sanitizeDocId(`slot-${slot.slotCode || Date.now()}`);
      const sanitized = {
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
      try {
        if (existingId) {
          await updateDoc(doc(db, 'pitchingSlots', id), { ...sanitized, updatedAt: serverTimestamp() });
          await logAudit('Pitching', 'Update', sanitized.slotCode, `Updated ${sanitized.teamLabel}.`);
          notify(`Updated ${sanitized.slotCode}.`);
        } else {
          await setDoc(doc(db, 'pitchingSlots', id), {
            ...sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await logAudit('Pitching', 'Create', sanitized.slotCode, `Scheduled ${sanitized.teamLabel}.`);
          notify(`Added ${sanitized.slotCode}.`);
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `pitchingSlots/${id}`);
      }
    },
    [logAudit, notify],
  );

  const updatePitchingStatus = useCallback(
    async (slot: PitchingSlotDoc, nextStatus: PitchingSlotDoc['status']) => {
      try {
        await updateDoc(doc(db, 'pitchingSlots', slot.id), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        await logAudit('Pitching', 'Status', slot.slotCode, `Set ${slot.teamLabel} to ${nextStatus}.`);
        notify(`${slot.slotCode}: ${nextStatus}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `pitchingSlots/${slot.id}`);
      }
    },
    [logAudit, notify],
  );

  const deletePitchingSlot = useCallback(
    async (slot: PitchingSlotDoc) => {
      try {
        await deleteDoc(doc(db, 'pitchingSlots', slot.id));
        await logAudit('Pitching', 'Delete', slot.slotCode, `Removed ${slot.slotCode}.`);
        notify(`Deleted ${slot.slotCode}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `pitchingSlots/${slot.id}`);
      }
    },
    [logAudit, notify],
  );

  const saveFoodCoupon = useCallback(
    async (coupon: Omit<FoodCouponDoc, 'id'>, existingId?: string) => {
      const id = existingId || sanitizeDocId(`cpn-${coupon.couponCode || Date.now()}`);
      const sanitized = {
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
      try {
        if (existingId) {
          await updateDoc(doc(db, 'foodCoupons', id), { ...sanitized, updatedAt: serverTimestamp() });
          await logAudit('Food Coupons', 'Update', sanitized.couponCode, `Updated pass for ${sanitized.participantName}.`);
          notify(`Updated ${sanitized.couponCode}.`);
        } else {
          await setDoc(doc(db, 'foodCoupons', id), {
            ...sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await logAudit('Food Coupons', 'Create', sanitized.couponCode, `Issued pass to ${sanitized.participantName}.`);
          notify(`Issued ${sanitized.couponCode}.`);
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `foodCoupons/${id}`);
      }
    },
    [logAudit, notify],
  );

  const toggleCouponRedemption = useCallback(
    async (coupon: FoodCouponDoc) => {
      const nextStatus = coupon.status === 'Redeemed' ? 'Available' : 'Redeemed';
      const redeemedAt =
        nextStatus === 'Redeemed'
          ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : '';
      try {
        await updateDoc(doc(db, 'foodCoupons', coupon.id), {
          status: nextStatus,
          redeemedAt,
          updatedAt: serverTimestamp(),
        });
        await logAudit(
          'Food Coupons',
          nextStatus === 'Redeemed' ? 'Redeem' : 'Reset',
          coupon.couponCode,
          `${nextStatus === 'Redeemed' ? 'Redeemed' : 'Reset'} lunch pass for ${coupon.participantName}.`,
        );
        notify(`${coupon.couponCode}: ${nextStatus}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `foodCoupons/${coupon.id}`);
      }
    },
    [logAudit, notify],
  );

  const deleteFoodCoupon = useCallback(
    async (coupon: FoodCouponDoc) => {
      try {
        await deleteDoc(doc(db, 'foodCoupons', coupon.id));
        await logAudit('Food Coupons', 'Delete', coupon.couponCode, `Revoked ${coupon.couponCode}.`);
        notify(`Revoked ${coupon.couponCode}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `foodCoupons/${coupon.id}`);
      }
    },
    [logAudit, notify],
  );

  const saveAnnouncement = useCallback(
    async (ann: Omit<AnnouncementDoc, 'id'>, existingId?: string) => {
      const id = existingId || sanitizeDocId(`ann-${Date.now()}`);
      const sanitized = {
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
      try {
        if (existingId) {
          await updateDoc(doc(db, 'announcements', id), { ...sanitized, updatedAt: serverTimestamp() });
          await logAudit('Announcements', 'Update', sanitized.title, `Edited announcement.`);
          notify('Announcement updated.');
        } else {
          await setDoc(doc(db, 'announcements', id), {
            ...sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await logAudit('Announcements', 'Publish', sanitized.title, `Published announcement.`);
          notify('Announcement published.');
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `announcements/${id}`);
      }
    },
    [logAudit, notify],
  );

  const deleteAnnouncement = useCallback(
    async (ann: AnnouncementDoc) => {
      try {
        await deleteDoc(doc(db, 'announcements', ann.id));
        await logAudit('Announcements', 'Delete', ann.title, 'Deleted announcement.');
        notify('Announcement deleted.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `announcements/${ann.id}`);
      }
    },
    [logAudit, notify],
  );

  const savePerson = useCallback(
    async (person: Omit<DirectoryPersonDoc, 'id'>, existingId?: string) => {
      const id = existingId || sanitizeDocId(`person-${Date.now()}`);
      const sanitized = {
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
        location: truncateStr(person.location, 160),
        assignedTeamId: truncateStr(person.assignedTeamId, 32),
        assignedTeamName: truncateStr(person.assignedTeamName, 100),
        priority: Boolean(person.priority),
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, 'people', id), { ...sanitized, updatedAt: serverTimestamp() });
          await logAudit('People', 'Update', sanitized.name, `Updated ${sanitized.directoryType}.`);
          notify(`Updated ${sanitized.name}.`);
        } else {
          await setDoc(doc(db, 'people', id), {
            ...sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await logAudit('People', 'Create', sanitized.name, `Added ${sanitized.directoryType}.`);
          notify(`Added ${sanitized.name}.`);
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `people/${id}`);
      }
    },
    [logAudit, notify],
  );

  const deletePerson = useCallback(
    async (person: DirectoryPersonDoc) => {
      try {
        await deleteDoc(doc(db, 'people', person.id));
        await logAudit('People', 'Delete', person.name, `Removed ${person.directoryType}.`);
        notify(`Removed ${person.name}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `people/${person.id}`);
      }
    },
    [logAudit, notify],
  );

  const saveHelpDeskItem = useCallback(
    async (entry: Omit<HelpDeskDoc, 'id'>, existingId?: string) => {
      const id = existingId || sanitizeDocId(`hd-${Date.now()}`);
      const sanitized = {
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
      try {
        if (existingId) {
          await updateDoc(doc(db, 'helpDesk', id), { ...sanitized, updatedAt: serverTimestamp() });
          await logAudit('Help Desk', 'Update', sanitized.title, `Updated ${sanitized.itemType}.`);
          notify(`Updated ${sanitized.itemType}.`);
        } else {
          await setDoc(doc(db, 'helpDesk', id), {
            ...sanitized,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await logAudit('Help Desk', 'Create', sanitized.title, `Added ${sanitized.itemType}.`);
          notify(`Added ${sanitized.itemType}.`);
        }
      } catch (err) {
        handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `helpDesk/${id}`);
      }
    },
    [logAudit, notify],
  );

  const deleteHelpDeskItem = useCallback(
    async (entry: HelpDeskDoc) => {
      try {
        await deleteDoc(doc(db, 'helpDesk', entry.id));
        await logAudit('Help Desk', 'Delete', entry.title, `Deleted ${entry.itemType}.`);
        notify(`Removed ${entry.itemType}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `helpDesk/${entry.id}`);
      }
    },
    [logAudit, notify],
  );

  const saveEventConfig = useCallback(
    async (next: EventConfigDoc) => {
      const sanitized = {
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
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'eventConfig', 'ignite2_main'), sanitized);
        await logAudit('Settings', 'Update Config', sanitized.eventName, 'Saved global IGNITE 2.0 configuration.');
        notify('Event configuration saved.');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'eventConfig/ignite2_main');
      }
    },
    [logAudit, notify],
  );

  return {
    dataLoading,
    syncing,
    toastMessage,
    teams,
    timeline,
    pitchingSlots,
    foodCoupons,
    announcements,
    people,
    helpDesk,
    auditLogs,
    eventConfig,
    syncOfficialAgenda,
    initializePortalData,
    saveTeam,
    importTeamsBulk,
    toggleTeamCheckIn,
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
