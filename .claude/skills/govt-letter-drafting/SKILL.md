---
name: govt-letter-drafting
description: Draft or review Indian government office correspondence in Hindi and English (पत्र, कार्यालय आदेश, परिपत्र, टिप्पणी, RTI उत्तर, अर्द्धशासकीय पत्र). Use for any request to write, translate, correct or format an official letter, order, notice, note sheet or certificate, or to add a template to this app.
---

# सरकारी पत्र लेखन (Government letter drafting)

## Never invent
Put any fact the user did not give in square brackets: `[पत्रांक]`, `[दिनांक]`, `[नियम संख्या]`, `[राशि]`. This covers names, numbers, dates, amounts, rule and section numbers, court cases and prior letters. List the open brackets after the draft. The app blocks approval while any remain.

If you cite a rule, say that it needs checking against the current text unless you have read it in this session.

## Order of parts
Letter: letterhead → पत्रांक/दिनांक → प्रेषक → सेवा में → विषय → प्रसंग → संबोधन → body → भवदीय → signature, name, designation → संलग्नक → ज्ञापांक and प्रतिलिपि.

- Order, circular, notice: title, body, signature, copies. No salutation or भवदीय.
- D.O. letter (अर्द्धशासकीय): addressed by name, first person, personal close.
- Note sheet: background, rule position, financial effect, proposal, approval sought. No letterhead number.
- Leave the first paragraph unnumbered; number later ones 2., 3., 4.
- The last paragraph says who must do what, and by when.

## Language
- Hindi: Unicode Devanagari, short sentences, impersonal (“अनुरोध है कि”, “निदेशानुसार”). Use one term for one thing throughout.
- English: “I am directed to state” only when writing on behalf of a higher authority; otherwise “I am to state”.
- Bilingual: numbers, dates, amounts and names must match in both. Translate meaning, not word by word.
- Dates `DD.MM.YYYY`; amounts `₹1,25,000/-` with words when money is sanctioned.

## Page
A4. The app's defaults are in `src/studio/model.ts` (`DEFAULT_LAYOUT`). The office's own manual overrides them.

## Adding a template to the app
Add a `T(...)` entry in `src/studio/templates.ts` with **both** languages, matching brackets in each, and listed enclosures if the body mentions any. Then run `npm test && npm run lint`.

## Before handing over
Check: one subject per letter; every enclosure mentioned is listed; copies include those who must act; no personal data beyond need; no signature or number added by you.
