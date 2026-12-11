export type NavSection =
  | 'timeline'
  | 'teams'
  | 'team-details'
  | 'pitching'
  | 'coupons'
  | 'announcements'
  | 'people'
  | 'helpdesk'
  | 'reports';

export interface TeamDoc {
  id: string;
  teamId: string;
  registrationId: string;
  teamName: string;
  college: string;
  department: string;
  track: string;
  registrationStatus: 'Confirmed Finalist' | 'Verification Pending' | 'Check-In Required';
  checkedIn: boolean;
  projectTitle: string;
  projectAbstract: string;
  memberCount: number;
  leaderName: string;
  leaderEmail: string;
  leaderPhone: string;
  memberNames: string[];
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
  location: string;
  assignedTeamId: string;
  assignedTeamName: string;
  priority: boolean;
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
