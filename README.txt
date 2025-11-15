Ultra Pro Instagram Dashboard - Frontend
---------------------------------------
This package contains the Ultra Pro frontend (Arabic RTL) for the IG analytics project.
It expects the backend API to expose these endpoints:
- GET /api/accounts
- GET /api/insights?account=<index>&days=<n>
- GET /api/media?account=<index>&limit=<n>
- GET /api/compare?acc1=<i>&acc2=<j>

Security:
- Do NOT store real tokens in the browser for production.
- Use server environment variables to store tokens.

Files:
- public/index.html
- public/style.css
- public/app.js
- README.md
