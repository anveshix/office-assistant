import type { Bi, Form, InwardKind, OfficeSettings, Priority, Section } from './types.ts';

export const FORMS: Record<Form, Bi & { title?: Bi }> = {
  letter: { hi: 'सरकारी पत्र', en: 'Official letter' },
  do: { hi: 'अर्द्ध-सरकारी पत्र', en: 'D.O. letter' },
  om: { hi: 'कार्यालय ज्ञाप', en: 'Office memorandum', title: { hi: 'कार्यालय ज्ञाप', en: 'OFFICE MEMORANDUM' } },
  order: { hi: 'कार्यालय आदेश', en: 'Office order', title: { hi: 'कार्यालय आदेश', en: 'OFFICE ORDER' } },
  circular: { hi: 'परिपत्र', en: 'Circular', title: { hi: 'परिपत्र', en: 'CIRCULAR' } },
  notice: { hi: 'सूचना', en: 'Notice', title: { hi: 'सूचना', en: 'NOTICE' } },
  note: { hi: 'टिप्पणी (नोट-शीट)', en: 'Note sheet', title: { hi: 'टिप्पणी', en: 'NOTE' } },
  endorsement: { hi: 'पृष्ठांकन', en: 'Endorsement' },
  minutes: { hi: 'बैठक की कार्यवाही', en: 'Minutes of meeting', title: { hi: 'बैठक की कार्यवाही', en: 'MINUTES OF THE MEETING' } },
  certificate: { hi: 'प्रमाण पत्र', en: 'Certificate', title: { hi: 'प्रमाण पत्र', en: 'CERTIFICATE' } },
  external: { hi: 'सीधी निर्गत प्रविष्टि', en: 'Direct register entry' },
};

export const KINDS: Record<InwardKind, Bi & { days: number | null; basis: string }> = {
  general: { hi: 'सामान्य पत्र', en: 'General', days: null, basis: '' },
  rti: { hi: 'सूचना का अधिकार आवेदन', en: 'RTI application', days: 30, basis: 'RTI Act 2005, s. 7(1): 30 days, 48 hours where life or liberty is concerned (30 दिन, जीवन या स्वतंत्रता के विषय में 48 घंटे)' },
  rti_appeal: { hi: 'आर.टी.आई. प्रथम अपील', en: 'RTI first appeal', days: 30, basis: 'RTI Act 2005, s. 19(6): 30 days, at most 45 with recorded reasons (30 दिन, कारण सहित अधिकतम 45)' },
  grievance: { hi: 'जन शिकायत', en: 'Public grievance', days: 21, basis: 'DARPG guidelines, 23 Aug 2024 (CPGRAMS): 21 days. A State portal may set its own limit (21 दिन, राज्य पोर्टल की सीमा भिन्न हो सकती है)' },
  court: { hi: 'न्यायालय वाद', en: 'Court case', days: null, basis: 'Enter the date fixed by the court (न्यायालय द्वारा निर्धारित तिथि दें)' },
  assembly: { hi: 'विधानसभा / संसद प्रश्न', en: 'Assembly / Parliament question', days: null, basis: 'Enter the date given by the department (विभाग द्वारा दी गई तिथि दें)' },
  vip: { hi: 'जन-प्रतिनिधि का पत्र', en: 'MP / MLA reference', days: null, basis: 'Enter a due date (देय तिथि दें)' },
  audit: { hi: 'लेखापरीक्षा कंडिका', en: 'Audit para', days: null, basis: 'Enter the date given by the audit office (लेखापरीक्षा कार्यालय की तिथि दें)' },
};

