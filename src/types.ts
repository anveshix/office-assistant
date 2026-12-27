export interface LearnedFormat {
  id: string;
  name: string;
  structureContext: string;
  createdAt: string;
}

export interface UserProfile {
  name: string;
  office: string;
  role: string;
}

export interface FileTypeConfig {
  id: string;
  name: string;
  icon: string;
  fields: string[];
  priority: 'low' | 'medium' | 'high' | 'urgent';
  avgTime: string;
  department: string;
  documentCategory: 'note_sheet' | 'letter';
  clerkDesk?: string;
}

export interface AssociatedLetter {
  recipient: string;
  subject: string;
  content: {
    hindi: string;
    english: string;
  };
  copyTo: string[];
}

export type DocumentParts = Partial<Record<'title' | 'recipient' | 'subject' | 'reference' | 'enclosures' | 'copyTo', string>>;

export interface GeneratedNoteSheet {
  fileNumber: string;
  date: string;
  subject: string;
  documentCategory: 'note_sheet' | 'letter';
  noteSheet?: {
    hindi: string;
    english: string;
  };
  letterContent?: {
    hindi: string;
    english: string;
  };
  /** Printed parts around the body. Absent on files saved before Letter Studio. */
  parts?: Record<'hi' | 'en', DocumentParts>;
  /** Pages actually returned by search grounding. */
  policySources?: { title: string; uri: string }[];
  associatedLetters?: AssociatedLetter[];
  routing: string[];
  timeline: string;
  urgency: string;
  requiredDocuments: string[];
  policyReferences?: string[];
  actionPoints: string[];
  estimatedSavings: string;
  signatureBlock?: {
    name: string;
    designation: string;
    digitalSignaturePlaceholder: boolean;
  };
  smartSuggestions?: string[];
}

export interface SavedFile extends GeneratedNoteSheet {
  id: number;
  type: string;
  typeName: string;
  icon: string;
  department: string;
  createdAt: string;
  createdBy: string;
  status: 'draft' | 'pending' | 'completed';
  priority: string;
  inputMode: string;
  originalInput: string;
  savedAt?: string;
  updatedAt?: string;
}
