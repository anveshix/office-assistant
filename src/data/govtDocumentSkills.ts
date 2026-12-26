export interface DocumentNatureStyle {
  id: string;
  nameHindi: string;
  nameEnglish: string;
  purpose: string;
  tone: string;
  mandatorySections: string[];
  salutationAndClose: {
    salutation: string;
    complimentaryClose: string;
  };
  keyGrammarAndPhrases: {
    hindi: string[];
    english: string[];
  };
  structureTemplate: {
    hindi: string;
    english: string;
  };
}

export interface ClerkDeskSkill {
  id: string;
  nameHindi: string;
  nameEnglish: string;
  icon: string;
  keyActsAndRules: string[];
  coreDocumentTypes: string[];
  draftingGuidelines: string[];
  standardPhraseology: {
    hindi: string[];
    english: string[];
  };
  automationBoost: string;
}

export const DOCUMENT_NATURE_STYLES: Record<string, DocumentNatureStyle> = {
  note_sheet: {
    id: 'note_sheet',
    nameHindi: 'टिप्पणी / नोट शीट (Note Sheet)',
    nameEnglish: 'Note Sheet / Green Sheet Notation',
    purpose: 'Used internally for processing official proposals, analyzing facts, applying government rules, and obtaining administrative or financial sanctions from higher authorities (BEO/ADPO/DPO/DEO/Collector).',
    tone: 'Objective, analytical, rule-compliant, concise, formal third-person.',
    mandatorySections: [
      '1. मामला / विषय (Subject & Brief Background)',
      '2. तथ्य एवं पृष्ठभूमि (Facts & Procedural History)',
      '3. नियम / नीति प्रावधान (Relevant Rules, Act, Gazette Notifications)',
      '4. गुण-दोष एवं वित्तीय प्रभाव (Analysis of Merit & Financial Implication)',
      '5. प्रस्ताव / अनुशंसा (Specific Proposal & Action Recommended)',
      '6. आदेशार्थ प्रस्तुत (Submitted for Orders)'
    ],
    salutationAndClose: {
      salutation: 'कृपया अवलोकनार्थ एवं आवश्यक आदेशार्थ (Submitted for Kind Perusal & Orders)',
      complimentaryClose: 'हस्ताक्षर लिपक/सहायक → प्रशासी अधिकारी → बीईओ/डीपीओ → जिला शिक्षा पदाधिकारी'
    },
    keyGrammarAndPhrases: {
      hindi: [
        'पत्रावली पर विचार हेतु प्रस्तुत है कि...',
        'उक्त के संबंध में ध्यातव्य है कि नियम... के अनुसार...',
        'नियमानुसार आवश्यक कार्रवाई हेतु प्रस्ताव अनुमोदनादेशार्थ प्रस्तुत है।',
        'यदि सहमत हों तो प्रारूप पत्र पर हस्ताक्षर हेतु प्रस्तुत किया जा सकता है।'
      ],
      english: [
        'The file is submitted for consideration regarding...',
        'In this context, it is submitted that under Rule...',
        'The proposal is submitted for administrative/financial sanction.',
        'If agreed, the draft letter flagged \'A\' may be approved for issuance.'
      ]
    },
    structureTemplate: {
      hindi: `कार्यालय जिला शिक्षा पदाधिकारी, [जिला का नाम]
(स्थापना / शैक्षणिक / वित्त शाखा)

विषय: [स्पष्ट एवं संक्षिप्त विषय]

1. विषयगत मामले में अंकित करना है कि [मामले का संक्षिप्त विवरण]...
2. विभागीय नियमावली / ज्ञाप संख्या [संख्या] दिनांक [तिथि] के आलोक में [नियम का उल्लेख]...
3. प्राप्त अभिलेखों के सत्यापनोपरांत पाया गया कि [सत्यापन के मुख्य बिंदु]...
4. उक्त कार्य हेतु कुल रुपये [राशि]/- (अक्षरे [अक्षरों में राशि]) का वित्तीय व्यय संभावित है, जिसकी उपलब्धता शीर्ष [बजट शीर्ष] में है।
5. अतः सम्यक विचारोपरांत प्रस्ताव है कि [स्पष्ट अनुशंसा/प्रस्ताव]।

आदेशार्थ प्रस्तुत।

(हस्ताक्षर लिपिक)           (हस्ताक्षर प्रधान लिपिक)           (हस्ताक्षर कार्यक्रम अधिकारी)`,
      english: `OFFICE OF THE DISTRICT EDUCATION OFFICER, [DISTRICT NAME]
(Section: [Section Name])

SUBJECT: [Clear & Concise Subject]

1. The matter pertains to [brief background of the case]...
2. In terms of Departmental Notification/Rule No. [Number] dated [Date], [cite rule provisions]...
3. On verification of submitted documents, it is observed that [key verification points]...
4. The estimated expenditure for the above is Rs. [Amount]/- (Rupees [In Words]), chargeable to Budget Head [Head of Account].
5. Therefore, after due consideration, it is proposed that [clear proposal/recommendation].

Submitted for approval and orders.

(Dealing Assistant)         (Head Clerk)         (District Programme Officer)`
    }
  },

  official_letter: {
    id: 'official_letter',
    nameHindi: 'सरकारी पत्र (Official Letter)',
    nameEnglish: 'Government Official Letter',
    purpose: 'Used for formal communication between government departments, subordinate offices, or external authorities.',
    tone: 'Respectful, directive, official, structured.',
    mandatorySections: [
      'कार्यालय का नाम व शीषर्षक (Office Letterhead Header)',
      'प्रेषक (Sender Details)',
      'सेवा में (Recipient Details)',
      'पत्रांक एवं दिनांक (Letter Number & Date Alignment)',
      'विषय (Subject Line)',
      'प्रसंग / संदर्भ (Reference to earlier letters/meetings)',
      'महोदय / महोदया (Salutation)',
      'मूल पाठ - पैरा 1, 2, 3 (Numbered Body Paragraphs)',
      'भवदीय / हस्ताक्षर (Complimentary Close & Signature Block)',
      'ज्ञाप संख्या / प्रतिलिपि (Copy To / Endorsement Distribution)'
    ],
    salutationAndClose: {
      salutation: 'महोदय / महोदया (Sir / Madam)',
      complimentaryClose: 'विश्वासभाजन / भवदीय (Yours faithfully),'
    },
    keyGrammarAndPhrases: {
      hindi: [
        'उपर्युक्त विषयक आपके पत्रांक... दिनांक... के संदर्भ में निर्देशानुसार सूचित करना है कि...',
        'अतः आपसे अनुरोध है कि...',
        'इसे कृपया अति आवश्यक समझा जाए।'
      ],
      english: [
        'In reference to your letter No... dated..., I am directed to inform you that...',
        'Therefore, you are requested to...',
        'This may be treated as Most Urgent.'
      ]
    },
    structureTemplate: {
      hindi: `कार्यालय जिला शिक्षा पदाधिकारी, [जिला का नाम]
प्रेषक:
      जिला शिक्षा पदाधिकारी,
      [जिला का नाम]।

सेवा में,
      [प्राप्तकर्ता का पदनाम एवं पता]।

पत्रांक: [पत्रांक संख्या]                                             दिनांक: [तिथि]

विषय: [स्पष्ट विषय]
प्रसंग: [पूर्व पत्र या बैठक का संदर्भ]

महोदय,
      उपर्युक्त विषयक प्रासंगिक पत्र के संदर्भ में निर्देशानुसार सूचित करना है कि [मुख्य संदेश का विवरण]...

2. उक्त के आलोक में आपसे अनुरोध है कि अविलंब निर्धारित प्रपत्र में प्रतिवेदन [समय-सीमा] तक इस कार्यालय को उपलब्ध कराना सुनिश्चित करें।

3. इसे अति आवश्यक समझें।

विश्वासभाजन,

(हस्ताक्षर एवं पदनाम)
जिला शिक्षा पदाधिकारी
[जिला का नाम]

ज्ञापांक: [ज्ञापांक संख्या]                                           दिनांक: [तिथि]
प्रतिलिपि:
1. निजी सहायक, जिलाधिकारी, [जिला] को सूचनार्थ प्रेषित।
2. प्रखंड शिक्षा पदाधिकारी, [प्रखंड] को अनुपालनार्थ प्रेषित।`,
      english: `OFFICE OF THE DISTRICT EDUCATION OFFICER, [DISTRICT NAME]
From:
      The District Education Officer,
      [District Name].

To,
      [Recipient Designation & Address].

Letter No: [Letter Number]                                           Date: [Date]

Subject: [Clear Subject]
Reference: [Prior Letter or Meeting Reference]

Sir/Madam,
      In reference to the subject cited above, I am directed to convey that [main message details]...

2. In view of the above, you are requested to ensure submission of the report in the prescribed format to this office by [Deadline].

3. This may be treated as Top Priority.

Yours faithfully,

(Signature & Designation)
District Education Officer
[District Name]

Memo No: [Memo Number]                                                Date: [Date]
Copy forwarded to:
1. Private Secretary to District Magistrate, [District] for kind information.
2. Block Education Officers, [Block] for strict compliance.`
    }
  },

  office_order: {
    id: 'office_order',
    nameHindi: 'कार्यालय आदेश (Office Order)',
    nameEnglish: 'Office Order',
    purpose: 'Used for issuing administrative instructions, transfers, postings, leave sanctions, disciplinary suspensions, or internal duty allocations.',
    tone: 'Direct, authoritative, directive, binding.',
    mandatorySections: [
      'कार्यालय शीर्षक (Office Heading)',
      'आदेश शीर्षक (ORDER Title centered)',
      'आदेश का विवरण (Order Details & Rules Cited)',
      'शर्तें एवं प्रभावी तिथि (Terms, Conditions & Effective Date)',
      'सक्षम प्राधिकारी का हस्ताक्षर (Issuing Authority Signature)',
      'प्रतिलिपि प्रेषण (Memo & Copy Distribution)'
    ],
    salutationAndClose: {
      salutation: 'कोई संबोधन नहीं (Direct Order Statement)',
      complimentaryClose: '(हस्ताक्षर सक्षम प्राधिकारी)'
    },
    keyGrammarAndPhrases: {
      hindi: [
        'एतद्द्वारा आदेश दिया जाता है कि...',
        'यह आदेश तत्काल प्रभाव से लागू होगा।',
        'सक्षम प्राधिकारी का अनुमोदन प्राप्त है।'
      ],
      english: [
        'It is hereby ordered that...',
        'This order shall come into force with immediate effect.',
        'This issues with the approval of the competent authority.'
      ]
    },
    structureTemplate: {
      hindi: `कार्यालय जिला शिक्षा पदाधिकारी, [जिला का नाम]

:: कार्यालय आदेश ::

एतद्द्वारा प्रशासनिक दृष्टिकोण / जनहित में निम्नलिखित शिक्षकों/कर्मचारियों का स्थानांतरण/पदस्थापन उनके नाम के सम्मुख अंकित विद्यालय/कार्यालय में तत्काल प्रभाव से किया जाता है:

क्रम | कर्मचारी का नाम व पदनाम | वर्तमान पदस्थापन | नवीन पदस्थापन | अभ्युक्ति
1. | [नाम] | [वर्तमान] | [नवीन] | [कारण]

शर्तें:
1. संबंधित कर्मचारी को 3 दिनों के अंदर नए स्थान पर प्रभार सौंपकर योगदान देना अनिवार्य होगा।
2. वेतन का भुगतान नए योगदान स्थल से ही देय होगा।

यह आदेश जिला कलेक्ट्रेट की सक्षम प्राधिकारी के अनुमोदन से निर्गत किया जाता है।

(हस्ताक्षर)
जिला शिक्षा पदाधिकारी
[जिला का नाम]`,
      english: `OFFICE OF THE DISTRICT EDUCATION OFFICER, [DISTRICT NAME]

:: OFFICE ORDER ::

In the interest of public service and administrative efficacy, the following staff/teachers are hereby transferred/posted to the institutions mentioned against their names with immediate effect:

Sl. | Name & Designation | Present Posting | New Posting | Remarks
1.  | [Name]             | [Present]       | [New]       | [Reason]

Terms & Conditions:
1. The concerned personnel must hand over charge and join the new place of posting within 3 days.
2. Salary shall be drawn from the new posting place upon submission of Last Pay Certificate (LPC).

This issues with the approval of the Competent Authority.

(Signature)
District Education Officer
[District Name]`
    }
  },

  show_cause_notice: {
    id: 'show_cause_notice',
    nameHindi: 'कारण बताओ सूचना (Show Cause Notice)',
    nameEnglish: 'Show Cause Notice (Disciplinary)',
    purpose: 'Issued to an employee/official accused of misconduct, unauthorized absence, negligence, or financial irregularity before initiating formal disciplinary action under Civil Services Conduct Rules.',
    tone: 'Formal, strict, legally binding, warning tone.',
    mandatorySections: [
      'ज्ञाप संख्या / पत्रांक (Memo Number)',
      'आरोपी कर्मचारी का नाम व विवरण (Accused Employee Details)',
      'आरोपों का विवरण एवं साक्ष्य (Specific Allegations & Evidence)',
      'नियम का उल्लंघन (Violation of Conduct Rules)',
      'उत्तर हेतु समय-सीमा (Time Limit for Explanation - e.g. 7 days)',
      'एकपक्षीय कार्रवाई की चेतावनी (Ex-parte Action Warning Clause)'
    ],
    salutationAndClose: {
      salutation: 'कारण बताओ सूचना (SHOW CAUSE NOTICE)',
      complimentaryClose: '(हस्ताक्षर अनुशासनात्मक प्राधिकारी)'
    },
    keyGrammarAndPhrases: {
      hindi: [
        'आपके विरुद्ध यह पाया गया है कि...',
        'अतः आपसे स्पष्टीकरण पृच्छा की जाती है कि क्यों न आपके विरुद्ध अनुशासनात्मक कार्रवाई की जाए?',
        'निर्धारित अवधि में उत्तर प्राप्त न होने की स्थिति में यह माना जाएगा कि आपको अपने बचाव में कुछ नहीं कहना है।'
      ],
      english: [
        'It has been brought to notice that you have committed serious dereliction of duty...',
        'Therefore, you are called upon to show cause within 7 days why disciplinary action should not be initiated against you under rules...',
        'Failing which, it shall be presumed that you have no defense to offer and ex-parte action shall be taken.'
      ]
    },
    structureTemplate: {
      hindi: `कार्यालय जिला शिक्षा पदाधिकारी, [जिला का नाम]

ज्ञापांक: [संख्या]                                                     दिनांक: [तिथि]

:: कारण बताओ सूचना ::

सेवा में,
      [कर्मचारी का नाम एवं पदनाम],
      [विद्यालय/कार्यालय]।

विषय: कर्तव्यहीनता एवं अनधिकृत अनुपस्थिति हेतु स्पष्टीकरण के संबंध में।

एतद्द्वारा आपको सूचित किया जाता है कि दिनांक [तिथि] को [निरीक्षण अधिकारी] द्वारा किए गए औचक निरीक्षण के दौरान पाया गया कि आप बिना किसी पूर्व सूचना अथवा स्वीकृत अवकाश के अपने कर्तव्य से अनुपस्थित थे। यह कृत्य सरकारी सेवकों के आचरण नियमावली के प्रतिकूल तथा गंभीर स्वेच्छाचारिता का परिचायक है।

2. अतः आप इस पत्र की प्राप्ति के 07 (सात) दिनों के अंदर अपना स्पष्टीकरण साक्ष्य सहित इस कार्यालय में समर्पित करें कि क्यों न आपके विरुद्ध विभागीय अनुशासनात्मक कार्रवाई प्रारंभ की जाए?

3. निर्धारित समयावधि में स्पष्टीकरण अप्राप्त रहने पर यह माना जाएगा कि आपको अपने बचाव में कुछ नहीं कहना है और तदनुसार एकपक्षीय कार्रवाई की जाएगी।

(हस्ताक्षर)
जिला शिक्षा पदाधिकारी
[जिला का नाम]`,
      english: `OFFICE OF THE DISTRICT EDUCATION OFFICER, [DISTRICT NAME]

Memo No: [Number]                                                   Date: [Date]

:: SHOW CAUSE NOTICE ::

To,
      [Employee Name & Designation],
      [School/Office Name].

SUBJECT: Explanation regarding dereliction of duty and unauthorized absence.

It has been observed during the surprise inspection conducted by [Inspecting Officer] on [Date] that you were absent from your duty without prior intimation or sanctioned leave. This act constitutes gross misconduct and violates the prescribed Civil Services Conduct Rules.

2. You are therefore called upon to submit your written explanation along with supporting evidence within 07 (seven) days of receipt of this notice as to why disciplinary proceedings should not be initiated against you.

3. In case no response is received within the stipulated period, it will be presumed that you have no explanation to offer, and ex-parte action shall be taken against you.

(Signature)
District Education Officer
[District Name]`
    }
  },

  rti_reply: {
    id: 'rti_reply',
    nameHindi: 'सूचना का अधिकार (RTI) उत्तर (RTI Disposal)',
    nameEnglish: 'RTI Information Disclosure & Disposal',
    purpose: 'Statutory disposal of application under Section 6(1) or 7(1) of the Right to Information Act, 2005.',
    tone: 'Factual, transparent, statutory, point-by-point compliance.',
    mandatorySections: [
      'लोक सूचना अधिकारी का पदनाम (PIO Header)',
      'आरटीआई आवेदन संख्या एवं प्राप्त तिथि (RTI Ref & Receipt Date)',
      'बिंदुवार मांगी गई सूचना एवं उत्तर सारणी (Point-wise Information Table)',
      'शुल्क / अभिलेख प्रति पृष्ठ विवरण (Fee / Document Page Details if applicable)',
      'प्रथम अपीलीय अधिकारी का नाम व पता (First Appellate Authority Details mandated under Sec 19(1))'
    ],
    salutationAndClose: {
      salutation: 'महोदय (Sir)',
      complimentaryClose: 'जन सूचना अधिकारी-सह-सहायक जिला शिक्षा पदाधिकारी'
    },
    keyGrammarAndPhrases: {
      hindi: [
        'सूचना का अधिकार अधिनियम, 2005 की धारा 6(1) के तहत प्राप्त आपके आवेदन के क्रम में बिंदुवार वांछित सूचना निम्नवत् प्रस्तुत है...',
        'यदि आप इस सूचना से संतुष्ट नहीं हैं, तो 30 दिनों के भीतर प्रथम अपीलीय अधिकारी के समक्ष अपील दायर कर सकते हैं।'
      ],
      english: [
        'In reference to your application under Section 6(1) of the Right to Information Act, 2005, point-wise information is furnished below...',
        'If you are aggrieved by this decision, you may prefer an appeal before the First Appellate Authority within 30 days.'
      ]
    },
    structureTemplate: {
      hindi: `कार्यालय लोक सूचना अधिकारी-सह-जिला शिक्षा पदाधिकारी, [जिला का नाम]

पत्रांक: [संख्या]                                                     दिनांक: [तिथि]

सेवा में,
      [आवेदक का नाम एवं पता]।

विषय: सूचना का अधिकार अधिनियम, 2005 के तहत मांगी गई सूचना उपलब्ध कराने के संबंध में।
संदर्भ: आपका आरटीआई आवेदन पंजीयन संख्या [संख्या] दिनांक [तिथि]।

महोदय,
      उपर्युक्त विषयक आपके संदर्भित आवेदन के संबंध में शाखा द्वारा प्राप्त सूचना बिंदुवार निम्नवत् है:

बिंदु सं. | आवेदक द्वारा मांगी गई सूचना | लोक सूचना अधिकारी द्वारा प्रदत्त सूचना
1.       | [मांगी गई जानकारी 1]        | [प्रदत्त सूचना / अभिलेख संलग्नक सं.]
2.       | [मांगी गई जानकारी 2]        | [प्रदत्त सूचना / नियम का संदर्भ]

2. यदि आप उपर्युक्त प्रदत्त सूचना से संतुष्ट नहीं हैं, तो आरटीआई अधिनियम 2005 की धारा 19(1) के अंतर्गत 30 दिनों के भीतर निम्नलिखित प्रथम अपीलीय अधिकारी के समक्ष प्रथम अपील दायर कर सकते हैं:

प्रथम अपीलीय अधिकारी का विवरण:
नाम/पदनाम: क्षेत्रीय उप शिक्षा निदेशक / जिलाधिकारी
पता: [कार्यालय का पता]

(हस्ताक्षर)
जन सूचना अधिकारी
जिला शिक्षा कार्यालय, [जिला]`,
      english: `OFFICE OF THE PUBLIC INFORMATION OFFICER-CUM-DEO, [DISTRICT NAME]

Letter No: [Number]                                                  Date: [Date]

To,
      [Applicant Name & Address].

SUBJECT: Supply of information under the Right to Information Act, 2005.
REFERENCE: Your RTI Application Reg. No. [Number] Dated [Date].

Sir/Madam,
      With reference to your application cited above, point-wise information obtained from the dealing section is furnished below:

Point No. | Information Requested | Information Provided
1.        | [Query 1]            | [Specific information / Enclosure ref.]
2.        | [Query 2]            | [Specific information]

2. In case you are not satisfied with the information supplied above, you may prefer an appeal under Section 19(1) of the RTI Act, 2005 within 30 days before the First Appellate Authority details given below:

First Appellate Authority Details:
Designation: Regional Deputy Director of Education / District Magistrate
Address: [Office Address]

(Signature)
Public Information Officer
District Education Office, [District]`
    }
  }
};

