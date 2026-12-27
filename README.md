# कार्यालय सहायक (Office AIsistant)

Hindi–English letter drafting, letter pads, signatures and registers for government offices.
सरकारी कार्यालयों के लिए पत्र-लेखन, लेटर पैड, हस्ताक्षर, निर्गत/आवक पंजी।

## चलाना (Run)

Node 22.13 or later (Node 20 also works without office mode).

```bash
npm install
cp .env.example .env      # optional: add GEMINI_API_KEY for AI
npm run build && npm start    # http://localhost:3000
npm run dev                   # development
npm test && npm run lint
```

Signature encryption and backups use Web Crypto, which browsers allow only on **HTTPS or localhost**.
For other computers on the office network, put the server behind HTTPS.

## कार्यालय मोड (Office mode): साझा पंजी, लॉगिन, भूमिकाएँ

Without this, each browser keeps its own register. To share one register between computers:

1. On the office server, set `OFFICE_DATA_DIR=./data` in `.env` and run `npm start`.
2. The server window prints a **set-up code**. Open the app, enter it and create the administrator.
3. In Settings, fill in the letter pad and signatories, then add users. Link each officer to their post.
4. If a browser already held a register, sign in there as administrator and use **आयात (Import)** once.

| भूमिका (Role) | Can do |
|---|---|
| लिपिक (Clerk) | Draft, issue approved letters, diary, file index |
| अधिकारी (Officer) | Also cancel entries, open classified letters, and approve letters of the post they are linked to |
| प्रशासक (Administrator) | Users, letter pads, signatories, cancel. Approves only if linked to a post |

- The server allots numbers in one transaction, so two computers cannot get the same number.
- If two people edit one draft, the second person's text is kept as a separate copy.
- The database is `data/office.db`. A copy is written to `data/backups` once a day and 30 are kept. **Copy that folder to another disk**; the files are not encrypted.
- To restore: stop the server, delete `office.db-wal` and `office.db-shm`, replace `office.db` with a backup, start again.
- Forgotten password: an administrator resets it, or run `npm run reset-password -- username` on the server.
- Use HTTPS (for example nginx, with `TRUST_PROXY=1`). On plain HTTP, passwords cross the network readable and signature images do not work.

## कार्यप्रवाह (Workflow)

1. **लेटर पैड (Letter pad)**: office name in both languages, address, logo, number series.
2. **हस्ताक्षर (Signature)**: draw or upload; it is encrypted with the officer's PIN.
3. **नया (New)**: pick a template and fill every `[कोष्ठक]`. Approval stays blocked while any remain.
4. **अनुमोदन (Approve)**: the text locks. **निर्गत (Issue)**: the next number is taken from the dispatch register and the letter locks for good. Corrections go out as a corrigendum.
5. **प्रिंट / PDF** (choose A4, scale 100%, no browser headers) or **Word**.
6. **बैकअप (Backup)** from Settings, regularly (in office mode the server does it daily).

## संरचना (Architecture)

| Path | Role |
|---|---|
| `src/studio/blocks.ts` | Turns a letter into blocks. Preview, print, Word and the hash all use it |
| `src/studio/Pages.tsx`, `letter.css` | A4 pages, measured pagination, print |
| `src/studio/docx.ts` | Word export with native numbering, tables and Devanagari fonts |
| `src/studio/templates.ts` | Bilingual templates, glossary, phrases |
| `src/studio/check.ts` | Checks before approval |
| `src/studio/register.ts` | Register types, numbering, letter hash, hash-chained audit trail |
| `src/studio/ops.ts` | Every change to letters and registers; used by both modes |
| `src/studio/office.ts` | Runs those changes in this browser or on the office server |
| `server/office.ts`, `clean.ts` | Office mode: SQLite, logins, roles, input checks |
| `src/lib/hindi.ts` | Roman→Hindi, Kruti Dev→Unicode, dates, amounts in words |
| `src/lib/vault.ts`, `store.ts` | Encryption; IndexedDB storage |
| `src/lib/pii.ts` | Masks Aadhaar, PAN, phone numbers etc. before AI calls |
| `server/` | Express API to Gemini: key stays here, origin check, access code, rate limit |

## सुरक्षा और सीमाएँ (Security and limits)

- Letters and registers stay in **this browser** (or, in office mode, on the office server), unencrypted. Lock the computer; use backups. Only signature images and backup files are encrypted.
- Without office mode, registers are **not shared between computers** and there are no logins: give each computer its own section code, or numbers will repeat.
- In office mode only the officer linked to a post can approve its letters or print their signature image. Whoever controls the server machine can still read and change the data.
- Classified letters are hidden from other clerks and administrators, but this is not an accredited system for classified work.
- A signature image is **not** a DSC or Aadhaar eSign. Sign the PDF separately where the law or your office needs that.
- The verification code shows whether a letter matches this browser's register. It does not prove authority to outsiders.
- AI requests go to Google Gemini. ID numbers in **text** are masked; names, and anything inside **photos or voice**, are not. Do not send classified material.
- Margins, form layouts and retention periods are editable defaults based on common practice. They have **not** been checked against CSMOP or a state manual.
- The State Emblem is not bundled, because its use is regulated. Upload it only if your office is authorised.

See [docs/PLUGINS_AND_SKILLS.md](docs/PLUGINS_AND_SKILLS.md) for suggested Claude plugins and skills.
