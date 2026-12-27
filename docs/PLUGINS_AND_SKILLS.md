# प्लगइन और स्किल (Plugins and skills)

Suggestions for people using Claude alongside this app. None is needed to run it.

| Name | Type | उपयोग (Use) |
|---|---|---|
| `govt-letter-drafting` | Skill, in this repo | Drafts letters in this app's format, bilingual, with no invented facts |
| `docx` | Skill | Edit or check the exported Word file |
| `pdf` | Skill | Merge enclosures, read scanned letters, fill forms |
| `xlsx` | Skill | Yearly analysis of the register CSV |
| `pdf-viewer` | Plugin | View and annotate PDFs, place a signature image |
| `security-review` | Skill | Review code changes before deployment |

`.claude/skills/` loads automatically when Claude Code is opened in this repository.

Do not give any AI tool classified papers, or personal data your office has not cleared for that use.

## आगे (Next integrations, not built)

- **DSC / eSign**: needs a licensed provider or the office's USB token software.
- **e-Office**: needs access granted by the department.
- **Shared register**: needs a central database and user logins, so that several computers use one number series.
