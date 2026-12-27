# कार्यालय सहायक (Office AIsistant)

Hindi–English letter drafting, letter pads, signatures and registers for government offices.
सरकारी कार्यालयों के लिए पत्र-लेखन, लेटर पैड, हस्ताक्षर, निर्गत/आवक पंजी।

## चलाना (Run)

Node 20 or later.

```bash
npm install
cp .env.example .env      # optional: add GEMINI_API_KEY for AI
npm run build && npm start    # http://localhost:3000
npm run dev                   # development
npm test && npm run lint
```

Signature encryption and backups use Web Crypto, which browsers allow only on **HTTPS or localhost**.
For other computers on the office network, put the server behind HTTPS.

## कार्यप्रवाह (Workflow)

1. **लेटर पैड (Letter pad)**: office name in both languages, address, logo, number series.
2. **हस्ताक्षर (Signature)**: draw or upload; it is encrypted with the officer's PIN.
3. **नया (New)**: pick a template and fill every `[कोष्ठक]`. Approval stays blocked while any remain.
4. **अनुमोदन (Approve)**: the text locks. **निर्गत (Issue)**: the next number is taken from the dispatch register and the letter locks for good. Corrections go out as a corrigendum.
5. **प्रिंट / PDF** (choose A4, scale 100%, no browser headers) or **Word**.
6. **बैकअप (Backup)** from Settings, regularly.

## संरचना (Architecture)

| Path | Role |
|---|---|
| `src/studio/blocks.ts` | Turns a letter into blocks. Preview, print, Word and the hash all use it |
| `src/studio/Pages.tsx`, `letter.css` | A4 pages, measured pagination, print |
| `src/studio/docx.ts` | Word export with native numbering, tables and Devanagari fonts |
| `src/studio/templates.ts` | Bilingual templates, glossary, phrases |
| `src/studio/check.ts` | Checks before approval |
| `src/studio/register.ts` | Dispatch, diary, file index, hash-chained audit trail |
| `src/lib/hindi.ts` | Roman→Hindi, Kruti Dev→Unicode, dates, amounts in words |
| `src/lib/vault.ts`, `store.ts` | Encryption; IndexedDB storage |
| `src/lib/pii.ts` | Masks Aadhaar, PAN, phone numbers etc. before AI calls |
| `server/` | Express API to Gemini: key stays here, origin check, access code, rate limit |

## सुरक्षा और सीमाएँ (Security and limits)

- Letters and registers stay in **this browser**, unencrypted, as on any office computer. Lock the computer; use backups. Only signature images and backup files are encrypted.
- Registers are **not shared between computers**. Give each computer its own section code, or numbers will repeat.
- There is no login or user role. The PIN protects the signature image; it is not proof of who approved.
- A signature image is **not** a DSC or Aadhaar eSign. Sign the PDF separately where the law or your office needs that.
- The verification code shows whether a letter matches this browser's register. It does not prove authority to outsiders.
- AI requests go to Google Gemini. ID numbers in **text** are masked; names, and anything inside **photos or voice**, are not. Do not send classified material.
- Margins, form layouts and retention periods are editable defaults based on common practice. They have **not** been checked against CSMOP or a state manual.
- The State Emblem is not bundled, because its use is regulated. Upload it only if your office is authorised.

See [docs/PLUGINS_AND_SKILLS.md](docs/PLUGINS_AND_SKILLS.md) for suggested Claude plugins and skills.
