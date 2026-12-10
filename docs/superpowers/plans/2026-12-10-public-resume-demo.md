# Public resume demo

User request: publish both project repositories and provide anonymous Netlify demo links.

Keep the monitoring API, scheduler, and PostgreSQL on the existing Render service. Publish the React frontend on Netlify, proxying API requests to Render. This preserves the existing database and avoids a second scheduler.

Public mode is explicit (`PUBLIC_DEMO=1`). Anonymous visitors can inspect two deliberate public project monitors and run a bounded, unsaved website check. Owner authentication still protects all saved changes and private monitors. The public projection includes only exact, query-free URLs for the portfolio and Sourcewise; other owner records remain private across JSON, history, incidents, and CSV. `/admin` remains the owner entry point. Strong production credentials, network restrictions, and all existing limits remain enabled.

Implementation:

- Add failing regressions for anonymous access, private-record isolation, protected mutations, and the exact Netlify origin.
- Implement public-mode authorization and the public record projection, then add frontend capability controls and an unsaved quick-check form.
- Seed only the two deliberate public project monitors when public mode starts, leaving existing owner data intact.
- Add the Netlify proxy configuration and exact permitted origins. Test API, production build, and desktop/mobile flows.
- Audit reachable Git history before changing repository visibility. Deploy the reviewed commits and verify both anonymous Netlify links, then update portfolio access labels.
