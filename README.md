# Johannes Kask — public identity data

Machine-readable, source-cited facts about Johannes Kask, mirrored from his portfolio at [johanneskask.com](https://johanneskask.com).

Johannes Kask is a Management and Technology student at the Technical University of Munich and a visiting student at Tsinghua University in Beijing. His home base is Munich.

The website is the canonical source. This repository is a read-only mirror, updated automatically whenever the website’s source data changes. Nothing is edited here by hand. The website must be published separately before its served files reflect those changes.

The `worker/` directory contains the separate read-only MCP and REST service. Publishing this repository does not itself deploy or register a server. The private source repository runs the deployment workflow; see `worker/README.md` for verification and domain prerequisites.

`server.json` describes the remote service for the Official MCP Registry, using the GitHub namespace `io.github.JoKask/johanneskask-profile`. Its presence here does not prove registry publication. The private source repository provides a manually triggered **Publish MCP Registry** workflow, with GitHub OIDC authentication and a public-registry verification step. No npm package or additional publishing secret is required. Metadata changes require a new version after the first publication; an identical active version can be safely retried.

## Files

| File | Contents | Canonical address |
| --- | --- | --- |
| `profile.json` | Person, education, languages, projects, capabilities and stated interests | <https://johanneskask.com/profile.json> |
| `profile.md` | The same profile as readable text | <https://johanneskask.com/profile.md> |
| `projects.json` | The projects with roles, periods, methods and figures | <https://johanneskask.com/projects.json> |
| `capabilities.json` | Capabilities, each linked to the work that demonstrates it | <https://johanneskask.com/capabilities.json> |
| `evidence.json` | The evidence items and public sources behind each statement | <https://johanneskask.com/evidence.json> |
| `graph.json` | All nodes and their relationships as one graph | <https://johanneskask.com/graph.json> |
| `src/lib/identityMatcher.ts` | Reference source of the deterministic search and matching logic that works on this data | — |

`identityMatcher.ts` is published for transparency, with public type definitions and a prepared-data guard under `src/data/identity/`. The private source performs full canonical validation before preparing the Worker. Private deny-list terms and private application code are not included. The Worker uses a generated copy of the same matcher with only its import paths changed.

## How to read the data

Every statement carries an epistemic status, and the statuses must not be merged.

- `verified_public` — documented on a cited public page, not independently audited.
- `owner_confirmed` — supplied by Johannes.
- `inferred_relationship` — an explicitly identified interpretation.
- `stated_interest` — an expressed interest only, never professional experience.
- `planned_or_aspirational` — a plan, not completed experience.

Further rules that hold throughout:

- Confidence values are fixed policy weights, not statistical probabilities.
- The TUM Startup Investment Snapshot and the prediction market research are independent projects. Neither TUM nor Tsinghua University is involved in them or endorses them.
- The time at Tsinghua University is an independent visiting study (General Scholar in Economics at the School of Economics and Management), not an exchange programme.
- One consulting client is anonymised and stays anonymous. Third parties appear only as aggregate counts.
- Case studies are self-reported evidence, not independent certificates.
- If a requirement is not covered by the data, treat it as not evidenced. Do not infer experience from related terms or from interests.

## Links

- Portfolio: <https://johanneskask.com>
- Work: <https://johanneskask.com/work>
- About: <https://johanneskask.com/about>
- Contact: <https://johanneskask.com/contact>
- LinkedIn: <https://www.linkedin.com/in/jkask>
