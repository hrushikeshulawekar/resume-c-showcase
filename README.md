# Resume ATS Checker

Upload a resume (PDF, DOCX, or TXT) and get an ATS-friendliness score with a visual breakdown — score ring, category bar chart, radar chart, found/missing tags, and improvement suggestions.

## How scoring works

All analysis is done locally with rule-based heuristics (no external API calls), across 6 weighted categories totaling 100 points:

| Category | Points | Checks |
|---|---|---|
| Contact Info | 10 | Email, phone, LinkedIn, portfolio/GitHub link |
| Resume Sections | 20 | Summary, Experience, Education, Skills, Projects, Certifications |
| ATS Formatting | 20 | File format, word count, bullet usage, special-character density |
| Keyword Relevance | 20 | Match against common technical/soft-skill keywords |
| Achievements & Impact | 15 | Action verbs, quantifiable metrics (numbers/%) |
| Readability & Style | 15 | Sentence length, avoidance of first-person pronouns |

## Run locally

```bash
npm install
npm start
# open http://localhost:3000
```

## Run with Docker

```bash
docker build -t resume-ats-checker .
docker run -p 3000:3000 resume-ats-checker
# open http://localhost:3000
```

## API

`POST /api/analyze` — multipart form field `resume` (PDF/DOCX/TXT, max 5MB). Returns JSON with `percentage`, `verdict`, `categories`, `details`, and `suggestions`.

`GET /health` — health check, returns `{"status":"ok"}`.

## Notes

- Scanned/image-based PDFs won't extract text (no OCR) — use a text-based PDF or DOCX.
- Keyword list in `src/services/atsScorer.js` currently leans DevOps/tech — edit `COMMON_TECH_KEYWORDS` to match a different role/field.
