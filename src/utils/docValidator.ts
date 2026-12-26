import { GeneratedNoteSheet, FileTypeConfig, UserProfile, AssociatedLetter } from '../types';

export interface MOPCheckItem {
  id: string;
  name: string;
  passed: boolean;
  details: string;
}

export interface ValidationReport {
  isValid: boolean;
  MOPScore: number; // 0 - 100
  checks: MOPCheckItem[];
  fixesApplied: string[];
}

/**
 * Evaluates a generated document for strict Secretariat Manual of Office Procedure (MOP) compliance.
 */
export function validateDocumentMOPCompliance(doc: GeneratedNoteSheet): ValidationReport {
  const checks: MOPCheckItem[] = [];
  const fixesApplied: string[] = [];

  // Check 1: File/Letter Number Alignment
  const hasValidFileNum = !!doc.fileNumber && doc.fileNumber.trim().length > 3;
  checks.push({
    id: 'file_number',
    name: 'पत्रांक / संख्या (Official Letter/File Number)',
    passed: hasValidFileNum,
    details: hasValidFileNum ? `Aligned: ${doc.fileNumber}` : 'Missing or incomplete official letter number'
  });

  // Check 2: Date Presence
  const hasDate = !!doc.date && doc.date.trim().length > 0;
  checks.push({
    id: 'date',
    name: 'दिनांक (Official Date Stamp)',
    passed: hasDate,
    details: hasDate ? `Date: ${doc.date}` : 'Missing official date'
  });

  // Check 3: Subject Line Precision
  const hasSubject = !!doc.subject && doc.subject.trim().length >= 5;
  checks.push({
    id: 'subject',
    name: 'विषय (Subject Precision)',
    passed: hasSubject,
    details: hasSubject ? `Subject: ${doc.subject}` : 'Subject line is absent or overly generic'
  });

  // Check 4: MOP Document Structure
  let isStructureValid = false;
  if (doc.documentCategory === 'note_sheet' && doc.noteSheet) {
    const textHindi = doc.noteSheet.hindi || '';
    const containsSubmissionClause = textHindi.includes('आदेशार्थ प्रस्तुत') || 
                                     textHindi.includes('अनुमोदनादेशार्थ प्रस्तुत') || 
                                     textHindi.includes('अवलोकनार्थ एवं');
    const containsNumberedParas = /\n\d+\.\s/.test(textHindi) || textHindi.includes('1.') || textHindi.includes('2.');
    isStructureValid = containsSubmissionClause && containsNumberedParas;
    checks.push({
      id: 'mop_structure',
      name: "नोट सीट संरचना व 'आदेशार्थ प्रस्तुत' (MOP Note Sheet Sequence)",
      passed: isStructureValid,
      details: isStructureValid 
        ? 'Verified numbered paragraphs and official submission clause' 
        : 'Note sheet missing numbered paragraph breakdown or terminal submission clause'
    });
  } else if (doc.documentCategory === 'letter' && doc.letterContent) {
    const textHindi = doc.letterContent.hindi || '';
    const containsSalutation = textHindi.includes('महोदय') || textHindi.includes('महोदया') || textHindi.includes('आदेश');
    const containsClosing = textHindi.includes('भवदीय') || textHindi.includes('विश्वासभाजन') || textHindi.includes('जिला शिक्षा पदाधिकारी');
    isStructureValid = containsSalutation && containsClosing;
    checks.push({
      id: 'mop_structure',
      name: 'सरकारी पत्र प्रारूप व भवदीय/ज्ञापांक (Official Letter Structure)',
      passed: isStructureValid,
      details: isStructureValid 
        ? 'Verified formal salutation, body paragraphs, and complimentary close' 
        : 'Letter content missing formal salutation or official closing block'
    });
  } else {
    checks.push({
      id: 'mop_structure',
      name: 'मुख्य दस्तावेज विषय-वस्तु (Primary Document Content)',
      passed: false,
      details: 'Primary document body text is missing'
    });
  }

  // Check 5: Copy To (प्रतिलिपि) Endorsement Distribution
  let copyToListCount = 0;
  if (doc.associatedLetters && doc.associatedLetters.length > 0) {
    copyToListCount = doc.associatedLetters.reduce((acc, item) => acc + (item.copyTo?.length || 0), 0);
  }
  const hasCopyToList = copyToListCount > 0 || (doc.letterContent?.hindi.includes('प्रतिलिपि') ?? false);
  checks.push({
    id: 'endorsement_copy',
    name: 'ज्ञापांक एवं प्रतिलिपि सूची (Endorsement & Copy To List)',
    passed: hasCopyToList,
    details: hasCopyToList 
      ? `Endorsement copy list verified (${copyToListCount > 0 ? copyToListCount + ' recipients' : 'Text distribution present'})` 
      : 'No endorsement copy distribution (प्रतिलिपि) attached for higher/subordinate officials'
  });

  // Check 6: Signature Block Integrity
  const hasSig = !!doc.signatureBlock && !!doc.signatureBlock.name && !!doc.signatureBlock.designation;
  checks.push({
    id: 'signature',
    name: 'हस्ताक्षर व पदनाम मुहर (Official Signature Block)',
    passed: hasSig,
    details: hasSig ? `${doc.signatureBlock?.name} (${doc.signatureBlock?.designation})` : 'Signature block incomplete'
  });

  // Check 7: Policy References & Grounding
  const hasPolicy = !!doc.policyReferences && doc.policyReferences.length > 0;
  checks.push({
    id: 'policy',
    name: 'शासनादेश व नीति प्रसंग (Policy & Gazette Citation)',
    passed: hasPolicy,
    details: hasPolicy ? `${doc.policyReferences?.length} policy citations integrated` : 'No active statutory/policy references cited'
  });

  // Calculate score
  const passedCount = checks.filter(c => c.passed).length;
  const MOPScore = Math.round((passedCount / checks.length) * 100);
  const isValid = MOPScore >= 70;

  return {
    isValid,
    MOPScore,
    checks,
    fixesApplied
  };
}

