# SubSentry

A tiny local-first subscription tracker that makes your **next renewal** the hero.

- Scan SMS/email screenshots with on-device OCR (Tesseract.js)
- Timeline-first view of upcoming renewals
- Quick actions (Cancel / Keep / Remind)
- Export renewals to Calendar (.ics)
- Export/import JSON (portable)

## Local dev

```bash
cd frontend
npm install
npm start
```

Open http://localhost:4200

## Deploy

This repo deploys the Angular frontend to GitHub Pages via GitHub Actions.

## Notes

GitHub Pages is static-only. SubSentry ships frontend-only and stores data in your browser.
