## SubSentry — Implementation plan (checklist)

1. Read refinement doc + extract PM/marketing/design/dev notes.
2. Decide scope: frontend-only local-first app (GitHub Pages compatible).
3. Create new repo folder + initialize git.
4. Scaffold Angular app in `/frontend` (standalone, minimal deps).
5. Install OCR dependency (`tesseract.js`).
6. Define data model for subscriptions + app state.
7. Implement local storage persistence (load/save/export/import).
8. Build timeline-first UI (sorted renewals, tappable items).
9. Build “Next renewal” hero card with countdown + amount.
10. Add details panel with editable fields and trust/clarity copy.
11. Add bottom actions: Cancel / Keep / Remind.
12. Implement Quick Add modal (manual).
13. Implement Scan Screenshot modal (OCR) with suggested fields.
14. Add share moment (“I found $X/mo…”) via Web Share / clipboard.
15. Add Calendar export (.ics) for active renewals.
16. Add reset + seed demo data.
17. Ensure base-href works for GitHub Pages `/<repo>/`.
18. Add GitHub Actions Pages workflow.
19. Build locally to validate output folder and fix workflow path.
20. Create public GitHub repo + push.
21. Wait for Pages deploy to succeed.
22. Update cron run-state file to prevent repeats.
