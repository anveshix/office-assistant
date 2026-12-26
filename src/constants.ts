import { FileTypeConfig } from './types';

export const CLERK_DESKS = {
  establishment: {
    id: 'establishment',
    name: 'Establishment Desk (स्थापना प्रभाग)',
    icon: '👥',
    roles: 'Staff transfers, leaves, pension cases, service book verification, disciplinary files, and medical bills.'
  },
  academic: {
    id: 'academic',
    name: 'Academic Desk (शैक्षणिक प्रभाग)',
    icon: '📚',
    roles: 'Board exams, school recognition/recognition NOC, textbook indents, student admissions, and curriculum compliance.'
  },
  finance: {
    id: 'finance',
    name: 'Accounts & Finance (वित्त एवं लेखा)',
    icon: '💰',
    roles: 'Budget proposals, AC/DC bills, RTE private school refunds, salary bill approvals, audit paras, and utilization certificates.'
  },
  schemes: {
    id: 'schemes',
    name: 'Schemes & Welfare (योजना प्रभाग)',
    icon: '🎁',
    roles: 'e-Kalyan scholarships, Midday Meal (MDM) operations, sports equipment procurement, and bicycle distributions.'
  },
  monitoring: {
    id: 'monitoring',
    name: 'Monitoring & Inspection (निरीक्षण)',
    icon: '🔍',
    roles: 'School inspection reports, show-cause compliance tracking, CWSN special needs support, and quality reviews.'
  },
  registry: {
    id: 'registry',
    name: 'Dispatch & Registry (प्रेषण प्रभाग)',
    icon: '📨',
    roles: 'Inward mail registry, outward letter tracking, file movement logging, and postage records.'
  },
  data: {
    id: 'data',
    name: 'Data & MIS Desk (एमआईएस प्रभाग)',
    icon: '📊',
    roles: 'UDISE+ compliance, e-Vidya Vahini profile edits, school statistics compilation, and data correction files.'
  },
  it: {
    id: 'it',
    name: 'IT & Digital (तकनीकी प्रभाग)',
    icon: '💻',
    roles: 'Portal logins, website updates, bulk emails, SMS notification broadcasts, and software troubleshooting.'
  },
  grievance: {
    id: 'grievance',
    name: 'Grievance & RTI (शिकायत निवारण)',
    icon: '⚖️',
    roles: 'Public complaints, Right to Information (RTI) responses, legal advisories, and court case updates.'
  },
  general: {
    id: 'general',
    name: 'General Administration (सामान्य)',
    icon: '🏢',
    roles: 'Meeting minutes, generic letters, office orders, general circulars, guidelines, and official requests.'
  }
};

