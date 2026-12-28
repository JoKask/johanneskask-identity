# External service architecture

- Deploy this separate module through the private repository's GitHub Action, not the portfolio runtime. Data and matcher are prepared by `scripts/prepare-worker.ts` from fully validated canonical sources and mirrored through an explicit allow-list. This keeps one truth source and excludes private application code and confidential validation terms.
- The service is public, read-only, stateless and deterministic; do not add LLM calls, application storage or private data. Interests are not experience.
- Use only the owner-approved Cloudflare invocation logs with query-string redaction; never add request-body logging or custom visitor identifiers, and keep the privacy notice aligned. Why: inspect service usage without collecting additional application data.
- Keep the eight tools and five resources of the approved interface. Do not activate website discovery or modify DNS without verified deployment and separate owner approval.
