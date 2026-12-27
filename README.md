# Office Assistant (कार्यालय सहायक)

Drafting, approval, dispatch, diary, file index and monitoring for district offices: DEO, DSE, DC / DM, SDO and block offices. Screens are in English with Hindi in brackets. Letters are written in Hindi or English.

## What it does

| Work | How |
|---|---|
| Drafting (प्रारूपण) | 45 ready formats in both languages: letter, D.O., O.M., order, circular, note, minutes, show cause, RTI, allotment and more. Amounts are written in words. Blanks are highlighted and stop approval |
| Approval (अनुमोदन) | Draft, send, approve or return with a remark. A signature given on paper can be recorded as such |
| Dispatch (निर्गत पंजी) | The letter number is given only at dispatch, in series, with no gaps. An issued letter is locked. A cancelled number stays in the register |
| Letters received (आगत पंजी) | Diary number, section, person, due date. RTI (30 days) and CPGRAMS grievances (21 days) get a due date by themselves |
| Files (संचिका पंजी) | File number, index head, rack, movement from desk to desk, retention and review date |
| Monitoring (अनुश्रवण) | Late letters, pending by section, replies not received (with a ready reminder), files stuck at a desk |
| Output | A4 print or PDF, Word (.docx), registers as print or Excel (CSV) |
| Records | Scans of PDF, JPG, PNG; confidential papers; an audit log that cannot be edited; one-click backup |

AI (Google Gemini) is optional. With a key it rewrites drafts, reads scanned letters, takes dictation and searches for rules. Without a key everything else works.

## Start

Needs Node.js 22.13 or later, or Docker.

```sh
cp .env.example .env      # optional settings
docker compose up -d --build
docker compose logs office   # shows the first-time setup code
```

Without Docker:

```sh
npm ci && npm run build && npm start
```

Open http://SERVER:3000, enter the setup code, choose the office type and create the administrator. Then:

1. Settings, Running numbers: enter the next numbers of your paper registers.
2. Settings, Office: check the letterhead, signatories and section codes.
3. Settings, Users: add one login for each person. Do not share logins.

## Deploying

- **Run one copy on a machine with a permanent disk**: an office PC or server, a State Data Centre VM, or any VPS. Data is one SQLite file, so Vercel, Netlify and Cloud Run without a mounted disk will lose it.
- **Use https** for anything beyond one trusted LAN. Put Caddy or nginx in front and set `TRUST_PROXY=1`. The microphone also needs https.
- **Back up daily**: Settings, Backup. To restore, stop the program, replace `office.db` (delete `office.db-wal` and `office.db-shm`) and start it again.
- **AI and privacy**: text sent to Gemini has phone, Aadhaar, account numbers and e-mail hidden, but names remain. Scans and audio are sent as they are. Get the approval of your office before switching AI on.

This is not NIC e-Office and does not connect to it, to CPGRAMS or to the RTI portal. It does not apply digital signatures.

## Before relying on a format

State rules differ. Have the establishment and accounts sections check the formats once, above all suspension, pension and allotment orders. Rule numbers are asked for, not assumed.

## Development

```sh
npm run dev     # http://localhost:3000
npm run lint    # types, code rules and accessibility
npm test
```

| Path | Contents |
|---|---|
| `src/shared` | Formats, page layout and checks, used by browser and server |
| `src/pages` | Screens |
| `server` | API, sign-in, database, AI |

Built on open source: React, Express, SQLite, docx, Tailwind CSS, Lucide and Noto Devanagari fonts.
