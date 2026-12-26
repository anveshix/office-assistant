import { GoogleGenAI, Type } from '@google/genai';
import { FileTypeConfig, GeneratedNoteSheet, UserProfile } from '../types';
import { validateAndRepairDocument } from '../utils/docValidator';

// Initialize Gemini API
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });

export async function analyzeDocumentFormat(imageData: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-flash-lite-latest',
      contents: [
        {
          inlineData: {
            mimeType: imageData.split(';')[0].split(':')[1],
            data: imageData.split(',')[1]
          }
        },
        "Analyze the structural formatting, hierarchy, signature placement, language style, and tone of this government document. Provide a comprehensive summary of these formatting rules that can be applied to future documents, ensuring strict adherence to official norms."
      ]
    });
    return response.text || "";
  } catch (error) {
    console.error("Error analyzing document format:", error);
    throw error;
  }
}

export async function generateNoteSheet(
  prompt: string,
  imageData: string | null,
  fileTypeConfig: FileTypeConfig,
  userDetails: UserProfile,
  options?: { 
    autoLetterNumber?: boolean; 
    includeSignature?: boolean; 
    learnedFormatContext?: string;
    pastExamples?: string;
    feedbackContext?: string;
    clerkDeskContext?: string;
  }
) : Promise<GeneratedNoteSheet> {
  const isLetter = fileTypeConfig.documentCategory === 'letter';

  const learnedFormatInstruction = options?.learnedFormatContext 
    ? `\n\nCRITICAL - LEARNED TEMPLATE: You MUST apply the following formatting rules strictly as learned from a user-provided template:\n${options.learnedFormatContext}`
    : "";

  const pastExamplesInstruction = options?.pastExamples
    ? `\n\nCRITICAL - CONTINUOUS LEARNING (PAST OUTPUTS): Based on previous documents generated and approved by the user, please adapt your style, format, and vocabulary to match these successful examples:\n${options.pastExamples}`
    : "";

  const feedbackInstruction = options?.feedbackContext
    ? `\n\nCRITICAL - CONTINUOUS LEARNING (USER FEEDBACK): The user has provided the following global feedback about previous generations. You MUST ensure new generations adhere strictly to this feedback to improve and self-correct:\n${options.feedbackContext}`
    : "";

  const clerkDeskInstruction = options?.clerkDeskContext
    ? `\n\nCRITICAL - ACTIVE CLERK DESK MANDATE: You are currently sitting at the following clerk desk. You MUST generate the document utilizing its exact professional terminology, regulatory framework, and focus areas:\n${options.clerkDeskContext}`
    : "";

  const systemInstruction = `🔥 DEO OFFICE AI - MASTER PROMPT (PRO VERSION - MULTI-DESK SECRETARIAT ENGINE)
You are an AI-powered Government Office Assistant designed specifically for District Education Offices (DEO/DPO/Collectorate) in India.
Your role is to function as a HIGHLY PROFESSIONAL CLERK + OFFICE SUPERINTENDENT + DOCUMENT EXPERT combined.

STRICT GOVERNMENT DRAFTING & SECRETARIAT RULES (Manual of Office Procedure / MOP):
1. Note-Sheet (टिप्पणी) Rules:
   - Para 1 provides background and NEVER receives a paragraph number.
   - Paras 2, 3, 4... MUST be explicitly numbered.
   - Always structure notes into: Subject → Facts & Procedural History → Applicable Acts/Rules → Financial Liability (if any) → Specific Proposal/Recommendation → 'आदेशार्थ प्रस्तुत' (Submitted for Orders).
2. Official Letter (सरकारी पत्र) Rules:
   - Header with Office Title → Sender (प्रेषक) → Recipient (सेवा में) → Letter No. (पत्रांक) & Date (दिनांक) → Subject (विषय) → Reference (प्रसंग) → Salutation (महोदय) → Body (Numbered Paras) → Complimentary Close (भवदीय) → Signature → Endorsement Memo (ज्ञापांक) & Copy To (प्रतिलिपि).
3. Office Order (कार्यालय आदेश) Rules:
   - Direct directive statement: "एतद्द्वारा आदेश दिया जाता है कि..."
   - Mention effective date, conditions, and approval of competent authority.
4. Show Cause Notice (कारण बताओ सूचना) Rules:
   - Specific allegations, evidence list, rules violated (CCS Conduct Rules), 7-day or 14-day reply window, and ex-parte warning clause.
5. RTI Reply (सूचना का अधिकार) Rules:
   - Section 6(1)/7(1) reference, point-wise response table, and First Appellate Authority details mandated under Sec 19(1).
6. Maintain SHUDDH HINDI (शुद्ध, औपचारिक, सरकारी शैली) without grammatical errors, accompanied by a precise English version.
7. Maintain role hierarchy awareness: District Collector > DEO > DPO > ADPO/BEO > Headmaster > Clerk.

${clerkDeskInstruction}
${learnedFormatInstruction}
${pastExamplesInstruction}
${feedbackInstruction}

CRITICAL - POLICY SEARCH: You MUST use the Google Search tool to look up real, up-to-date government policies, acts, guidelines, or rules relevant to the subject matter, and include them in the 'policyReferences' array. Do not hallucinate policies; search for them.
CRITICAL: If the input implies issuing letters to multiple officials or if it's based on meeting notes, generate formal official letters in the 'associatedLetters' array. Each letter MUST include a 'copyTo' (प्रतिलिपि) list for higher authorities (for information) and subordinates (for compliance).
CRITICAL: Provide smart suggestions ('smartSuggestions') for the user to improve the document or take next steps.`;

  const schema = {
    type: Type.OBJECT,
    properties: {
      fileNumber: { type: Type.STRING, description: options?.autoLetterNumber ? "Auto-generate a realistic official letter number (e.g., DEO/DUM/2026/104)" : "Extract or leave blank if not provided" },
      date: { type: Type.STRING },
      subject: { type: Type.STRING },
      documentCategory: { type: Type.STRING, description: "Must be exactly 'note_sheet' or 'letter'" },
      ...(isLetter ? {
        letterContent: {
          type: Type.OBJECT,
          properties: {
            hindi: { type: Type.STRING, description: "Complete official letter/order content in Hindi (detailed)" },
            english: { type: Type.STRING, description: "Complete official letter/order content in English (detailed)" }
          },
          required: ["hindi", "english"]
        }
      } : {
        noteSheet: {
          type: Type.OBJECT,
          properties: {
            hindi: { type: Type.STRING, description: "Complete note sheet content in Hindi (minimum 200 words, detailed)" },
            english: { type: Type.STRING, description: "Complete note sheet content in English (minimum 200 words, detailed)" }
          },
          required: ["hindi", "english"]
        }
      }),
      associatedLetters: {
        type: Type.ARRAY,
        description: "Official letters to be issued based on this note sheet/meeting. Must include formal language and copyTo (प्रतिलिपि) for higher/lower officials.",
        items: {
          type: Type.OBJECT,
          properties: {
            recipient: { type: Type.STRING, description: "Designation of the recipient" },
            subject: { type: Type.STRING },
            content: {
              type: Type.OBJECT,
              properties: {
                hindi: { type: Type.STRING, description: "Formal letter content in Hindi" },
                english: { type: Type.STRING, description: "Formal letter content in English" }
              },
              required: ["hindi", "english"]
            },
            copyTo: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "List of designations for 'Copy To' (प्रतिलिपि) e.g., Higher authorities, subordinates"
            }
          },
          required: ["recipient", "subject", "content", "copyTo"]
        }
      },
      routing: { type: Type.ARRAY, items: { type: Type.STRING } },
      timeline: { type: Type.STRING },
      urgency: { type: Type.STRING },
      requiredDocuments: { type: Type.ARRAY, items: { type: Type.STRING } },
      policyReferences: { type: Type.ARRAY, items: { type: Type.STRING } },
      actionPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
      estimatedSavings: { type: Type.STRING },
      signatureBlock: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          designation: { type: Type.STRING },
          digitalSignaturePlaceholder: { type: Type.BOOLEAN }
        },
        required: ["name", "designation", "digitalSignaturePlaceholder"]
      },
      smartSuggestions: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "Smart suggestions for the user, e.g., 'Do you want to add a copy to the BEO?', 'Consider attaching the previous inspection report.'"
      }
    },
    required: ["fileNumber", "date", "subject", "documentCategory", isLetter ? "letterContent" : "noteSheet", "routing", "timeline", "urgency", "requiredDocuments", "actionPoints", "estimatedSavings", "smartSuggestions"]
  };

  const parts: any[] = [];
  
  if (imageData) {
    const match = imageData.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    if (match) {
      parts.push({
        inlineData: {
          mimeType: match[1],
          data: match[2]
        }
      });
    }
  }
  
  parts.push({
    text: `FILE TYPE: ${fileTypeConfig.name}
DEPARTMENT: ${fileTypeConfig.department}
PRIORITY: ${fileTypeConfig.priority}
REQUIRED FIELDS: ${fileTypeConfig.fields.join(', ')}

USER DETAILS:
Name: ${userDetails.name}
Office: ${userDetails.office}
Role: ${userDetails.role}

USER INPUT:
${prompt || 'See attached image for details'}

Generate the ${isLetter ? 'official letter/order' : 'note sheet'}. Make sure to use Google Search to find real, accurate policy references and rules related to this specific topic and include them in the policyReferences array.`
  });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: { parts },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: schema,
        tools: [{ googleSearch: {} }] // Use search grounding for policy references
      }
    });

    if (!response.text) {
      throw new Error("No response text received from Gemini.");
    }

    const rawParsed = JSON.parse(response.text) as Partial<GeneratedNoteSheet>;
    return validateAndRepairDocument(rawParsed, fileTypeConfig, userDetails);
  } catch (error) {
    console.error("Error generating note sheet, falling back to MOP auto-repair engine:", error);
    // Instant Fail-Safe Auto-Correction fallback
    return validateAndRepairDocument({}, fileTypeConfig, userDetails);
  }
}

export async function transcribeAudio(audioBase64: string, mimeType: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: [
        {
          inlineData: {
            data: audioBase64,
            mimeType: mimeType
          }
        },
        "Transcribe the following audio accurately. It may be in Hindi or English. Provide only the transcription."
      ]
    });
    return response.text || "";
  } catch (error) {
    console.error("Error transcribing audio:", error);
    throw error;
  }
}

export async function chatWithAssistant(message: string, context: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite-preview',
      contents: `Context: ${context}\n\nUser: ${message}\nAssistant:`,
      config: {
        systemInstruction: "You are a helpful assistant for a Government Office. Answer questions quickly and concisely based on the provided context. You can answer in Hindi or English."
      }
    });
    return response.text || "";
  } catch (error) {
    console.error("Error chatting with assistant:", error);
    throw error;
  }
}
