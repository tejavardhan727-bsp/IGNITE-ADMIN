import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  UserPlus,
  QrCode,
  X,
} from 'lucide-react';
import { INPUT_CLASS, LABEL_CLASS } from '../ui/ModalShell';
import { downloadExcel, downloadPdf } from '../../utils/exportUtils';
import {
  getTeamMemberDetails,
  type DirectoryPersonDoc,
  type FoodCouponDoc,
  type PitchingSlotDoc,
  type TeamDoc,
  type TeamMemberDetail,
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
  onConfirmCheckIn: (team: TeamDoc) => Promise<void>;
  onDeleteTeam: (team: TeamDoc) => Promise<void>;
}

function downloadAllTeamQrSheets(teams: TeamDoc[]) {
  const numbered = teams.map((team) => ({ team, number: getOfficialTeamNumber(team) }));
  const missing = numbered.filter((entry) => !entry.number);
  const numbers = numbered.map((entry) => entry.number).filter((number): number is number => Boolean(number));
  const duplicates = numbers.filter((number, index) => numbers.indexOf(number) !== index);
  const absent = Array.from({ length: 33 }, (_, index) => index + 1).filter((number) => !numbers.includes(number));
  if (teams.length !== 33 || missing.length || duplicates.length || absent.length) {
    window.alert(`QR sheet export stopped: expected exactly 33 teams numbered 1–33. Unnumbered: ${missing.map(({team}) => team.teamName).join(', ') || 'none'}. Duplicate numbers: ${[...new Set(duplicates)].join(', ') || 'none'}. Missing numbers: ${absent.join(', ') || 'none'}.`);
    return;
  }

  const popup = window.open('', '_blank');
  if (!popup) { window.alert('Please allow pop-ups to download the team QR sheets.'); return; }
  const esc = (value: string) => value.replace(/[&<>"]/g, (ch) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch] || ch));
  const pages = numbered
    .sort((a, b) => (a.number as number) - (b.number as number))
    .map(({ team, number }) => {
      const slug = team.profileSlug || team.teamName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const url = 'https://pesceignite2finale.vercel.app/finalists/' + slug;
      const qr = 'https://api.qrserver.com/v1/create-qr-code/?size=900x900&margin=2&data=' + encodeURIComponent(url);
      return '<section class="sheet"><img class="header" src="https://pesceignite2finale.vercel.app/assets/cutouts/college_header.png"><div class="header-caption">SRI K. S. VIJAY.</div><p class="kicker">IGNITE 2.0 · FINALIST TEAM</p><div class="number">TEAM ' + number + '</div><h1>' + esc(team.teamName) + '</h1><p class="track">' + esc(team.track || '') + '</p><img class="qr" src="' + qr + '"><p class="scan">SCAN TO OPEN TEAM PROFILE</p><p class="url">' + esc(url) + '</p><div class="footer"><img class="partner-strip" src="https://pesceignite2finale.vercel.app/assets/cutouts/organisers_strip.png"><svg class="ennovate-logo" viewBox="0 0 402 150" role="img" aria-label="Ennovate"><text x="5" y="105" font-size="76" font-family="Arial,Helvetica,sans-serif" fill="#080808" letter-spacing="-4">.ennovate</text><path d="M216 120 H382" stroke="#080808" stroke-width="2"/></svg></div></section>';
    }).join('');
  popup.document.write('<!doctype html><html><head><meta charset="utf-8"><title>IGNITE 2.0 · All Team QR Sheets</title><style>@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;color:#102c27}.sheet{width:210mm;height:297mm;padding:10mm 16mm;display:flex;flex-direction:column;align-items:center;page-break-after:always;break-after:page}.header{width:100%;height:30mm;object-fit:contain}.header-caption{font-size:9pt;font-weight:700;letter-spacing:1.5px;color:#102c27;margin-top:1mm}.kicker{margin:5mm 0 2mm;font-size:10pt;letter-spacing:3px;color:#60746d;font-weight:bold}.number{font-size:32pt;font-weight:900;letter-spacing:1px;color:#0a725e;margin:3mm 0}.sheet h1{font-size:31pt;text-align:center;margin:2mm 0}.track{font-size:12pt;color:#60746d}.qr{width:112mm;height:112mm;object-fit:contain;margin:7mm 0 4mm}.scan{font-weight:bold;letter-spacing:2px;font-size:11pt}.url{font-size:9pt;color:#64746f}.footer{margin-top:auto;width:100%;border-top:1px solid #ddd;padding-top:5mm;min-height:27mm;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:5mm}.footer .partner-strip{display:block;flex:1 1 auto;min-width:0;max-width:150mm;height:21mm;object-fit:contain;object-position:center}.footer .ennovate-logo{display:block;flex:0 0 30mm;width:30mm;height:17mm;object-fit:contain}@media screen{body{background:#e8eeeb}.sheet{margin:8mm auto;background:white;box-shadow:0 2mm 8mm #0002}}</style></head><body>' + pages + '<script>window.addEventListener("load",()=>setTimeout(()=>window.print(),900));window.addEventListener("afterprint",()=>window.close());</script></body></html>');
  popup.document.close();
}

function createEmptyMember(
  role = 'Member',
  college = 'P.E.S. College of Engineering, Mandya',
  department = '',
): TeamMemberDetail {
  return {
    name: '',
    role,
    usn: '',
    email: '',
    phone: '',
    department,
    college,
    idVerified: false,
    checkedIn: false,
  };
}

const EMPTY_TEAM: Omit<TeamDoc, 'id'> = {
  teamId: '',
  registrationId: '',
  teamName: '',
  college: 'P.E.S. College of Engineering, Mandya',
  department: '',
  track: 'AgriTech & Rural Innovation',
  registrationStatus: 'Check-In Required',
  checkedIn: false,
  checkedInAt: '',
  idCardsVerified: false,
  kitIssued: false,
  couponsIssued: false,
  registrationNotes: '',
  projectTitle: '',
  projectAbstract: '',
  memberCount: 1,
  leaderName: '',
  leaderEmail: '',
  leaderPhone: '',
  memberNames: [],
  memberDetails: [createEmptyMember('Team Leader')],
  assignedPitchSlotId: '',
  assignedVolunteerId: '',
};

function currentStamp(): string {
  const d = new Date();
  return (
    d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
    ' · ' +
    d.toLocaleDateString([], { month: 'short', day: 'numeric' })
  );
}

export function buildMemberExportRows(teams: TeamDoc[]) {
  const rows: Record<string, string | number>[] = [];
  teams.forEach((team) => {
    const members = getTeamMemberDetails(team);
    if (members.length === 0) {
      rows.push({
        teamId: team.teamId,
        registrationId: team.registrationId,
        teamName: team.teamName,
        teamCheckIn: team.checkedIn ? 'Confirmed' : 'Pending',
        checkedInAt: team.checkedInAt || '',
        idCardsVerified: team.idCardsVerified ? 'Yes' : 'No',
        kitIssued: team.kitIssued ? 'Yes' : 'No',
        couponsIssued: team.couponsIssued ? 'Yes' : 'No',
        track: team.track,
        projectTitle: team.projectTitle,
        memberNumber: 1,
        memberName: team.leaderName,
        memberRole: 'Team Leader',
        usn: '',
        email: team.leaderEmail,
        phone: team.leaderPhone,
        department: team.department,
        college: team.college,
        memberIdVerified: team.idCardsVerified ? 'Yes' : 'No',
        memberPresent: team.checkedIn ? 'Yes' : 'No',
        assignedPitchSlotId: team.assignedPitchSlotId,
        assignedVolunteerId: team.assignedVolunteerId,
        registrationNotes: team.registrationNotes || '',
      });
      return;
    }

    members.forEach((member, idx) => {
      rows.push({
        teamId: team.teamId,
        registrationId: team.registrationId,
        teamName: team.teamName,
        teamCheckIn: team.checkedIn ? 'Confirmed' : 'Pending',
        checkedInAt: team.checkedInAt || '',
        idCardsVerified: team.idCardsVerified ? 'Yes' : 'No',
        kitIssued: team.kitIssued ? 'Yes' : 'No',
        couponsIssued: team.couponsIssued ? 'Yes' : 'No',
        track: team.track,
        projectTitle: team.projectTitle,
        memberNumber: idx + 1,
        memberName: member.name,
        memberRole: member.role || (idx === 0 ? 'Team Leader' : 'Member'),
        usn: member.usn || '',
        email: member.email || '',
        phone: member.phone || '',
        department: member.department || team.department,
        college: member.college || team.college,
        memberIdVerified: member.idVerified ? 'Yes' : 'No',
        memberPresent: member.checkedIn ? 'Yes' : 'No',
        assignedPitchSlotId: team.assignedPitchSlotId,
        assignedVolunteerId: team.assignedVolunteerId,
        registrationNotes: team.registrationNotes || '',
      });
    });
  });
  return rows;
}

export const MEMBER_EXPORT_HEADERS = [
  { key: 'teamId', label: 'Team ID' },
  { key: 'registrationId', label: 'Registration ID' },
  { key: 'teamName', label: 'Team Name' },
  { key: 'teamCheckIn', label: 'Final Check-In Status' },
  { key: 'checkedInAt', label: 'Checked-In At' },
  { key: 'idCardsVerified', label: 'ID Cards Verified' },
  { key: 'kitIssued', label: 'Kit Issued' },
  { key: 'couponsIssued', label: 'Food Coupons Issued' },
  { key: 'track', label: 'Track' },
  { key: 'projectTitle', label: 'Project Title' },
  { key: 'memberNumber', label: 'Member #' },
  { key: 'memberName', label: 'Member Name' },
  { key: 'memberRole', label: 'Role' },
  { key: 'usn', label: 'USN / College ID' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'department', label: 'Department' },
  { key: 'college', label: 'College / Institution' },
  { key: 'memberIdVerified', label: 'Member ID Verified' },
  { key: 'memberPresent', label: 'Member Present' },
  { key: 'assignedPitchSlotId', label: 'Pitch Slot' },
  { key: 'assignedVolunteerId', label: 'Assigned Volunteer' },
  { key: 'registrationNotes', label: 'Registration Notes' },
] as const;

export const MEMBER_PDF_HEADERS = [
  { key: 'teamId', label: 'Team ID' },
  { key: 'teamName', label: 'Team Name' },
  { key: 'teamCheckIn', label: 'Check-In' },
  { key: 'memberName', label: 'Member Name' },
  { key: 'memberRole', label: 'Role' },
  { key: 'usn', label: 'USN / ID' },
  { key: 'phone', label: 'Phone' },
  { key: 'email', label: 'Email' },
  { key: 'department', label: 'Dept' },
  { key: 'college', label: 'College' },
  { key: 'memberIdVerified', label: 'ID OK' },
  { key: 'kitIssued', label: 'Kit' },
] as const;

export function TeamDetailsView({
  teams,
  pitchingSlots,
  people,
  foodCoupons,
  selectedTeamId,
  onSelectTeam,
  onSaveTeam,
  onToggleCheckIn,
  onConfirmCheckIn,
  onDeleteTeam,
}: TeamDetailsViewProps) {
  const [search, setSearch] = useState('');
  const [checkFilter, setCheckFilter] = useState<'all' | 'pending' | 'checked-in'>('all');
  const [creatingNew, setCreatingNew] = useState(false);
  const [form, setForm] = useState<Omit<TeamDoc, 'id'>>(EMPTY_TEAM);
  const [memberRows, setMemberRows] = useState<TeamMemberDetail[]>([
    createEmptyMember('Team Leader'),
  ]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const volunteers = useMemo(
    () => people.filter((p) => p.group === 'Assigned Volunteers'),
    [people],
  );

  const checkedInCount = useMemo(
    () => teams.filter((t) => t.checkedIn).length,
    [teams],
  );

  const totalMembersCount = useMemo(
    () =>
      teams.reduce((sum, t) => {
        const details = getTeamMemberDetails(t);
        return sum + (details.length || t.memberCount || 0);
      }, 0),
    [teams],
  );

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams.filter((t) => {
      if (checkFilter === 'checked-in' && !t.checkedIn) return false;
      if (checkFilter === 'pending' && t.checkedIn) return false;
      if (!q) return true;
      return (
        t.teamName.toLowerCase().includes(q) ||
        t.teamId.toLowerCase().includes(q) ||
        t.registrationId.toLowerCase().includes(q) ||
        t.college.toLowerCase().includes(q) ||
        t.leaderName.toLowerCase().includes(q) ||
        t.memberNames.some((n) => n.toLowerCase().includes(q))
      );
    });
  }, [teams, search, checkFilter]);

  const activeTeam = useMemo(() => {
    if (creatingNew) return null;
    if (selectedTeamId) {
      const found = teams.find((t) => t.id === selectedTeamId);
      if (found) return found;
    }
    return teams[0] ?? null;
  }, [creatingNew, selectedTeamId, teams]);

  // Sync form & member rows whenever activeTeam changes
  useEffect(() => {
    if (creatingNew) return;
    if (activeTeam) {
      const { id: _id, ...rest } = activeTeam;
      const hydrated = getTeamMemberDetails(activeTeam);
      setForm({
        ...EMPTY_TEAM,
        ...rest,
      });
      setMemberRows(
        hydrated.length > 0
          ? hydrated.map((m) => ({ ...m }))
          : [createEmptyMember('Team Leader', activeTeam.college, activeTeam.department)],
      );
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

  const updateMemberField = <K extends keyof TeamMemberDetail>(
    idx: number,
    key: K,
    value: TeamMemberDetail[K],
  ) => {
    setMemberRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [key]: value } : row)),
    );
    setDirty(true);
  };

  const handleAddMember = () => {
    if (memberRows.length >= 8) return;
    setMemberRows((prev) => [
      ...prev,
      createEmptyMember('Member', form.college, form.department),
    ]);
    setDirty(true);
  };

  const handleRemoveMember = (idx: number) => {
    setMemberRows((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      return next.length > 0 ? next : [createEmptyMember('Team Leader', form.college, form.department)];
    });
    setDirty(true);
  };

  const markAllMembersPresent = () => {
    setMemberRows((prev) =>
      prev.map((m) => ({ ...m, idVerified: true, checkedIn: true })),
    );
    setForm((prev) => ({ ...prev, idCardsVerified: true }));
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
    });
    setMemberRows([createEmptyMember('Team Leader')]);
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
      const hydrated = getTeamMemberDetails(activeTeam);
      setForm({ ...EMPTY_TEAM, ...rest });
      setMemberRows(
        hydrated.length > 0
          ? hydrated.map((m) => ({ ...m }))
          : [createEmptyMember('Team Leader', activeTeam.college, activeTeam.department)],
      );
      setDirty(false);
    }
  };

  const persistTeam = async (confirmCheckInNow: boolean) => {
    setSaving(true);
    try {
      const cleanedMembers = memberRows
        .filter((m) => m.name.trim().length > 0)
        .slice(0, 8)
        .map((m, idx) => ({
          ...m,
          name: m.name.trim(),
          role: m.role.trim() || (idx === 0 ? 'Team Leader' : 'Member'),
          idVerified: confirmCheckInNow ? true : m.idVerified,
          checkedIn: confirmCheckInNow ? true : m.checkedIn,
        }));

      const primaryLeader =
        cleanedMembers.find((m) => /lead/i.test(m.role)) || cleanedMembers[0];

      const nextCheckedIn = confirmCheckInNow ? true : form.checkedIn;
      const nextStatus: TeamDoc['registrationStatus'] = confirmCheckInNow
        ? 'Confirmed Finalist'
        : form.registrationStatus;

      const payload: Omit<TeamDoc, 'id'> = {
        ...form,
        checkedIn: nextCheckedIn,
        checkedInAt: confirmCheckInNow
          ? new Date().toISOString()
          : form.checkedIn ? form.checkedInAt : '',
        idCardsVerified: confirmCheckInNow ? true : form.idCardsVerified,
        registrationStatus: nextStatus,
        leaderName: form.leaderName.trim() || primaryLeader?.name || '',
        leaderEmail: form.leaderEmail.trim() || primaryLeader?.email || '',
        leaderPhone: form.leaderPhone.trim() || primaryLeader?.phone || '',
        memberNames: cleanedMembers.map((m) => m.name),
        memberDetails: cleanedMembers,
        memberCount: cleanedMembers.length > 0 ? cleanedMembers.length : form.memberCount,
      };

      await onSaveTeam(payload, creatingNew ? undefined : activeTeam?.id);
      setDirty(false);
      if (creatingNew) {
        setCreatingNew(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistTeam(false);
  };

  const handleConfirmCheckIn = async () => {
    if (!activeTeam || creatingNew) return;
    setSaving(true);
    try {
      await onConfirmCheckIn(activeTeam);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not confirm final check-in. Please retry.');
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

  const handleExportAllMembersExcel = () => {
    downloadExcel(
      'ignite2-registration-all-team-members.xlsx',
      'Team Members',
      MEMBER_EXPORT_HEADERS,
      buildMemberExportRows(teams),
    );
  };

  const handleExportAllMembersPdf = () => {
    downloadPdf(
      'ignite2-registration-all-team-members.pdf',
      'Registration Area — All Team Members',
      `${checkedInCount} of ${teams.length} teams checked in · ${totalMembersCount} participants`,
      MEMBER_PDF_HEADERS,
      buildMemberExportRows(teams),
    );
  };

  const handleExportCurrentTeamExcel = () => {
    if (!activeTeam) return;
    const slug = (activeTeam.teamId || activeTeam.teamName || 'team')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    downloadExcel(
      `ignite2-${slug}-members.xlsx`,
      activeTeam.teamId || 'Team Roster',
      MEMBER_EXPORT_HEADERS,
      buildMemberExportRows([
        {
          ...activeTeam,
          ...form,
          memberDetails: memberRows.filter((m) => m.name.trim()),
        },
      ]),
    );
  };

  const handleExportCurrentTeamPdf = () => {
    if (!activeTeam) return;
    const slug = (activeTeam.teamId || activeTeam.teamName || 'team')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    downloadPdf(
      `ignite2-${slug}-members.pdf`,
      `Team Registration — ${form.teamName || activeTeam.teamName}`,
      `${form.teamId} · ${form.college} · ${form.checkedIn ? 'Check-In Confirmed' : 'Pending Check-In'}`,
      MEMBER_PDF_HEADERS,
      buildMemberExportRows([
        {
          ...activeTeam,
          ...form,
          memberDetails: memberRows.filter((m) => m.name.trim()),
        },
      ]),
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[rgba(26,23,21,0.1)] pb-5 sm:flex-row sm:items-end dark:border-[rgba(245,241,235,0.1)]">
        <div>
          <p className="text-xs font-medium text-[#7C5A43] dark:text-[#C49A7B]">
            Final Check-In Desk · Participant Verification
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight">
            Registration Area
          </h2>
          <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
            <span className="font-mono-num font-semibold text-[#3B6249] dark:text-[#6FA684]">
              {checkedInCount} / {teams.length}
            </span>{' '}
            teams checked in ·{' '}
            <span className="font-mono-num font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
              {totalMembersCount}
            </span>{' '}
            registered participants · verify participant details and complete final check-in
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadAllTeamQrSheets(teams)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
          >
            <QrCode className="h-4 w-4" />
            <span>Download QR Sheets</span>
          </button>
          <button
            type="button"
            onClick={handleExportAllMembersExcel}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportAllMembersPdf}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.14)] bg-white px-3.5 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
          >
            <FileText className="h-4 w-4" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={startNewTeam}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#231F1D] px-4 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] whitespace-nowrap dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
          >
            <Plus className="h-4 w-4" />
            <span>Register Team</span>
          </button>
        </div>
      </div>

      {/* Mobile Team Picker (< lg) */}
      <div className="space-y-2 lg:hidden">
        <label htmlFor="mobile-registration-team-select" className={LABEL_CLASS}>
          Select Team at Registration Desk ({teams.length})
        </label>
        <select
          id="mobile-registration-team-select"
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
          {creatingNew && <option value="__new__">+ New Team Registration (Unsaved)</option>}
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
        {/* Left Queue Sidebar (Desktop >= lg) */}
        <aside className="hidden lg:col-span-4 lg:block">
          <div className="sticky top-20 overflow-hidden rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
            <div className="space-y-2.5 border-b border-[rgba(26,23,21,0.09)] p-3 dark:border-[rgba(245,241,235,0.09)]">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6B5E53] dark:text-[#A89B8E]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search team, ID, member..."
                  className="h-10 w-full rounded-xl border border-[rgba(26,23,21,0.12)] bg-[#FAF8F5] pr-3 pl-9 text-xs text-[#1A1715] placeholder:text-[#6B5E53]/65 focus:border-[#7C5A43] focus:outline-none dark:border-[rgba(245,241,235,0.12)] dark:bg-[#12100E] dark:text-[#F5F1EB] dark:placeholder:text-[#A89B8E]/60"
                />
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F3EFEA] p-1 dark:bg-[#191614]">
                {(
                  [
                    { id: 'all', label: `All (${teams.length})` },
                    { id: 'pending', label: `Pending (${teams.length - checkedInCount})` },
                    { id: 'checked-in', label: `Done (${checkedInCount})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCheckFilter(f.id)}
                    className={`h-8 rounded-md text-[11px] font-medium transition-colors ${
                      checkFilter === f.id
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
                  No teams match this filter.
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Right Registration Desk Workspace */}
        <section className="lg:col-span-8">
          {!activeTeam && !creatingNew ? (
            <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-10 text-center dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
              <p className="font-display text-base font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                No teams in registration queue
              </p>
              <p className="mt-1 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                Register a team manually here or manage the confirmed finalist roster here.
              </p>
              <button
                type="button"
                onClick={startNewTeam}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#231F1D] px-4 text-xs font-medium text-white hover:bg-[#3A322E] dark:bg-[#F5F1EB] dark:text-[#161311]"
              >
                <Plus className="h-4 w-4" />
                <span>Register First Team</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Desk Check-In Confirmation Banner */}
              <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-5 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                      <span className="font-mono-num font-semibold text-[#7C5A43] dark:text-[#C49A7B]">
                        {form.teamId || 'NEW TEAM'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{form.registrationId || 'Pending ID'}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-medium ${
                          form.checkedIn
                            ? 'text-[#3B6249] dark:text-[#6FA684]'
                            : 'text-[#A62626] dark:text-[#C94A4A]'
                        }`}
                      >
                        {form.checkedIn
                          ? `Checked In${form.checkedInAt ? ` · ${form.checkedInAt}` : ''}`
                          : 'Awaiting Final Check-In'}
                      </span>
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
                      {creatingNew ? form.teamName || 'New Team Registration' : form.teamName}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeTeam && !creatingNew && (
                      <>
                        <button
                          type="button"
                          onClick={handleExportCurrentTeamExcel}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[rgba(26,23,21,0.14)] px-3 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5" />
                          <span>Excel</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleExportCurrentTeamPdf}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[rgba(26,23,21,0.14)] px-3 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>PDF</span>
                        </button>
                      </>
                    )}
                    {!form.checkedIn ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleConfirmCheckIn()}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#3B6249] px-4 text-xs font-medium text-white transition-colors hover:bg-[#2F503B] disabled:opacity-60 whitespace-nowrap dark:bg-[#6FA684] dark:text-[#12100E] dark:hover:bg-[#82B696]"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Confirm Final Check-In</span>
                      </button>
                    ) : (
                      activeTeam &&
                      !creatingNew && (
                        <button
                          type="button"
                          onClick={() => onToggleCheckIn(activeTeam)}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[rgba(26,23,21,0.14)] px-3.5 text-xs font-medium text-[#6B5E53] transition-colors hover:bg-[#F3EFEA] whitespace-nowrap dark:border-[rgba(245,241,235,0.14)] dark:text-[#A89B8E] dark:hover:bg-[#27211D]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Revoke Final Check-In</span>
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Registration Desk Verification Checklist */}
                <div className="mt-4 grid grid-cols-1 gap-2 border-t border-[rgba(26,23,21,0.08)] pt-4 sm:grid-cols-3 dark:border-[rgba(245,241,235,0.08)]">
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl bg-[#FAF8F5] px-3.5 text-xs font-medium text-[#1A1715] dark:bg-[#12100E] dark:text-[#F5F1EB]">
                    <input
                      type="checkbox"
                      checked={Boolean(form.idCardsVerified)}
                      onChange={(e) => updateField('idCardsVerified', e.target.checked)}
                      className="h-4 w-4 rounded accent-[#3B6249]"
                    />
                    <span>College IDs Verified</span>
                  </label>
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl bg-[#FAF8F5] px-3.5 text-xs font-medium text-[#1A1715] dark:bg-[#12100E] dark:text-[#F5F1EB]">
                    <input
                      type="checkbox"
                      checked={Boolean(form.kitIssued)}
                      onChange={(e) => updateField('kitIssued', e.target.checked)}
                      className="h-4 w-4 rounded accent-[#3B6249]"
                    />
                    <span>Welcome Kit Issued</span>
                  </label>
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl bg-[#FAF8F5] px-3.5 text-xs font-medium text-[#1A1715] dark:bg-[#12100E] dark:text-[#F5F1EB]">
                    <input
                      type="checkbox"
                      checked={Boolean(form.couponsIssued)}
                      onChange={(e) => updateField('couponsIssued', e.target.checked)}
                      className="h-4 w-4 rounded accent-[#3B6249]"
                    />
                    <span>Food Coupons Issued</span>
                  </label>
                </div>
              </div>

              {/* Section 1: Team Member Details (Full Editable Roster) */}
              <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <h4 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                      1. Team Member Registration Details
                    </h4>
                    <p className="mt-0.5 text-xs text-[#6B5E53] dark:text-[#A89B8E]">
                      Enter every participant’s details for desk check-in and Excel / PDF export ({memberRows.filter((m) => m.name.trim()).length} / 8 members)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={markAllMembersPresent}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#3B6249]/30 px-3 text-xs font-medium text-[#3B6249] transition-colors hover:bg-[#3B6249]/10 dark:border-[#6FA684]/35 dark:text-[#6FA684]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Verify All IDs</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAddMember}
                      disabled={memberRows.length >= 8}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[rgba(26,23,21,0.14)] px-3 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] disabled:opacity-45 dark:border-[rgba(245,241,235,0.14)] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Add Member</span>
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-4">
                  {memberRows.map((member, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[rgba(26,23,21,0.09)] bg-[#FAF8F5] p-4 dark:border-[rgba(245,241,235,0.09)] dark:bg-[#12100E]"
                    >
                      <div className="flex items-center justify-between gap-2 pb-3">
                        <span className="font-mono-num text-xs font-semibold text-[#7C5A43] dark:text-[#C49A7B]">
                          Member {idx + 1} {idx === 0 ? '· Lead' : ''}
                        </span>
                        <div className="flex items-center gap-3">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#1A1715] dark:text-[#F5F1EB]">
                            <input
                              type="checkbox"
                              checked={member.idVerified}
                              onChange={(e) =>
                                updateMemberField(idx, 'idVerified', e.target.checked)
                              }
                              className="h-4 w-4 rounded accent-[#3B6249]"
                            />
                            <span>ID OK</span>
                          </label>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#1A1715] dark:text-[#F5F1EB]">
                            <input
                              type="checkbox"
                              checked={member.checkedIn}
                              onChange={(e) =>
                                updateMemberField(idx, 'checkedIn', e.target.checked)
                              }
                              className="h-4 w-4 rounded accent-[#3B6249]"
                            />
                            <span>Present</span>
                          </label>
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(idx)}
                            aria-label={`Remove member ${idx + 1}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B5E53] hover:bg-[#A62626]/10 hover:text-[#A62626] dark:text-[#A89B8E] dark:hover:text-[#C94A4A]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div>
                          <label className={LABEL_CLASS}>Full Name</label>
                          <input
                            required={idx === 0}
                            maxLength={100}
                            value={member.name}
                            onChange={(e) => updateMemberField(idx, 'name', e.target.value)}
                            placeholder={`Member ${idx + 1} name`}
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Role</label>
                          <select
                            value={member.role || (idx === 0 ? 'Team Leader' : 'Member')}
                            onChange={(e) => updateMemberField(idx, 'role', e.target.value)}
                            className={INPUT_CLASS}
                          >
                            <option value="Team Leader">Team Leader</option>
                            <option value="Member">Member</option>
                            <option value="Hardware Lead">Hardware Lead</option>
                            <option value="Software Lead">Software Lead</option>
                            <option value="Presenter">Presenter</option>
                          </select>
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>USN / College ID</label>
                          <input
                            maxLength={40}
                            value={member.usn}
                            onChange={(e) => updateMemberField(idx, 'usn', e.target.value)}
                            placeholder="4PS23CS001"
                            className={`${INPUT_CLASS} font-mono-num`}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Phone</label>
                          <input
                            maxLength={32}
                            value={member.phone}
                            onChange={(e) => updateMemberField(idx, 'phone', e.target.value)}
                            placeholder="+91 98765 43210"
                            className={`${INPUT_CLASS} font-mono-num`}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Email</label>
                          <input
                            type="email"
                            maxLength={160}
                            value={member.email}
                            onChange={(e) => updateMemberField(idx, 'email', e.target.value)}
                            placeholder="student@college.edu"
                            className={INPUT_CLASS}
                          />
                        </div>
                        <div>
                          <label className={LABEL_CLASS}>Department</label>
                          <input
                            maxLength={120}
                            value={member.department}
                            onChange={(e) => updateMemberField(idx, 'department', e.target.value)}
                            placeholder="CSE / ECE / ISE"
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 2: Team Identity & Institution */}
              <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <h4 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                  2. Team Identity, Institution &amp; Primary Contact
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
                  <div>
                    <label className={LABEL_CLASS}>Primary Leader Name</label>
                    <input
                      required
                      maxLength={100}
                      value={form.leaderName}
                      onChange={(e) => updateField('leaderName', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Primary Leader Phone</label>
                    <input
                      maxLength={32}
                      value={form.leaderPhone}
                      onChange={(e) => updateField('leaderPhone', e.target.value)}
                      className={`${INPUT_CLASS} font-mono-num`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={LABEL_CLASS}>Primary Leader Email</label>
                    <input
                      type="email"
                      maxLength={160}
                      value={form.leaderEmail}
                      onChange={(e) => updateField('leaderEmail', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Project, Assignments & Desk Notes */}
              <div className="rounded-2xl border border-[rgba(26,23,21,0.1)] bg-white p-5 sm:p-6 dark:border-[rgba(245,241,235,0.1)] dark:bg-[#1E1A17]">
                <h4 className="font-display text-sm font-semibold text-[#1A1715] dark:text-[#F5F1EB]">
                  3. Project, Stage Slot, Volunteer &amp; Desk Remarks
                </h4>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={LABEL_CLASS}>Project Title</label>
                    <input
                      required
                      maxLength={180}
                      value={form.projectTitle}
                      onChange={(e) => updateField('projectTitle', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={LABEL_CLASS}>Project Abstract</label>
                    <textarea
                      rows={3}
                      maxLength={1200}
                      value={form.projectAbstract}
                      onChange={(e) => updateField('projectAbstract', e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Assigned Pitch Slot</label>
                    <input
                      list="reg-pitch-slot-options"
                      maxLength={32}
                      value={form.assignedPitchSlotId}
                      onChange={(e) => updateField('assignedPitchSlotId', e.target.value)}
                      placeholder="SLOT-01"
                      className={`${INPUT_CLASS} font-mono-num`}
                    />
                    <datalist id="reg-pitch-slot-options">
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
                      list="reg-volunteer-options"
                      maxLength={32}
                      value={form.assignedVolunteerId}
                      onChange={(e) => updateField('assignedVolunteerId', e.target.value)}
                      placeholder="IGN2-VOL-001"
                      className={`${INPUT_CLASS} font-mono-num`}
                    />
                    <datalist id="reg-volunteer-options">
                      {volunteers.map((v) => (
                        <option key={v.id} value={v.code || v.name}>
                          {v.name} {v.phone ? `· ${v.phone}` : ''}
                        </option>
                      ))}
                    </datalist>
                  </div>
                  <div className="sm:col-span-2">
                    <label className={LABEL_CLASS}>Registration Desk Notes</label>
                    <textarea
                      rows={2}
                      maxLength={600}
                      value={form.registrationNotes || ''}
                      onChange={(e) => updateField('registrationNotes', e.target.value)}
                      placeholder="Hardware kit brought, late member arrival note, dietary note..."
                      className={INPUT_CLASS}
                    />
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
                          Remove team?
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

                <div className="flex flex-wrap items-center justify-end gap-2">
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
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[rgba(26,23,21,0.16)] bg-white px-4 text-xs font-medium text-[#1A1715] transition-colors hover:bg-[#F3EFEA] disabled:opacity-60 dark:border-[rgba(245,241,235,0.16)] dark:bg-[#1E1A17] dark:text-[#F5F1EB] dark:hover:bg-[#27211D]"
                  >
                    <Save className="h-4 w-4" />
                    <span>{saving ? 'Saving...' : 'Save Details'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => creatingNew ? void persistTeam(true) : void handleConfirmCheckIn()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#231F1D] px-5 text-xs font-medium text-white transition-colors hover:bg-[#3A322E] disabled:opacity-60 dark:bg-[#F5F1EB] dark:text-[#161311] dark:hover:bg-[#E5DDD3]"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {form.checkedIn ? 'Save & Keep Final Check-In' : 'Save & Confirm Final Check-In'}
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