export const PRIORITIES: Record<Priority, Bi> = {
  normal: { hi: 'सामान्य', en: 'Normal' },
  urgent: { hi: 'अत्यावश्यक', en: 'Urgent' },
  immediate: { hi: 'तत्काल', en: 'Immediate' },
};
export const MODES: Record<string, Bi> = {
  hand: { hi: 'हस्तगत', en: 'By hand' },
  dak: { hi: 'साधारण डाक', en: 'Ordinary post' },
  speed: { hi: 'स्पीड पोस्ट', en: 'Speed Post' },
  email: { hi: 'ई-मेल', en: 'E-mail' },
  portal: { hi: 'पोर्टल / ई-ऑफिस', en: 'Portal / e-Office' },
  messenger: { hi: 'विशेष दूत', en: 'Special messenger' },
};
export const ROLES: Record<string, Bi> = {
  admin: { hi: 'व्यवस्थापक', en: 'Administrator' },
  officer: { hi: 'पदाधिकारी', en: 'Officer (approves)' },
  clerk: { hi: 'लिपिक', en: 'Clerk' },
  viewer: { hi: 'केवल अवलोकन', en: 'View only' },
};
export const STATUSES: Record<string, Bi> = {
  draft: { hi: 'प्रारूप', en: 'Draft' },
  submitted: { hi: 'अनुमोदनार्थ', en: 'Awaiting approval' },
  returned: { hi: 'सुधार हेतु वापस', en: 'Returned' },
  approved: { hi: 'अनुमोदित', en: 'Approved' },
  dispatched: { hi: 'निर्गत', en: 'Dispatched' },
  cancelled: { hi: 'रद्द', en: 'Cancelled' },
};
/** Years until review once the file is closed. Null means it is never due for weeding. */
export const RETENTION: Record<string, Bi & { years: number | null }> = {
  A: { hi: 'स्थायी, डिजिटल प्रति आवश्यक', en: 'A: Permanent, keep a digital copy', years: null },
  B: { hi: 'स्थायी', en: 'B: Permanent', years: null },
  C10: { hi: '10 वर्ष', en: 'C: 10 years', years: 10 },
  C5: { hi: '5 वर्ष', en: 'C: 5 years', years: 5 },
  C3: { hi: '3 वर्ष', en: 'C: 3 years', years: 3 },
  C1: { hi: '1 वर्ष', en: 'C: 1 year', years: 1 },
};

const DEO_SECTIONS: Section[] = [
  { code: 'स्था०', hi: 'स्थापना', en: 'Establishment' },
  { code: 'शै०', hi: 'शैक्षणिक', en: 'Academic' },
  { code: 'लेखा', hi: 'लेखा एवं बजट', en: 'Accounts' },
  { code: 'यो०', hi: 'योजना', en: 'Schemes' },
  { code: 'मु०', hi: 'मुख्यमंत्री / जन शिकायत', en: 'Grievance' },
  { code: 'आर०टी०आई०', hi: 'सूचना का अधिकार', en: 'RTI' },
  { code: 'वि०', hi: 'विधि', en: 'Legal' },
  { code: 'सा०', hi: 'सामान्य', en: 'General' },
];
const DC_SECTIONS: Section[] = [
  { code: 'गो०', hi: 'गोपनीय', en: 'Confidential' },
  { code: 'स्था०', hi: 'स्थापना', en: 'Establishment' },
  { code: 'रा०', hi: 'राजस्व', en: 'Revenue' },
  { code: 'सा०', hi: 'सामान्य', en: 'General' },
  { code: 'वि०', hi: 'विकास', en: 'Development' },
  { code: 'नजा०', hi: 'नजारत', en: 'Nazarat' },
  { code: 'विधि', hi: 'विधि', en: 'Legal' },
  { code: 'शि०', hi: 'जन शिकायत', en: 'Grievance' },
  { code: 'आ०प्र०', hi: 'आपदा प्रबंधन', en: 'Disaster management' },
  { code: 'आर०टी०आई०', hi: 'सूचना का अधिकार', en: 'RTI' },
];

