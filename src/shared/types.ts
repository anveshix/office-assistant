export type Lang = 'hi' | 'en';
export type Role = 'admin' | 'officer' | 'clerk' | 'viewer';
export type Form =
  | 'letter' | 'do' | 'om' | 'order' | 'circular' | 'notice'
  | 'note' | 'endorsement' | 'minutes' | 'certificate' | 'external';
export type DocStatus = 'draft' | 'submitted' | 'returned' | 'approved' | 'dispatched' | 'cancelled';
export type Priority = 'normal' | 'urgent' | 'immediate';
export type InwardKind = 'general' | 'rti' | 'rti_appeal' | 'grievance' | 'court' | 'assembly' | 'vip' | 'audit';

export interface Bi { hi: string; en: string }

export interface DocBody {
  form: Form;
  lang: Lang;
  templateId?: string;
  /** Heading printed above orders, notices etc. Blank means the default of the form. */
  title: string;
  subject: string;
  refs: string[];
  to: string;
  salutation: string;
  /** A paragraph equal to TABLE_MARK is replaced by the table. */
  paras: string[];
  table: { head: string[]; rows: string[][] } | null;
  close: string;
  signName: string;
  signDesig: string;
  enclosures: string[];
  copyTo: string[];
  fields: Record<string, string>;
}

export interface Signatory { name: Bi; desig: Bi }
export interface Section { code: string; hi: string; en: string }

export interface OfficeSettings {
  govt: Bi;
  office: Bi;
  place: Bi;
  address: string;
  phone: string;
  email: string;
  salutation: Bi;
  signatories: Signatory[];
  sections: Section[];
  /** {seq} {section} {year} */
  letterFormat: string;
  fileFormat: string;
  yearBasis: 'calendar' | 'financial';
  /** Clerks may record an approval that the officer signed on paper. */
  physicalApproval: boolean;
  houseStyle: string;
}

export interface User { id: number; username: string; name: string; designation: string; role: Role; section: string; active: number }

export interface DocRow {
  id: number; status: DocStatus; form: Form; lang: Lang; subject: string; recipient: string; section: string;
  priority: Priority; confidential: number; file_id: number | null; file_no?: string | null;
  inward_id: number | null; diary?: string | null; body: DocBody; version: number;
  created_by: number; creator?: string; created_at: string; updated_at: string;
  approved_name: string | null; approved_date: string | null; approval_mode: 'online' | 'paper' | null; remark: string | null;
  year: string | null; seq: number | null; letter_no: string | null; dispatch_date: string | null;
  mode: string | null; tracking: string | null; postage: number; reply_due: string | null; replied_on: string | null;
}

export interface InwardRow {
  id: number; year: string; diary_no: number; received_date: string; kind: InwardKind; sender: string; sender_ref: string;
  sender_date: string; subject: string; mode: string; section: string; assigned_to: number | null; assignee?: string | null;
  priority: Priority; due_date: string | null; file_id: number | null; file_no?: string | null; confidential: number;
  in_reply_to: number | null; status: 'open' | 'disposed'; disposal: string | null; disposed_date: string | null; created_at: string;
}

export interface FileRow {
  id: number; year: string; seq: number; file_no: string; subject: string; section: string; index_head: string; keywords: string;
  retention: string; location: string; holder: string; held_since: string; status: 'open' | 'closed'; closed_date: string | null;
  review_date: string | null; opened_date: string;
}

/** One line of the history of a paper. */
export interface Entry { at: string; user_name: string; action: string; detail: string }
export interface Movement { id: number; from_holder: string; to_holder: string; remark: string; moved_date: string; by_name: string }
export interface Attachment { id: number; name: string; mime: string; size: number; label: string; created_at: string }

export const TABLE_MARK = '{{table}}';