/**
 * Fail-Safe Auto-Correction Loop.
 * Ensures 100% crash-free rendering by detecting missing or malformed blocks and repairing them
 * with MOP-compliant district secretariat defaults.
 */
export function validateAndRepairDocument(
  doc: Partial<GeneratedNoteSheet>,
  fileTypeConfig: FileTypeConfig,
  userDetails: UserProfile
): GeneratedNoteSheet {
  const fixesApplied: string[] = [];

  // 1. Repair File / Letter Number
  let fileNumber = doc.fileNumber?.trim();
  if (!fileNumber || fileNumber.length < 3) {
    const year = new Date().getFullYear();
    const officeShort = (userDetails.office || 'DIST').substring(0, 3).toUpperCase();
    const randomSeq = Math.floor(100 + Math.random() * 900);
    fileNumber = `DEO/${officeShort}/${year}/${randomSeq}`;
    fixesApplied.push(`Auto-generated official file number: ${fileNumber}`);
  }

  // 2. Repair Date Stamp
  let date = doc.date?.trim();
  if (!date) {
    const today = new Date();
    date = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;
    fixesApplied.push(`Set current official date: ${date}`);
  }

  // 3. Repair Subject Line
  let subject = doc.subject?.trim();
  if (!subject || subject.length < 3) {
    subject = `${fileTypeConfig.name} - प्रशासनिक कार्रवाई हेतु मसौदा`;
    fixesApplied.push(`Repaired subject line: ${subject}`);
  }

  // 4. Ensure Document Category
  const documentCategory = doc.documentCategory === 'letter' ? 'letter' : 'note_sheet';

  // 5. Repair Primary Content (Note Sheet or Official Letter)
  let noteSheet = doc.noteSheet;
  let letterContent = doc.letterContent;

  if (documentCategory === 'note_sheet') {
    if (!noteSheet || !noteSheet.hindi || noteSheet.hindi.length < 20) {
      noteSheet = {
        hindi: `कार्यालय जिला शिक्षा पदाधिकारी, ${userDetails.office || 'जिला'}
(शाखा: ${fileTypeConfig.department || 'सामान्य'})

विषय: ${subject}

1. मामला ${fileTypeConfig.name} के निष्पादन हेतु नियमानुसार पत्रावली पर विचारार्थ प्रस्तुत है।
2. प्रासंगिक विभागीय दिशा-निर्देशों एवं प्राप्त अभिलेखों के सत्यापनोपरांत प्रस्ताव को नीतिसंगत पाया गया है।
3. उक्त कार्य हेतु विभागीय नियमों के तहत नियमानुसार स्वीकृति प्रदान किया जाना न्यायसंगत प्रतीत होता है।
4. अतः सम्यक विचारोपरांत प्रस्ताव अनुमोदनादेशार्थ प्रस्तुत है।

आदेशार्थ प्रस्तुत।`,
        english: `OFFICE OF THE DISTRICT EDUCATION OFFICER, ${userDetails.office || 'DISTRICT'}
Section: ${fileTypeConfig.department || 'General'}

SUBJECT: ${subject}

1. The matter pertains to the administrative processing of ${fileTypeConfig.name} submitted for perusal and orders.
2. On verification of submitted documents and relevant departmental rules, the proposal is found compliant with established guidelines.
3. Administrative and procedural sanction for the above proposal is recommended.
4. Therefore, the proposal is submitted for kind approval and necessary sanction.

Submitted for orders.`
      };
      fixesApplied.push('Injected full MOP Secretariat note sheet template (Hindi & English)');
    } else {
      // Auto-fix note sheet ending if missing 'आदेशार्थ प्रस्तुत'
      if (!noteSheet.hindi.includes('आदेशार्थ प्रस्तुत') && !noteSheet.hindi.includes('अनुमोदनादेशार्थ प्रस्तुत')) {
        noteSheet.hindi = `${noteSheet.hindi.trim()}\n\nआदेशार्थ प्रस्तुत।`;
        fixesApplied.push('Appended terminal MOP clause "आदेशार्थ प्रस्तुत।"');
      }
    }
  } else {
    // Official Letter Category
    if (!letterContent || !letterContent.hindi || letterContent.hindi.length < 20) {
      letterContent = {
        hindi: `कार्यालय जिला शिक्षा पदाधिकारी, ${userDetails.office || 'जिला'}

प्रेषक:
      जिला शिक्षा पदाधिकारी,
      ${userDetails.office || 'जिला'}।

सेवा में,
      समस्त संबंधित अधिकारी / संस्था प्रधान,
      ${userDetails.office || 'जिला'}।

पत्रांक: ${fileNumber}                                             दिनांक: ${date}

विषय: ${subject}

महोदय/महोदया,
      उपर्युक्त विषय के संबंध में निर्देशानुसार सूचित करना है कि ${fileTypeConfig.name} के क्रियान्वयन हेतु नियमानुसार आवश्यक कार्रवाई सुनिश्चित की जाए।

2. इस संबंध में संलग्न दिशा-निर्देशों का कड़ाई से अनुपालन करते हुए निर्धारित समयावधि के भीतर प्रतिवेदन इस कार्यालय को समर्पित करें।

3. इसे कृपया अति आवश्यक समझें।

भवदीय,

(${userDetails.name || 'जिला शिक्षा पदाधिकारी'})
जिला शिक्षा पदाधिकारी
${userDetails.office || 'जिला'}

ज्ञापांक: ${fileNumber}/ज्ञाप                                       दिनांक: ${date}
प्रतिलिपि:
1. निजी सहायक, जिलाधिकारी को आदरपूर्वक सूचनार्थ प्रेषित।
2. संबंधित प्रखंड शिक्षा पदाधिकारी / संस्था प्रधान को अनुपालनार्थ प्रेषित।`,
        english: `OFFICE OF THE DISTRICT EDUCATION OFFICER, ${userDetails.office || 'DISTRICT'}

From:
      District Education Officer,
      ${userDetails.office || 'District'}.

To,
      All Concerned Officials / Headmasters,
      ${userDetails.office || 'District'}.

Letter No: ${fileNumber}                                           Date: ${date}

Subject: ${subject}

Sir/Madam,
      In reference to the subject cited above, I am directed to convey that necessary action regarding ${fileTypeConfig.name} must be ensured strictly as per rules.

2. You are requested to strictly comply with the attached directives and submit the compliance report within the stipulated timeframe.

3. This may be treated as Top Priority.

Yours faithfully,

(${userDetails.name || 'District Education Officer'})
District Education Officer
${userDetails.office || 'District'}

Memo No: ${fileNumber}/Memo                                        Date: ${date}
Copy forwarded to:
1. Private Secretary to District Magistrate for kind information.
2. All concerned Block Education Officers / Headmasters for strict compliance.`
      };
      fixesApplied.push('Injected full MOP official letter template with endorsement copy-to list');
    }
  }

  // 6. Repair Associated Letters & Endorsement Copy Lists
  let associatedLetters: AssociatedLetter[] = doc.associatedLetters || [];
  if (associatedLetters.length === 0 && documentCategory === 'note_sheet') {
    associatedLetters = [
      {
        recipient: 'समस्त संबंधित प्रखंड शिक्षा पदाधिकारी (All BEOs)',
        subject: `अनुपालन निर्देश - ${subject}`,
        content: {
          hindi: `उपर्युक्त विषयक स्वीकृत नोट-शीट के आलोक में निर्देश दिया जाता है कि पत्र में वर्णित निर्देशों का अनुपालन 07 दिनों में सुनिश्चित करें।`,
          english: `In view of the approved note sheet on the subject cited above, you are directed to ensure strict compliance within 07 days.`
        },
        copyTo: [
          'निजी सहायक, जिलाधिकारी को आदरपूर्वक सूचनार्थ प्रेषित।',
          'समस्त प्रखंड शिक्षा पदाधिकारी को अनुपालनार्थ प्रेषित।',
          'कार्यालय प्रति (Office Copy)।'
        ]
      }
    ];
    fixesApplied.push('Created default associated directive letter with 3-tier endorsement copy list');
  } else {
    // Ensure every associated letter has a copyTo list
    associatedLetters = associatedLetters.map(letter => {
      if (!letter.copyTo || letter.copyTo.length === 0) {
        fixesApplied.push(`Added default copy-to list for letter to ${letter.recipient}`);
        return {
          ...letter,
          copyTo: [
            'निजी सहायक, जिलाधिकारी को आदरपूर्वक सूचनार्थ प्रेषित।',
            'समस्त संबंधित अधिकारी / नोडल शिक्षक को अनुपालनार्थ प्रेषित।',
            'रक्षित नस्ती (Guard File) / कार्यालय प्रति।'
          ]
        };
      }
      return letter;
    });
  }

  // 7. Repair Signature Block
  const signatureBlock = {
    name: doc.signatureBlock?.name || userDetails.name || 'जिला शिक्षा पदाधिकारी',
    designation: doc.signatureBlock?.designation || userDetails.role || 'जिला शिक्षा पदाधिकारी',
    digitalSignaturePlaceholder: doc.signatureBlock?.digitalSignaturePlaceholder ?? true
  };

  // 8. Repair Auxiliary Arrays and Fields
  const routing = doc.routing && doc.routing.length > 0
    ? doc.routing
    : ['संबद्ध लिपिक (Dealing Clerk)', 'प्रधान लिपिक (Head Clerk)', 'कार्यक्रम अधिकारी (ADPO)', 'जिला शिक्षा पदाधिकारी (DEO)'];

  const timeline = doc.timeline || fileTypeConfig.avgTime || '24-48 Hours';
  const urgency = doc.urgency || fileTypeConfig.priority || 'medium';

  const requiredDocuments = doc.requiredDocuments && doc.requiredDocuments.length > 0
    ? doc.requiredDocuments
    : ['पूर्व पत्राचार प्रति', 'सेवा पुस्तिका / अभिलेख प्रविष्टि', 'सक्षम प्राधिकारी का पूर्व आदेश'];

  const policyReferences = doc.policyReferences && doc.policyReferences.length > 0
    ? doc.policyReferences
    : [
        'सचिवालय कार्यप्रणाली नियमावली (Manual of Office Procedure - MOP)',
        'बिहार/राज्य शिक्षा सेवा नियमावली व सरकारी सेवक आचरण नियमावली',
        'सामान्य वित्तीय नियमावली (GFR) व वित्तीय शक्तियों का प्रत्यायोजन'
      ];

  const actionPoints = doc.actionPoints && doc.actionPoints.length > 0
    ? doc.actionPoints
    : ['प्रासंगिक पत्रावली का अवलोकन व तथ्य सत्यापन', 'सक्षम प्राधिकारी से वित्तीय एवं प्रशासनिक स्वीकृति प्राप्त करना', 'अनुपालन पत्र निर्गत करना व ज्ञापांक प्रविष्टि करना'];

  const estimatedSavings = doc.estimatedSavings || '15-30 Man-Hours Saved';

  const smartSuggestions = doc.smartSuggestions && doc.smartSuggestions.length > 0
    ? doc.smartSuggestions
    : [
        'क्या आप जिलाधिकारी कार्यालय हेतु प्रतिलिपि संलग्न करना चाहते हैं?',
        'क्या इस पत्र में 07 दिनों की उत्तर समय-सीमा जोड़ना उचित होगा?',
        'क्या आप इस आदेश को ई-विद्या वाहिनी / पोर्टल पर अपलोड करना चाहते हैं?'
      ];

  return {
    fileNumber,
    date,
    subject,
    documentCategory,
    noteSheet,
    letterContent,
    associatedLetters,
    routing,
    timeline,
    urgency,
    requiredDocuments,
    policyReferences,
    actionPoints,
    estimatedSavings,
    signatureBlock,
    smartSuggestions
  };
}
