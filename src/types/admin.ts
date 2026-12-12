export type NavSection =
  | 'overview'
  | 'timeline'
  | 'registration'
  | 'teams'
  | 'assigned-volunteers'
  | 'pitching'
  | 'coupons'
  | 'announcements'
  | 'people'
  | 'reports'
  | 'logout';

export interface TeamMemberDetail {
  name: string;
  role: string;
  usn: string;
  email: string;
  phone: string;
  department: string;
  college: string;
  idVerified: boolean;
  checkedIn: boolean;
}

export interface TeamDoc {
  id: string;
  teamId: string;
  profileSlug?: string;
  registrationId: string;
  teamName: string;
  college: string;
  department: string;
  track: string;
  registrationStatus: 'Confirmed Finalist' | 'Verification Pending' | 'Check-In Required';
  checkedIn: boolean;
  checkedInAt?: string;
  idCardsVerified?: boolean;
  kitIssued?: boolean;
  couponsIssued?: boolean;
  registrationNotes?: string;
  projectTitle: string;
  projectAbstract: string;
  memberCount: number;
  leaderName: string;
  leaderEmail: string;
  leaderPhone: string;
  memberNames: string[];
  memberDetails?: TeamMemberDetail[];
  assignedPitchSlotId: string;
  assignedVolunteerId: string;
}

export interface TimelineDoc {
  id: string;
  phaseNumber: string;
  timeLabel: string;
  relativeWindow: string;
  duration: string;
  title: string;
  category: 'Registration' | 'Ceremony' | 'Technical' | 'Competition' | 'Break' | 'Finale';
  venue: string;
  description: string;
  highlights: string[];
  status: 'Completed' | 'Live' | 'Upcoming';
  sortOrder: number;
}

export interface PitchingSlotDoc {
  id: string;
  sequenceNumber: number;
  slotCode: string;
  teamLabel: string;
  teamId: string;
  reportingTime: string;
  presentationDuration: string;
  qaDuration: string;
  venue: string;
  stageWing: string;
  status: 'Previous' | 'Assigned' | 'Upcoming' | 'Scheduled';
}

export interface FoodCouponDoc {
  id: string;
  couponCode: string;
  participantId: string;
  participantName: string;
  teamId: string;
  teamName: string;
  mealCategory: string;
  availabilityWindow: string;
  counterLocation: string;
  dietaryNote: string;
  dietType: 'Veg' | 'Non-Veg';
  status: 'Available' | 'Redeemed';
  redeemedAt: string;
}

export interface AnnouncementDoc {
  id: string;
  title: string;
  category: 'Schedule' | 'Pitching' | 'Instructions' | 'Reminder';
  timestampLabel: string;
  priority: 'Pinned' | 'Update' | 'Notice';
  author: string;
  body: string;
  actionNote: string;
}

export interface DirectoryPersonDoc {
  id: string;
  directoryType: 'Judge' | 'Volunteer' | 'Organiser';
  code: string;
  name: string;
  roleTitle: string;
  group: string;
  category: string;
  department: string;
  college: string;
  phone: string;
  email: string;
  linkedin?: string;
  location: string;
  assignedTeamId: string;
  assignedTeamName: string;
  priority: boolean;
  usnOrId?: string;
  shiftWindow?: string;
  notes?: string;
}

export interface HelpDeskDoc {
  id: string;
  itemType: 'Contact' | 'FAQ';
  category: string;
  title: string;
  detail: string;
  phone: string;
  email: string;
  location: string;
  availability: string;
  priority: boolean;
}

export interface EventConfigDoc {
  eventName: string;
  subtitle: string;
  tagline: string;
  eventDateISO: string;
  eventDateDisplay: string;
  venueDisplay: string;
  institutionName: string;
  departmentName: string;
  organizerEmail: string;
  organizerPhone: string;
  totalFinalistTeams: number;
  seeded: boolean;
}

export interface AuditLogDoc {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  module: string;
  action: string;
  target: string;
  summary: string;
  createdAtLabel: string;
}

export function truncateStr(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64);
  return cleaned.length > 0 ? cleaned : `doc-${Date.now()}`;
}

/**
 * Returns structured member details for any team, gracefully hydrating
 * legacy/imported teams that only populated memberNames + leader fields.
 */
export function getTeamMemberDetails(team: TeamDoc): TeamMemberDetail[] {
  if (Array.isArray(team.memberDetails) && team.memberDetails.length > 0) {
    return team.memberDetails;
  }

  const names =
    team.memberNames && team.memberNames.length > 0
      ? team.memberNames
      : team.leaderName
        ? [team.leaderName]
        : [];

  return names.map((name, idx) => {
    const isLeader =
      idx === 0 ||
      (Boolean(team.leaderName) &&
        name.trim().toLowerCase() === team.leaderName.trim().toLowerCase());
    return {
      name,
      role: isLeader ? 'Team Leader' : 'Member',
      usn: '',
      email: isLeader ? team.leaderEmail || '' : '',
      phone: isLeader ? team.leaderPhone || '' : '',
      department: team.department || '',
      college: team.college || '',
      idVerified: Boolean(team.idCardsVerified || team.checkedIn),
      checkedIn: Boolean(team.checkedIn),
    };
  });
}