export const CLERK_DESK_SKILLS: Record<string, ClerkDeskSkill> = {
  establishment: {
    id: 'establishment',
    nameHindi: 'स्थापना प्रभाग (Establishment Desk)',
    nameEnglish: 'Establishment & Service Affairs Desk',
    icon: '👥',
    keyActsAndRules: [
      'State Teachers Transfer & Posting Policy Rules',
      'CCS (Conduct) Rules / State Government Service Conduct Rules',
      'Civil Services (Classification, Control and Appeal) Rules',
      'State Pension Code & General Provident Fund (GPF) Rules',
      'Medical Attendance Rules & CS(MA) Rules'
    ],
    coreDocumentTypes: [
      'शिक्षक/कर्मचारी स्थानांतरण-पदस्थापन (Transfer & Posting Note)',
      'पेंशन एवं उपदान स्वीकृति (Pension & Gratuity Sanction Note)',
      'निलंबन एवं विभागीय जांच आदेश (Suspension & Departmental Inquiry)',
      'चिकित्सा प्रतिपूर्ति विपत्र स्वीकृति (Medical Reimbursement Sanction)',
      'सेवापुस्तिका सत्यापन एवं वरिष्ठता सूची (Service Book & Seniority List)'
    ],
    draftingGuidelines: [
      'Always cite employee Treasury ID, PRAN/GPF account number, and Service Book verification folio.',
      'For transfer files, explicitly mention medical grounds, spousal posting rules, or administrative necessity.',
      'For disciplinary files, specify Charge-sheet clauses, Inquiry Officer appointment, and subsistence allowance rates (50% initially).'
    ],
    standardPhraseology: {
      hindi: [
        'कर्मचारी की सेवापुस्तिका के सत्यापनोपरांत अर्हता सेवा वर्ष... पाई गई।',
        'संबंधित शिक्षक/कर्मचारी के विरुद्ध कोई विभागीय जांच अथवा निगरानी मामला लंबित नहीं है।',
        'स्थानांतरण प्रस्ताव माननीय मुख्यमंत्री/विभागीय मंत्री के द्वारा अनुमोदित नीति के आलोक में है।'
      ],
      english: [
        'On verification of the Service Book, the qualifying service is confirmed as... years.',
        'No departmental inquiry, vigilance case, or criminal prosecution is pending against the employee.',
        'The transfer proposal strictly conforms to the approved State Transfer Policy Guidelines.'
      ]
    },
    automationBoost: 'Reduces manual service book checking time by 80%. Automated drafting of pension calculation notes, suspension orders, and transfer lists.'
  },

  academic: {
    id: 'academic',
    nameHindi: 'शैक्षणिक प्रभाग (Academic Desk)',
    nameEnglish: 'Academic & School Recognition Desk',
    icon: '📚',
    keyActsAndRules: [
      'Right to Education (RTE) Act 2009 Section 18 & Rules',
      'State School Recognition & Affiliation Regulations',
      'Board Examination Centre Rules (CCTV, Infrastructure, Flying Squad norms)',
      'National Education Policy (NEP) Curriculum Guidelines'
    ],
    coreDocumentTypes: [
      'बोर्ड परीक्षा केंद्र स्वीकृति (Board Exam Centre Approval Note)',
      'निजी स्कूल अनापत्ति/प्रस्वीकृति (School Recognition & NOC Letter)',
      'निःशुल्क पाठ्यपुस्तक मांग एवं आवंटन (Free Textbook Indent & Allotment)',
      'छात्र नामांकन एवं आधार लिंकिंग समीक्षा (Student Enrollment & Aadhaar Review)'
    ],
    draftingGuidelines: [
      'For School Recognition NOC, verify Fire Safety Certificate validity, Land Deeds/Lease, and Building Safety Certificate.',
      'For Exam Centre files, check seating capacity, boundary wall, CCTV coverage, and distance from nearest police station for paper custody.'
    ],
    standardPhraseology: {
      hindi: [
        'विद्यालय द्वारा समर्पित भवन सुरक्षा एवं अग्निशमन प्रमाण पत्र वैध पाया गया।',
        'आरटीई अधिनियम की धारा 18 के तहत मानक एवं मानदंडों की पूर्ति किए जाने के उपरांत प्रस्वीकृति निर्गत की जाती है।'
      ],
      english: [
        'The Building Safety and Fire Safety Certificates submitted by the institution were found valid.',
        'Recognition is granted under Section 18 of the RTE Act 2009 upon fulfilling prescribed infrastructure norms.'
      ]
    },
    automationBoost: 'Automates verification checklists for school recognition NOCs and generates board exam center lists with zero manual errors.'
  },

  finance: {
    id: 'finance',
    nameHindi: 'वित्त एवं लेखा प्रभाग (Finance & Accounts Desk)',
    nameEnglish: 'Finance, Budget & Audit Desk',
    icon: '💰',
    keyActsAndRules: [
      'Financial Delegation Rules & Treasury Code',
      'General Financial Rules (GFR) - Procurement & Bidding Rules',
      'RTE Section 12(1)(c) Private School Reimbursement Norms',
      'Abstract Contingency (AC) & Detailed Contingency (DC) Bill Rules'
    ],
    coreDocumentTypes: [
      'संवितरण एवं व्यय विपत्र (Abstract Contingency / AC Bill Sanction)',
      'बजट आवंटन एवं उप-आवंटन (Budget Allocation & Sub-Allotment Note)',
      'RTE निजी स्कूल फीस प्रतिपूर्ति स्वीकृति (RTE Reimbursement Note)',
      'ऑडिट आपत्तियों का अनुपालन उत्तर (CAG/Local Fund Audit Para Reply)'
    ],
    draftingGuidelines: [
      'Always mention the 15-digit Budget Head of Account (e.g., 2202-01-101-0003-31-Grant-in-Aid).',
      'For AC bills, state mandatory DC bill submission deadline (within 30 days) to prevent treasury audit flags.',
      'For RTE reimbursements, cross-verify attendance registers and per-child cost calculations.'
    ],
    standardPhraseology: {
      hindi: [
        'उक्त व्यय शीर्ष [बजट शीर्ष] के तहत वर्तमान वित्तीय वर्ष के स्वीकृत बजट प्रावधान में से किया जाएगा।',
        'सक्षम प्राधिकारी के वित्तीय शक्तियों के प्रत्यायोजन नियम के तहत स्वीकृति प्रदान की जाती है।'
      ],
      english: [
        'The expenditure shall be debitable to Budget Head [15-digit Head] for the current financial year.',
        'Sanction is accorded in exercise of powers delegated under Delegation of Financial Powers Rules.'
      ]
    },
    automationBoost: 'Auto-calculates AC/DC bills, RTE reimbursements, and formats CAG audit replies seamlessly.'
  },

  schemes: {
    id: 'schemes',
    nameHindi: 'योजना एवं कल्याण प्रभाग (Schemes & MDM Desk)',
    nameEnglish: 'Government Schemes & Welfare Desk',
    icon: '🎁',
    keyActsAndRules: [
      'PM-POSHAN / Midday Meal Scheme Rules & Nutrition Norms',
      'e-Kalyan Post-Matric & Pre-Matric Scholarship Guidelines',
      'State Free Bicycle & Dress Distribution Direct Benefit Transfer (DBT) Guidelines',
      'SMC Sports Grant Procurement Regulations'
    ],
    coreDocumentTypes: [
      'मध्याह्न भोजन (MDM) खाद्यान्न एवं परिवर्तन लागत आवंटन (MDM Allotment Letter)',
      'छात्रवृत्ति (DBT/e-Kalyan) डेटा सत्यापन एवं स्वीकृति (Scholarship Sanction Note)',
      'खेलकूद सामग्री एवं पोशाक राशि डीबीटी स्वीकृति (Sports & Dress DBT Note)'
    ],
    draftingGuidelines: [
      'MDM notes must specify foodgrain (Rice/Wheat in Quintals) and conversion cost rate per student per day.',
      'Scholarship DBT notes must mandate Aadhaar Seeded Bank Account verification to prevent failed transactions.'
    ],
    standardPhraseology: {
      hindi: [
        'मध्याह्न भोजन योजनांतर्गत प्राथमिक स्तर हेतु परिवर्तन लागत ₹... तथा उच्च प्राथमिक हेतु ₹... प्रति छात्र स्वीकृत है।',
        'डीबीटी के माध्यम से राशि सीधे छात्र/अभिभावक के आधार लिंक बैंक खाते में हस्तांतरित की जाएगी।'
      ],
      english: [
        'Under PM-POSHAN, conversion cost at ₹... per child per day for Primary and ₹... for Upper Primary is sanctioned.',
        'Funds shall be remitted directly to Aadhaar-seeded bank accounts via Direct Benefit Transfer (DBT).'
      ]
    },
    automationBoost: 'Handles complex district MDM foodgrain quota calculations and DBT batch sanction notes in minutes.'
  },

  monitoring: {
    id: 'monitoring',
    nameHindi: 'निरीक्षण एवं अनुश्रवण (Monitoring & Inspection)',
    nameEnglish: 'Inspection & Compliance Desk',
    icon: '🔍',
    keyActsAndRules: [
      'District Educational Inspection Manual & Quality Framework',
      'Show Cause Notice & Disciplinary Procedure Rules',
      'CWSN Inclusive Education Guidelines & Assistive Technology Procurement'
    ],
    coreDocumentTypes: [
      'सघन विद्यालय निरीक्षण रिपोर्ट (Surprise Inspection Review Note)',
      'अनुपस्थित शिक्षकों हेतु स्पष्टीकरण आदेश (Show Cause Notice for Unabsenteeism)',
      'दिव्यांग बच्चों (CWSN) हेतु विशेष उपकरण स्वीकृति (CWSN Assistive Aid Sanction Note)'
    ],
    draftingGuidelines: [
      'Inspection reports must include school UDISE code, total student strength vs present, teacher attendance, and MDM taste test log.',
      'Show cause notices must clearly state the 7-day explanation timeline and ex-parte consequences.'
    ],
    standardPhraseology: {
      hindi: [
        'निरीक्षण के दौरान पायी गयी विसंगतियों एवं स्वेच्छाचारिता पर खेद व्यक्त करते हुए 24 घंटे में स्पष्टीकरण मांगा जाता है।',
        'निरीक्षण प्रतिवेदन के आधार पर संबंधित प्रधानाध्यापक का वेतन भुगतान अगले आदेश तक स्थगित रखा जाता है।'
      ],
      english: [
        'In view of the serious irregularities observed during inspection, written explanation is called within 24 hours.',
        'Based on the inspection findings, salary disbursement of the Headmaster is withheld pending explanation.'
      ]
    },
    automationBoost: 'Turns field raw inspection voice notes/photos into formal compliance orders and show cause notices instantly.'
  },

  registry: {
    id: 'registry',
    nameHindi: 'प्रेषण एवं आवक प्रभाग (Registry & Dispatch Desk)',
    nameEnglish: 'Inward & Outward Dispatch Registry Desk',
    icon: '📨',
    keyActsAndRules: [
      'Manual of Office Procedure (MOP) - Receipt and Issue Rules',
      'Postal Stamps Audit Regulations & Register Maintenance',
      'e-Office File Movement Tracking Protocol'
    ],
    coreDocumentTypes: [
      'आवक डाक पंजी प्रविष्टि (Inward Docket / Receipt Memorandum)',
      'प्रेषण डाक पंजी प्रविष्टि (Outward Letter Dispatch Register Entry)',
      'फाइल मूवमेंट एवं डाक आवंटन टिप्पणी (File Allocation & Movement Note)'
    ],
    draftingGuidelines: [
      'Every inward document must receive a unique Diary Number, Date, Source Department, and Assigned Dealing Desk.',
      'Outward letters must record postal stamp value and speed post tracking IDs.'
    ],
    standardPhraseology: {
      hindi: [
        'प्राप्त आवक डाक को अविलंब संबंधित प्रभाग (स्थापना/वित्त) के निष्पादन हेतु प्रेषित किया जाता है।',
        'निर्गत पत्र संख्या... का प्रेषण स्पीड पोस्ट द्वारा किया गया।'
      ],
      english: [
        'The inward letter is docketed and forwarded to the dealing desk (Establishment/Finance) for swift action.',
        'Outward letter No... dispatched via Speed Post / Hand Delivery under acknowledgment.'
      ]
    },
    automationBoost: 'Auto-indexes inward/outward diary entries and logs multi-departmental letter dispatch memos.'
  },

  data: {
    id: 'data',
    nameHindi: 'एमआईएस एवं डाटा प्रभाग (Data & MIS Desk)',
    nameEnglish: 'UDISE+ & Data Management Desk',
    icon: '📊',
    keyActsAndRules: [
      'UDISE+ (Unified District Information System for Education) Mandates',
      'e-Vidya Vahini / Shala Darpan Portal Data Rectification Rules',
      'Aadhaar Verification and Student Profile Validation Guidelines'
    ],
    coreDocumentTypes: [
      'UDISE+ विसंगति सुधार निर्देश (UDISE+ Rectification Order)',
      'e-Vidya Vahini डाटा संशोधन टिप्पणी (e-Vidya Vahini Data Edit Note)',
      'जिला शिक्षा सांख्यिकी प्रतिवेदन (District Educational Statistics Report Note)'
    ],
    draftingGuidelines: [
      'Reference exact student/teacher IDs, wrong existing value vs verified proof-backed corrected value.',
      'Require Headmaster certification before approving portal database edits.'
    ],
    standardPhraseology: {
      hindi: [
        'विद्यालय द्वारा समर्पित आधार कार्ड साक्ष्य के आधार पर ई-विद्या वाहिनी पोर्टल पर छात्र का नाम संशोधित करने की स्वीकृति दी जाती है।',
        'यू-डाइस डेटा प्रविष्टि में त्रुटि के लिए संबंधित नोडल शिक्षक से स्पष्टीकरण की मांग की जाती है।'
      ],
      english: [
        'Based on verified Aadhaar documentary proof, approval is granted to update student details on the portal.',
        'Explanation is sought from the Nodal Teacher for discrepancies observed in UDISE+ data entry.'
      ]
    },
    automationBoost: 'Generates bulk data correction approvals and UDISE verification letters automatically.'
  },

  it: {
    id: 'it',
    nameHindi: 'आईटी एवं डिजिटल प्रभाग (IT & Digital Systems Desk)',
    nameEnglish: 'IT Infrastructure & e-Governance Desk',
    icon: '💻',
    keyActsAndRules: [
      'Information Technology Act 2000 & Digital Signature Guidelines',
      'Cyber Security & Official Email Usage Norms',
      'District Website Portal Maintenance & Circular Publishing Rules'
    ],
    coreDocumentTypes: [
      'पोर्टल पासवर्ड रीसेट एवं लॉगिन बहाली (Portal Password Recovery Note)',
      'बल्क एसएमएस एवं ईमेल सूचना परिपत्र (Bulk Broadcast Notice)',
      'डिजिटल हस्ताक्षर एवं कंप्यूटर क्रय स्वीकृति (Digital Signature & IT Procurement Note)'
    ],
    draftingGuidelines: [
      'Always log IP details or official contact number for login recovery files.',
      'Specify bulk email notification target lists (e.g., All 250 HMs in District).'
    ],
    standardPhraseology: {
      hindi: [
        'संबंधित संस्था प्रधान का पंजीकृत मोबाइल नंबर सत्यापित पाए जाने पर पोर्टल पासवर्ड पुनर्गठित किया जाता है।',
        'जिला शिक्षा कार्यालय की आधिकारिक वेबसाइट पर परिपत्र अपलोड कर सर्वसाधारण को सूचित किया जाता है।'
      ],
      english: [
        'Upon due verification of the registered mobile credentials, portal login credentials are reset.',
        'The official circular is published on the district education portal for public notice and compliance.'
      ]
    },
    automationBoost: 'Automates IT ticket resolution notes, login resets, and digital broadcast circulars.'
  },

  grievance: {
    id: 'grievance',
    nameHindi: 'शिकायत एवं आरटीआई प्रभाग (Grievance & RTI Desk)',
    nameEnglish: 'Public Grievance, RTI & Court Cases Desk',
    icon: '⚖️',
    keyActsAndRules: [
      'Right to Information Act 2005 (Sections 6, 7, 8, 18, 19)',
      'CPGRAMS & State Public Grievance Redressal Act',
      'High Court Writ Petition Parawise Comments Drafting Standards'
    ],
    coreDocumentTypes: [
      'आरटीआई आवेदन बिंदुवार उत्तर (RTI Disposal Letter)',
      'लोक शिकायत निवारण प्रतिवेदन (CPGRAMS Grievance Redressal Note)',
      'माननीय उच्च न्यायालय रिट याचिका पैरा-वाइज टिप्पणी (High Court Parawise Comments Draft)'
    ],
    draftingGuidelines: [
      'RTI replies MUST state the First Appellate Authority name and address.',
      'Grievance replies must address every specific allegation made by the complainant with factual logs.',
      'Court parawise comments must systematically answer Para 1 to Para N with factual records.'
    ],
    standardPhraseology: {
      hindi: [
        'आवेदक द्वारा मांगी गई सूचना अभिलेखानुसार बिंदुवार तैयार कर प्रेषित की जाती है।',
        'माननीय उच्च न्यायालय में दायर याचिका के आलोक में पैरा-वाइज टिप्पणी विधि पदाधिकारी के समीक्षार्थ प्रस्तुत है।'
      ],
      english: [
        'Point-wise information extracted from official records is furnished to the RTI applicant.',
        'Parawise comments in the Writ Petition are submitted for legal scrutiny and filing before the Hon\'ble High Court.'
      ]
    },
    automationBoost: 'Drafts RTI point-wise answers, grievance disposition reports, and legal parawise comments effortlessly.'
  },

  general: {
    id: 'general',
    nameHindi: 'सामान्य प्रशासन प्रभाग (General Admin Desk)',
    nameEnglish: 'General Administration & Coordination Desk',
    icon: '🏢',
    keyActsAndRules: [
      'Manual of Office Procedure (MOP) - General Coordination Guidelines',
      'District Collectorate Meeting Protocol Rules',
      'Official Secretariat Hindi Phraseology Guidelines'
    ],
    coreDocumentTypes: [
      'बैठक कार्यवृत्त (Minutes of Meeting - MOM)',
      'सामान्य परिपत्र एवं दिशानिर्देश (General Circular & Advisory Letter)',
      'अन्तर-विभागीय समन्वय पत्र (Inter-Departmental Coordination Letter)',
      'कार्यालय ज्ञापन (Office Memorandum)'
    ],
    draftingGuidelines: [
      'Meeting Minutes must list Chairman, Attendees, Agenda Items, Decisions, Action Taken Officer (ATO), and Deadline.',
      'General circulars must have clear distribution lists (Copy To / प्रतिलिपि) for all district/block officers.'
    ],
    standardPhraseology: {
      hindi: [
        'जिला शिक्षा पदाधिकारी की अध्यक्षता में आयोजित बैठक में सर्वसम्मति से निम्नलिखित निर्णय लिए गए...',
        'इसे सर्वोच्च प्राथमिकता देते हुए अनुपालन प्रतिवेदन दिनांक... तक उपलब्ध कराना सुनिश्चित करें।'
      ],
      english: [
        'In the meeting chaired by the District Education Officer, the following decisions were unanimously taken...',
        'Treating this on Top Priority, compliance report must be submitted by [Date].'
      ]
    },
    automationBoost: 'Converts raw meeting notes or audio transcripts into structured Minutes of Meeting with assigned Action Officers in seconds.'
  }
};
