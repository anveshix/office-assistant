export interface Desk { id: string; hi: string; en: string; rules: string[]; tips: string[]; phrases: string[] }

export const DESK_GUIDE: Desk[] = [
  {
    "id": "establishment",
    "hi": "स्थापना प्रभाग",
    "en": "Establishment & Service Affairs Desk",
    "rules": [
      "State Teachers Transfer & Posting Policy Rules",
      "State Government Servants' Conduct Rules (CCS rules for Central staff)",
      "State Classification, Control and Appeal (CCA) Rules",
      "State Pension Code & General Provident Fund (GPF) Rules",
      "Medical Attendance Rules & CS(MA) Rules"
    ],
    "tips": [
      "Always cite employee Treasury ID, PRAN/GPF account number, and Service Book verification folio.",
      "For transfer files, explicitly mention medical grounds, spousal posting rules, or administrative necessity.",
      "For disciplinary files, specify the charges, the inquiry officer and the State rule for subsistence allowance."
    ],
    "phrases": [
      "कर्मचारी की सेवापुस्तिका के सत्यापनोपरांत अर्हता सेवा वर्ष... पाई गई।",
      "On verification of the Service Book, the qualifying service is confirmed as... years."
    ]
  },
  {
    "id": "academic",
    "hi": "शैक्षणिक प्रभाग",
    "en": "Academic & School Recognition Desk",
    "rules": [
      "Right to Education (RTE) Act 2009 Section 18 & Rules",
      "State school recognition rules",
      "Board Examination Centre Rules",
      "National Education Policy (NEP) Curriculum Guidelines"
    ],
    "tips": [
      "For School Recognition NOC, verify Fire Safety Certificate validity, Land Deeds/Lease, and Building Safety Certificate.",
      "For Exam Centre files, check seating capacity, boundary wall, CCTV coverage, and distance from nearest police station for paper custody."
    ],
    "phrases": [
      "विद्यालय द्वारा समर्पित भवन सुरक्षा एवं अग्निशमन प्रमाण पत्र वैध पाया गया।",
      "आरटीई अधिनियम की धारा 18 के तहत मानक एवं मानदंडों की पूर्ति किए जाने के उपरांत प्रस्वीकृति निर्गत की जाती है।",
      "The Building Safety and Fire Safety Certificates submitted by the institution were found valid.",
      "Recognition is granted under Section 18 of the RTE Act 2009 upon fulfilling prescribed infrastructure norms."
    ]
  },
  {
    "id": "finance",
    "hi": "वित्त एवं लेखा प्रभाग",
    "en": "Finance, Budget & Audit Desk",
    "rules": [
      "Financial Delegation Rules & Treasury Code",
      "General Financial Rules (GFR) - Procurement & Bidding Rules",
      "RTE Section 12(1)(c) Private School Reimbursement Norms",
      "Abstract Contingency (AC) & Detailed Contingency (DC) Bill Rules"
    ],
    "tips": [
      "Quote the full head of account exactly as in the allotment order.",
      "For AC bills, state the DC bill due date fixed by the State treasury rules.",
      "For RTE reimbursements, cross-verify attendance registers and per-child cost calculations."
    ],
    "phrases": [
      "उक्त व्यय शीर्ष [बजट शीर्ष] के तहत वर्तमान वित्तीय वर्ष के स्वीकृत बजट प्रावधान में से किया जाएगा।",
      "सक्षम प्राधिकारी के वित्तीय शक्तियों के प्रत्यायोजन नियम के तहत स्वीकृति प्रदान की जाती है।",
      "The expenditure shall be debitable to Budget Head [Head of account] for the current financial year.",
      "Sanction is accorded in exercise of powers delegated under Delegation of Financial Powers Rules."
    ]
  },
  {
    "id": "schemes",
    "hi": "योजना एवं कल्याण प्रभाग",
    "en": "Government Schemes & Welfare Desk",
    "rules": [
      "PM-POSHAN / Midday Meal Scheme Rules & Nutrition Norms",
      "e-Kalyan Post-Matric & Pre-Matric Scholarship Guidelines",
      "State Free Bicycle & Dress Distribution Direct Benefit Transfer (DBT) Guidelines",
      "SMC Sports Grant Procurement Regulations"
    ],
    "tips": [
      "MDM notes must specify foodgrain (Rice/Wheat in Quintals) and conversion cost rate per student per day.",
      "Scholarship DBT notes must mandate Aadhaar Seeded Bank Account verification to prevent failed transactions."
    ],
    "phrases": [
      "मध्याह्न भोजन योजनांतर्गत प्राथमिक स्तर हेतु परिवर्तन लागत ₹... तथा उच्च प्राथमिक हेतु ₹... प्रति छात्र स्वीकृत है।",
      "डीबीटी के माध्यम से राशि सीधे छात्र/अभिभावक के आधार लिंक बैंक खाते में हस्तांतरित की जाएगी।",
      "Under PM-POSHAN, conversion cost at ₹... per child per day for Primary and ₹... for Upper Primary is sanctioned.",
      "Funds shall be remitted directly to Aadhaar-seeded bank accounts via Direct Benefit Transfer (DBT)."
    ]
  },
  {
    "id": "monitoring",
    "hi": "निरीक्षण एवं अनुश्रवण",
    "en": "Inspection & Compliance Desk",
    "rules": [
      "District Educational Inspection Manual & Quality Framework",
      "Show Cause Notice & Disciplinary Procedure Rules",
      "CWSN Inclusive Education Guidelines & Assistive Technology Procurement"
    ],
    "tips": [
      "Inspection reports must include school UDISE code, total student strength vs present, teacher attendance, and MDM taste test log.",
      "Show cause notices must give a clear, fair time to reply and state what follows if there is no reply."
    ],
    "phrases": []
  },
  {
    "id": "registry",
    "hi": "प्रेषण एवं आवक प्रभाग",
    "en": "Inward & Outward Dispatch Registry Desk",
    "rules": [
      "Manual of Office Procedure (MOP) - Receipt and Issue Rules",
      "Postal Stamps Audit Regulations & Register Maintenance",
      "e-Office File Movement Tracking Protocol"
    ],
    "tips": [
      "Every inward document must receive a unique Diary Number, Date, Source Department, and Assigned Dealing Desk.",
      "Outward letters must record postal stamp value and speed post tracking IDs."
    ],
    "phrases": [
      "प्राप्त आवक डाक को अविलंब संबंधित प्रभाग (स्थापना/वित्त) के निष्पादन हेतु प्रेषित किया जाता है।",
      "निर्गत पत्र संख्या... का प्रेषण स्पीड पोस्ट द्वारा किया गया।",
      "The inward letter is docketed and forwarded to the dealing desk (Establishment/Finance) for swift action.",
      "Outward letter No... dispatched via Speed Post / Hand Delivery under acknowledgment."
    ]
  },
  {
    "id": "data",
    "hi": "एमआईएस एवं डाटा प्रभाग",
    "en": "UDISE+ & Data Management Desk",
    "rules": [
      "UDISE+ (Unified District Information System for Education) Mandates",
      "e-Vidya Vahini / Shala Darpan Portal Data Rectification Rules",
      "Aadhaar Verification and Student Profile Validation Guidelines"
    ],
    "tips": [
      "Reference exact student/teacher IDs, wrong existing value vs verified proof-backed corrected value.",
      "Require the Headmaster's certificate before approving a portal edit."
    ],
    "phrases": [
      "विद्यालय द्वारा समर्पित आधार कार्ड साक्ष्य के आधार पर ई-विद्या वाहिनी पोर्टल पर छात्र का नाम संशोधित करने की स्वीकृति दी जाती है।",
      "यू-डाइस डेटा प्रविष्टि में त्रुटि के लिए संबंधित नोडल शिक्षक से स्पष्टीकरण की मांग की जाती है।",
      "Based on verified Aadhaar documentary proof, approval is granted to update student details on the portal.",
      "Explanation is sought from the Nodal Teacher for discrepancies observed in UDISE+ data entry."
    ]
  },
  {
    "id": "it",
    "hi": "आईटी एवं डिजिटल प्रभाग",
    "en": "IT Infrastructure & e-Governance Desk",
    "rules": [
      "Information Technology Act 2000 & Digital Signature Guidelines",
      "Cyber Security & Official Email Usage Norms",
      "District Website Portal Maintenance & Circular Publishing Rules"
    ],
    "tips": [
      "Record the official contact number used to verify a login recovery request. Never write a password or OTP.",
      "Specify bulk email notification target lists (e.g., All 250 HMs in District)."
    ],
    "phrases": [
      "संबंधित संस्था प्रधान का पंजीकृत मोबाइल नंबर सत्यापित पाए जाने पर पोर्टल पासवर्ड पुनर्गठित किया जाता है।",
      "जिला शिक्षा कार्यालय की आधिकारिक वेबसाइट पर परिपत्र अपलोड कर सर्वसाधारण को सूचित किया जाता है।",
      "Upon due verification of the registered mobile credentials, portal login credentials are reset.",
      "The official circular is published on the district education portal for public notice and compliance."
    ]
  },
  {
    "id": "grievance",
    "hi": "शिकायत एवं आरटीआई प्रभाग",
    "en": "Public Grievance, RTI & Court Cases Desk",
    "rules": [
      "Right to Information Act 2005 (Sections 6, 7, 8, 18, 19)",
      "CPGRAMS & State Public Grievance Redressal Act",
      "High Court Writ Petition Parawise Comments Drafting Standards"
    ],
    "tips": [
      "RTI replies MUST state the First Appellate Authority name and address.",
      "Grievance replies must address every specific allegation made by the complainant with factual logs.",
      "Court parawise comments must systematically answer Para 1 to Para N with factual records."
    ],
    "phrases": [
      "आवेदक द्वारा मांगी गई सूचना अभिलेखानुसार बिंदुवार तैयार कर प्रेषित की जाती है।",
      "माननीय उच्च न्यायालय में दायर याचिका के आलोक में पैरा-वाइज टिप्पणी विधि पदाधिकारी के समीक्षार्थ प्रस्तुत है।",
      "Point-wise information extracted from official records is furnished to the RTI applicant.",
      "Parawise comments in the Writ Petition are submitted for legal scrutiny and filing before the Hon'ble High Court."
    ]
  },
  {
    "id": "general",
    "hi": "सामान्य प्रशासन प्रभाग",
    "en": "General Administration & Coordination Desk",
    "rules": [
      "Manual of Office Procedure (MOP) - General Coordination Guidelines",
      "District Collectorate Meeting Protocol Rules",
      "Official Secretariat Hindi Phraseology Guidelines"
    ],
    "tips": [
      "Meeting Minutes must list Chairman, Attendees, Agenda Items, Decisions, Action Taken Officer (ATO), and Deadline.",
      "General circulars must have clear distribution lists (Copy To / प्रतिलिपि) for all district/block officers."
    ],
    "phrases": [
      "जिला शिक्षा पदाधिकारी की अध्यक्षता में आयोजित बैठक में सर्वसम्मति से निम्नलिखित निर्णय लिए गए...",
      "इसे सर्वोच्च प्राथमिकता देते हुए अनुपालन प्रतिवेदन दिनांक... तक उपलब्ध कराना सुनिश्चित करें।",
      "In the meeting chaired by the District Education Officer, the following decisions were unanimously taken...",
      "Treating this on Top Priority, compliance report must be submitted by [Date]."
    ]
  }
];
