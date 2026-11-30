# mawid-booking-sample  (Mawid booking)
Static browser-only demo. Nothing is published. Fictional data only.
- Repo name: mawid-booking-sample
- Vite base: /mawid-booking-sample/   (hash routing, no 404 fallback needed)
- Build output folder: dist/   (deploy workflow in .github/workflows/deploy.yml, Pages)
- Pages: /book (public booking page), /login, /calendar, /bookings, /customers, /services, /staff, /reminders, /settings
- Demo logins: admin@mawid.demo/admin1234, manager@mawid.demo/manager1234, reception@mawid.demo/reception1234
- How it works: the original Express API code runs inside the page (in-page router + sql.js). Data is saved in this browser's localStorage only; clearing site data resets it.
- Not functional in demo mode: No real email/SMS reminders (in-app queue only), no payments, no server, no sync between devices, fake password hashing
- A SAMPLE / DEMO banner is shown on every page. EN/AR and light/dark work.