export const OFFICE_TYPES: Record<string, { label: Bi; office: Bi; desig: Bi; sections: Section[] }> = {
  deo: { label: { hi: 'जिला शिक्षा पदाधिकारी', en: 'District Education Officer' }, office: { hi: 'कार्यालय, जिला शिक्षा पदाधिकारी, {p}', en: 'Office of the District Education Officer, {p}' }, desig: { hi: 'जिला शिक्षा पदाधिकारी', en: 'District Education Officer' }, sections: DEO_SECTIONS },
  dse: { label: { hi: 'जिला शिक्षा अधीक्षक', en: 'District Superintendent of Education' }, office: { hi: 'कार्यालय, जिला शिक्षा अधीक्षक, {p}', en: 'Office of the District Superintendent of Education, {p}' }, desig: { hi: 'जिला शिक्षा अधीक्षक', en: 'District Superintendent of Education' }, sections: DEO_SECTIONS },
  dc: { label: { hi: 'उपायुक्त', en: 'Deputy Commissioner (DC)' }, office: { hi: 'कार्यालय, उपायुक्त, {p}', en: 'Office of the Deputy Commissioner, {p}' }, desig: { hi: 'उपायुक्त', en: 'Deputy Commissioner' }, sections: DC_SECTIONS },
  dm: { label: { hi: 'जिला पदाधिकारी / समाहर्ता', en: 'District Magistrate / Collector' }, office: { hi: 'कार्यालय, जिला पदाधिकारी, {p}', en: 'Office of the District Magistrate & Collector, {p}' }, desig: { hi: 'जिला पदाधिकारी', en: 'District Magistrate' }, sections: DC_SECTIONS },
  sdo: { label: { hi: 'अनुमंडल पदाधिकारी', en: 'Sub-Divisional Officer' }, office: { hi: 'कार्यालय, अनुमंडल पदाधिकारी, {p}', en: 'Office of the Sub-Divisional Officer, {p}' }, desig: { hi: 'अनुमंडल पदाधिकारी', en: 'Sub-Divisional Officer' }, sections: DC_SECTIONS },
  beeo: { label: { hi: 'प्रखंड शिक्षा प्रसार पदाधिकारी', en: 'Block Education Extension Officer' }, office: { hi: 'कार्यालय, प्रखंड शिक्षा प्रसार पदाधिकारी, {p}', en: 'Office of the Block Education Extension Officer, {p}' }, desig: { hi: 'प्रखंड शिक्षा प्रसार पदाधिकारी', en: 'Block Education Extension Officer' }, sections: DEO_SECTIONS },
};

export function presetSettings(type: string, state: Bi, place: Bi): OfficeSettings {
  const t = OFFICE_TYPES[type] || OFFICE_TYPES.deo;
  return {
    govt: state, place,
    office: { hi: t.office.hi.replace('{p}', place.hi), en: t.office.en.replace('{p}', place.en) },
    address: '', phone: '', email: '',
    salutation: { hi: 'महाशय,', en: 'Sir/Madam,' },
    signatories: [{ name: { hi: '', en: '' }, desig: { hi: `${t.desig.hi}, ${place.hi}`, en: `${t.desig.en}, ${place.en}` } }],
    sections: t.sections, letterFormat: '{seq}/{section}', fileFormat: '{section}-{seq}/{year}',
    yearBasis: 'calendar', physicalApproval: true, houseStyle: '',
  };
}

/** Hindi names of the actions written to the audit log. */
export const ACTIONS: Record<string, string> = {
  'backup downloaded': 'बैकअप लिया गया',
  'cancelled': 'रद्द',
  'direct dispatch entry': 'सीधे निर्गत प्रविष्टि',
  'dispatched': 'निर्गत',
  'disposed': 'निष्पादित',
  'draft created': 'प्रारूप बना',
  'draft deleted': 'प्रारूप हटाया',
  'edited during approval': 'अनुमोदन के समय संशोधन',
  'entry changed': 'प्रविष्टि संशोधित',
  'file closed': 'संचिका बंद',
  'file index changed': 'अनुक्रमणी संशोधित',
  'file opened': 'संचिका खोली',
  'file reopened': 'संचिका पुनः खोली',
  'format deleted': 'प्रारूप नमूना हटाया',
  'letter received': 'पत्र प्राप्त',
  'login': 'लॉग-इन',
  'login failed': 'लॉग-इन असफल',
  'next number set': 'अगली संख्या निर्धारित',
  'password changed': 'पासवर्ड बदला',
  'reopened': 'पुनः खोला',
  'reply received': 'उत्तर प्राप्त',
  'returned': 'वापस',
  'scan attached': 'स्कैन जोड़ा',
  'scan removed': 'स्कैन हटाया',
  'sent for approval': 'अनुमोदन हेतु भेजा',
  'settings changed': 'सेटिंग बदली',
  'setup': 'सेटअप',
  'user changed': 'उपयोगकर्ता संशोधित',
  'user created': 'उपयोगकर्ता जोड़ा',
  'paper approval recorded': 'कागजी अनुमोदन दर्ज',
  'approved': 'अनुमोदित',
};
export const actionName = (a: string) => (ACTIONS[a] ? `${a[0].toUpperCase()}${a.slice(1)} (${ACTIONS[a]})` : a);
