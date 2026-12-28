# Read-only identity Worker

Separate from the portfolio runtime at <https://johanneskask.com>. No database, LLM, write tools, user accounts, request-body logging or main-domain telemetry. Contact information is the page <https://johanneskask.com/contact> only.

## Deployment from an iPad

In the **private website repository**, set the Actions secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The token needs **Account / Workers Scripts / Edit** for the selected account. No DNS permission is needed for the initial workers.dev deployment. Do not paste tokens into source files or chat.

The **Deploy external identity Worker** action runs on relevant main-branch pushes and can also be run from GitHub → Actions → Run workflow. It validates and prepares canonical data, checks types, runs tests and a dry-run build, then deploys and verifies all tools/resources. The job summary shows the workers.dev URL. If Cloudflare asks for a workers.dev account subdomain, choose one in Workers & Pages before rerunning the action. The public mirror does not contain deployment credentials or this deployment workflow.

Only the separate Worker is deployed. The portfolio remains on Lovable. This does not publish the website, register MCP or activate discovery.

## Custom domain is a separate step

Cloudflare Worker Custom Domains require an active Cloudflare DNS zone. The existing domain is currently on Lovable-managed DNS, so adding a CNAME to workers.dev is **not** sufficient for HTTPS on mcp.johanneskask.com. Do not change root records or nameservers automatically.

For Cloudflare's standard Free-plan custom-domain setup, moving authoritative DNS to Cloudflare requires a separate explicit decision. Inventory and preserve all website, verification and mail records first; then an administrator can change nameservers and verify the existing portfolio and mail before attaching **only** mcp.johanneskask.com to the Worker. Otherwise retain the workers.dev service address while evaluating alternatives. The deployment configuration intentionally has no routes or custom domains.

References: <https://developers.cloudflare.com/workers/configuration/routing/custom-domains/> and <https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/>.

## Interface

Stateless Streamable HTTP **POST /mcp**, JSON response mode, no session storage. **GET /mcp** and **DELETE /mcp** return 405: there is no unsolicited SSE stream or session to terminate. Tested protocol revision 2025-11-25. Inspect using the MCP Inspector's Streamable HTTP mode and the deployed `/mcp` URL.

Eight read-only tools: `get_profile_overview`, `search_profile`, `get_entity`, `get_project_with_evidence`, `search_capabilities`, `find_combinations`, `match_opportunity`, `get_profile_updates`.

Five JSON resources: `profile://johanneskask.com/person`, `/graph`, `/projects`, `/capabilities`, `/evidence`.

REST: **GET /health**, **GET /api/v1/profile**, **GET /api/v1/search?q=...**, **POST /api/v1/match** with `{ "roleDescription": "...", "requiredAttributes": ["..."] }` (attributes optional).

Every input text is at most 1,500 characters. Lists are capped at 20 items, request bodies at 32 KiB. Unknown fields are rejected. Origins are restricted to the portfolio and localhost:6274 for Inspector. Non-browser callers without Origin may access these intentionally public endpoints; no private data or credentials are returned. Hostnames are checked. Responses are not cached, and there are no cookies.

Cloudflare's native binding limits a hashed connecting-IP key to approximately **60 requests per 60 seconds per Cloudflare location**. It is not a strict global quota or billing cap. The platform's rate-limit key is never logged by this code. A missing/failing binding fails closed. See <https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/>. Costs depend on the selected Cloudflare plan and usage; no paid plan or add-on is enabled by this configuration.

## Data and privacy boundary

`generated/` is prepared from the fully validated canonical website bundle and graph. The original matcher is copied with only import paths adjusted. The runtime guard checks prepared data structure; full private validation happens before generation, never in the public Worker. Do not edit generated data in the mirror.

Cloudflare Workers Logs and invocation logs are enabled to inspect service usage, errors and calling programs. URL query strings are redacted. Invocation logs can include request headers (including User-Agent and IP addresses), method, path, status and execution metadata, but not request or response bodies. A User-Agent is self-reported and does not prove bot identity. On the Free plan logs are retained for seven days, subject to Cloudflare's ingestion limits. No custom `console` logging, analytics sink, application persistence or main-domain proxy is implemented. Logpush and Tail Consumers remain off; the privacy notice must reflect the actual configuration. Other provider-level processing is governed by Cloudflare's terms.

References: <https://developers.cloudflare.com/workers/observability/logs/workers-logs/> and <https://developers.cloudflare.com/observability/pricing/>.

Interests are never experience. Matching is conservative, not general natural-language understanding. Synonyms aid search only; missing qualifications and injected instructions cannot create evidence or institutional endorsements.