export const FILE_TYPES: Record<string, FileTypeConfig> = {
  // Establishment Desk
  teacher_transfer: {
    id: 'teacher_transfer',
    name: 'शिक्षक स्थानांतरण (Teacher Transfer)',
    icon: '👨‍🏫',
    fields: ['Teacher Name', 'Current School Code', 'Target School Code', 'Subject', 'Reason', 'Distance'],
    priority: 'high',
    avgTime: '45-60 min',
    department: 'Education',
    documentCategory: 'note_sheet',
    clerkDesk: 'establishment'
  },
  staff_leave: {
    id: 'staff_leave',
    name: 'कर्मचारी अवकाश (Staff Leave)',
    icon: '🗓️',
    fields: ['Employee Name', 'Leave Type', 'From Date', 'To Date', 'Reason', 'Substitute'],
    priority: 'low',
    avgTime: '15-20 min',
    department: 'Personnel',
    documentCategory: 'note_sheet',
    clerkDesk: 'establishment'
  },
  pension_gratuity: {
    id: 'pension_gratuity',
    name: 'पेंशन एवं उपदान स्वीकृति (Pension & Gratuity)',
    icon: '👴',
    fields: ['Employee Name & Designation', 'Retirement Date', 'Service Book Number', 'Calculated Gratuity', 'Commutation Requested', 'Nominee Details'],
    priority: 'high',
    avgTime: '60-90 min',
    department: 'Personnel / Establishment',
    documentCategory: 'note_sheet',
    clerkDesk: 'establishment'
  },
  suspension_order: {
    id: 'suspension_order',
    name: 'निलंबन एवं विभागीय जांच (Suspension & Inquiry Order)',
    icon: '🚫',
    fields: ['Employee Name & Post', 'Violation Details', 'Rules Applied (e.g. CCS Rules)', 'Inquiry Officer Appointed', 'Subsistence Allowance rate'],
    priority: 'urgent',
    avgTime: '45-60 min',
    department: 'Establishment / Vigilance',
    documentCategory: 'letter',
    clerkDesk: 'establishment'
  },
  medical_reimbursement: {
    id: 'medical_reimbursement',
    name: 'चिकित्सा प्रतिपूर्ति विपत्र (Medical Reimbursement)',
    icon: '🏥',
    fields: ['Claimant Name & Designation', 'Patient Relationship', 'Hospital Name & Referral Details', 'Treatment Period', 'Total Claimed Amount', 'Admissible Bill Amount'],
    priority: 'medium',
    avgTime: '30-45 min',
    department: 'Establishment',
    documentCategory: 'note_sheet',
    clerkDesk: 'establishment'
  },

  // Academic Desk
  textbook_indent: {
    id: 'textbook_indent',
    name: 'पाठ्यपुस्तक मांग (Textbook Indent)',
    icon: '📚',
    fields: ['School Code', 'Class', 'Subject', 'Quantity Required', 'Current Stock', 'Delivery Date'],
    priority: 'high',
    avgTime: '30-45 min',
    department: 'Academic',
    documentCategory: 'note_sheet',
    clerkDesk: 'academic'
  },
  board_centre: {
    id: 'board_centre',
    name: 'बोर्ड परीक्षा केंद्र निर्धारण (Board Exam Centre)',
    icon: '🏫',
    fields: ['Proposed School Name & Code', 'Infrastructure Check (Benches, CCTV, Toilets)', 'Enrollment Capacity', 'Centre Superintendent Name', 'Proposed Budget'],
    priority: 'high',
    avgTime: '45-60 min',
    department: 'Academic',
    documentCategory: 'note_sheet',
    clerkDesk: 'academic'
  },
  school_noc: {
    id: 'school_noc',
    name: 'विद्यालय अनापत्ति प्रमाण पत्र (School Recognition NOC)',
    icon: '📜',
    fields: ['School Name & Trust', 'Affiliation Board Type (CBSE/ICSE/State)', 'Land Deeds Status', 'Fire Safety Certificate Date', 'NOC Granted Period'],
    priority: 'high',
    avgTime: '60-90 min',
    department: 'Academic',
    documentCategory: 'letter',
    clerkDesk: 'academic'
  },

  // Finance & Accounts Desk
  budget_proposal: {
    id: 'budget_proposal',
    name: 'बजट प्रस्ताव (Budget Proposal)',
    icon: '💰',
    fields: ['Scheme Name', 'Head of Account', 'Amount Requested', 'Justification', 'Timeline'],
    priority: 'high',
    avgTime: '90-120 min',
    department: 'Finance',
    documentCategory: 'note_sheet',
    clerkDesk: 'finance'
  },
  ac_bill: {
    id: 'ac_bill',
    name: 'संवितरण एवं व्यय विपत्र (Abstract Contingency / AC Bill)',
    icon: '💸',
    fields: ['Drawing and Disbursing Officer (DDO) Code', 'Bill Number & Date', 'Treasury Name', 'Head of Account', 'Advance Amount', 'Purpose of Advance'],
    priority: 'high',
    avgTime: '45-60 min',
    department: 'Accounts',
    documentCategory: 'note_sheet',
    clerkDesk: 'finance'
  },
  rte_refund: {
    id: 'rte_refund',
    name: 'RTE निजी स्कूल प्रतिपूर्ति (RTE School Reimbursement)',
    icon: '🪙',
    fields: ['Private School Name & Code', 'Number of RTE Admitted Students', 'Per-Student Reimbursement Rate', 'Total Claimed Amount', 'Audit & Verification Status'],
    priority: 'high',
    avgTime: '60-90 min',
    department: 'Finance / Planning',
    documentCategory: 'note_sheet',
    clerkDesk: 'finance'
  },
  infrastructure_approval: {
    id: 'infrastructure_approval',
    name: 'अवसंरचना स्वीकृति (Infrastructure Approval)',
    icon: '🧱',
    fields: ['School Code', 'Work Type', 'Estimated Cost', 'Contractor Details', 'Timeline'],
    priority: 'high',
    avgTime: '60-90 min',
    department: 'Civil Works',
    documentCategory: 'note_sheet',
    clerkDesk: 'finance'
  },

  // Schemes Desk
  scholarship: {
    id: 'scholarship',
    name: 'छात्रवृत्ति (Scholarship - e-Kalyan)',
    icon: '🎓',
    fields: ['Student Name', 'Aadhaar', 'Class', 'Category', 'Bank Details', 'Amount'],
    priority: 'high',
    avgTime: '30-45 min',
    department: 'Welfare',
    documentCategory: 'note_sheet',
    clerkDesk: 'schemes'
  },
  mdm_report: {
    id: 'mdm_report',
    name: 'मध्याह्न भोजन रिपोर्ट (MDM Report)',
    icon: '🍽️',
    fields: ['School Code', 'Month', 'Students Fed', 'Menu Compliance', 'Quality Check', 'Budget Utilization'],
    priority: 'medium',
    avgTime: '45-60 min',
    department: 'MDM',
    documentCategory: 'note_sheet',
    clerkDesk: 'schemes'
  },
  midday_meal_allotment: {
    id: 'midday_meal_allotment',
    name: 'MDM खाद्यान्न आवंटन (MDM Foodgrain Allotment)',
    icon: '🌾',
    fields: ['Block Name', 'Alloted Month', 'Total Rice Required (Quintals)', 'Authorized Dealer Details', 'Lifting Deadline'],
    priority: 'high',
    avgTime: '30-45 min',
    department: 'MDM Scheme',
    documentCategory: 'letter',
    clerkDesk: 'schemes'
  },
  sport_goods_procure: {
    id: 'sport_goods_procure',
    name: 'खेल सामग्री क्रय अनुमोदन (Sports Procurement)',
    icon: '⚽',
    fields: ['School Name & Code', 'Assigned Grant Amount', 'Approved Vendors list', 'Procured Items Checklist', 'SMC Resolution Attached (Yes/No)'],
    priority: 'medium',
    avgTime: '30-45 min',
    department: 'Welfare / Physical Education',
    documentCategory: 'note_sheet',
    clerkDesk: 'schemes'
  },

  // Monitoring & Inspection Desk
  inspection_report: {
    id: 'inspection_report',
    name: 'निरीक्षण रिपोर्ट (Inspection Report)',
    icon: '🔍',
    fields: ['School Code', 'Inspector Name', 'Date', 'Observations', 'Compliance Status', 'Recommendations'],
    priority: 'medium',
    avgTime: '60-75 min',
    department: 'Monitoring',
    documentCategory: 'note_sheet',
    clerkDesk: 'monitoring'
  },
  show_cause: {
    id: 'show_cause',
    name: 'स्पष्टीकरण (Show Cause Notice)',
    icon: '⚖️',
    fields: ['Target Official/Teacher', 'Reason/Violation', 'Incident Date', 'Response Deadline', 'Issuing Authority'],
    priority: 'urgent',
    avgTime: '30-45 min',
    department: 'Education',
    documentCategory: 'letter',
    clerkDesk: 'monitoring'
  },
  cwsn_approval: {
    id: 'cwsn_approval',
    name: 'CWSN अनुमोदन (Special Needs Approval)',
    icon: '♿',
    fields: ['Student Name', 'Disability Type', 'School Code', 'Required Support', 'Budget'],
    priority: 'urgent',
    avgTime: '60-90 min',
    department: 'Inclusive Education',
    documentCategory: 'note_sheet',
    clerkDesk: 'monitoring'
  },

  // Registry & Dispatch Desk
  dispatch_register: {
    id: 'dispatch_register',
    name: 'प्रेषण पंजी प्रविष्टि (Outward Letter Registry)',
    icon: '📤',
    fields: ['Outward Letter Number', 'Dispatch Date', 'Recipient Address', 'Mode of Dispatch (Speed Post/Hand)', 'Postage Stamp Value'],
    priority: 'medium',
    avgTime: '15-20 min',
    department: 'Registry',
    documentCategory: 'note_sheet',
    clerkDesk: 'registry'
  },
  inward_received: {
    id: 'inward_received',
    name: 'आवक डाक पंजी प्रविष्टि (Inward Letter Registry)',
    icon: '📥',
    fields: ['Inward Diary Number', 'Received Date', 'Sender Details (Dept/Name)', 'Subject of Letter', 'Assigned Section/Desk'],
    priority: 'medium',
    avgTime: '15-20 min',
    department: 'Registry',
    documentCategory: 'note_sheet',
    clerkDesk: 'registry'
  },

  // Data & MIS Desk
  samagra_report: {
    id: 'samagra_report',
    name: 'समग्र शिक्षा रिपोर्ट (Samagra Report)',
    icon: '📊',
    fields: ['School Code', 'Enrollment Data', 'Infrastructure Status', 'Teacher Strength', 'Month'],
    priority: 'medium',
    avgTime: '90-120 min',
    department: 'Planning',
    documentCategory: 'note_sheet',
    clerkDesk: 'data'
  },
  nep_vocational: {
    id: 'nep_vocational',
    name: 'NEP व्यावसायिक रिपोर्ट (NEP Vocational)',
    icon: '🔧',
    fields: ['School Code', 'Course Name', 'Students Enrolled', 'Equipment Status', 'Industry Partnership'],
    priority: 'medium',
    avgTime: '45-60 min',
    department: 'Vocational Education',
    documentCategory: 'note_sheet',
    clerkDesk: 'data'
  },
  data_correction: {
    id: 'data_correction',
    name: 'डाटा संशोधन (Data Correction - e-Vidya Vahini)',
    icon: '✏️',
    fields: ['Student/Teacher ID', 'Field to Correct', 'Current Value', 'Corrected Value', 'Proof Attached', 'Reason'],
    priority: 'medium',
    avgTime: '20-30 min',
    department: 'Data Management',
    documentCategory: 'note_sheet',
    clerkDesk: 'data'
  },
  udise_rectification: {
    id: 'udise_rectification',
    name: 'UDISE+ विसंगति सुधार निर्देश (UDISE+ Data Rectification)',
    icon: '📈',
    fields: ['School Name & Code', 'Discrepancy Description', 'UDISE+ Report Year', 'Rectification Deadline', 'Compliance Requirements'],
    priority: 'high',
    avgTime: '30-45 min',
    department: 'MIS Division',
    documentCategory: 'letter',
    clerkDesk: 'data'
  },

  // IT & Systems Desk
  portal_issue: {
    id: 'portal_issue',
    name: 'पोर्टल लॉगिन समस्या (Portal Login Recovery Note)',
    icon: '🔐',
    fields: ['Affected Institution Name & Code', 'Portal Name (e.g. Shala Darpan / e-Vidya)', 'Error Message / Issue', 'IP Address / Device used', 'Technical Contact'],
    priority: 'medium',
    avgTime: '20-30 min',
    department: 'IT Support',
    documentCategory: 'note_sheet',
    clerkDesk: 'it'
  },
  email_broadcast: {
    id: 'email_broadcast',
    name: 'सामूहिक ईमेल सूचना (Bulk Notification Circular)',
    icon: '📧',
    fields: ['Recipient List Category (e.g. All HMs)', 'Subject', 'Information Content', 'Web links / Attachments', 'IT Desk Contact'],
    priority: 'medium',
    avgTime: '15-20 min',
    department: 'IT Division',
    documentCategory: 'letter',
    clerkDesk: 'it'
  },

  // Grievance & RTI Desk
  grievance: {
    id: 'grievance',
    name: 'शिकायत निवारण (Grievance Redressal)',
    icon: '⚠️',
    fields: ['Complainant Name', 'Contact', 'Subject', 'Details', 'Expected Resolution', 'Urgency'],
    priority: 'urgent',
    avgTime: '45-60 min',
    department: 'Public Grievance',
    documentCategory: 'note_sheet',
    clerkDesk: 'grievance'
  },
  rti_reply: {
    id: 'rti_reply',
    name: 'सूचना का अधिकार (RTI) उत्तर मसौदा (RTI Response)',
    icon: '⚖️',
    fields: ['RTI Applicant Name & Address', 'RTI Registration Number & Date', 'Information Points Requested', 'Information Provided (Point-wise)', 'First Appellate Authority Designation'],
    priority: 'urgent',
    avgTime: '45-60 min',
    department: 'RTI Cell',
    documentCategory: 'letter',
    clerkDesk: 'grievance'
  },

  // General Admin Desk
  meeting_note: {
    id: 'meeting_note',
    name: 'बैठक कार्यवृत्त (Meeting Minutes)',
    icon: '📝',
    fields: ['Meeting Date', 'Attendees', 'Agenda', 'Decisions', 'Action Points', 'Next Meeting'],
    priority: 'medium',
    avgTime: '30-45 min',
    department: 'Administration',
    documentCategory: 'note_sheet',
    clerkDesk: 'general'
  },
  circular_draft: {
    id: 'circular_draft',
    name: 'परिपत्र मसौदा (Circular Draft)',
    icon: '📢',
    fields: ['Subject', 'Issuing Authority', 'Target Audience', 'Content', 'Effective Date', 'Reference'],
    priority: 'medium',
    avgTime: '60-90 min',
    department: 'Administration',
    documentCategory: 'note_sheet',
    clerkDesk: 'general'
  },
  departmental_letter: {
    id: 'departmental_letter',
    name: 'विभागीय पत्र (Departmental Letter)',
    icon: '✉️',
    fields: ['To Authority/Department', 'Subject', 'Reference', 'Letter Content', 'From Authority', 'Copy To (प्रतिलिपि)'],
    priority: 'high',
    avgTime: '45-60 min',
    department: 'General Administration',
    documentCategory: 'letter',
    clerkDesk: 'general'
  },
  order_deo: {
    id: 'order_deo',
    name: 'आदेश (Order) - DEO/DPO/BEEO',
    icon: '📜',
    fields: ['Issuing Authority', 'Target Subordinates', 'Subject', 'Order Details', 'Compliance Deadline'],
    priority: 'high',
    avgTime: '30-45 min',
    department: 'Education',
    documentCategory: 'letter',
    clerkDesk: 'general'
  },
  instruction: {
    id: 'instruction',
    name: 'निर्देश (Instruction/Direction)',
    icon: '🎯',
    fields: ['Target Audience (e.g., BEEO/HM)', 'Subject', 'Instructions', 'Implementation Date'],
    priority: 'medium',
    avgTime: '30-45 min',
    department: 'Education',
    documentCategory: 'letter',
    clerkDesk: 'general'
  },
  guidance: {
    id: 'guidance',
    name: 'मार्गदर्शन (Guidance/Advisory)',
    icon: '💡',
    fields: ['Target Audience', 'Topic', 'Guidelines', 'Reference Policy (if any)'],
    priority: 'medium',
    avgTime: '45-60 min',
    department: 'Education',
    documentCategory: 'letter',
    clerkDesk: 'general'
  },
  request: {
    id: 'request',
    name: 'आग्रह/अनुरोध (Request Letter)',
    icon: '🙏',
    fields: ['To Authority', 'Subject', 'Request Details', 'Justification', 'From Authority'],
    priority: 'medium',
    avgTime: '30-45 min',
    department: 'Education',
    documentCategory: 'letter',
    clerkDesk: 'general'
  }
};
