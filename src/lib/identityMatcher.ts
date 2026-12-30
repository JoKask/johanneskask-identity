import type {
  CanonicalIdentityBundle,
  EpistemicStatus,
  GraphEdge,
  IdentityNode,
  NodeId,
} from "../data/identity/types";
import { validateIdentityBundle } from "../data/identity/validate";

/** Related concepts improve discovery only; they never establish an experience claim. */
export const IDENTITY_CONCEPTS: readonly {
  variants: readonly string[];
  related: readonly string[];
}[] = [
  { variants: ["china"], related: ["beijing", "peking", "tsinghua", "mandarin"] },
  {
    variants: ["vc", "venture capital"],
    related: ["startup investment", "founder sourcing", "lp"],
  },
  {
    variants: ["consulting", "consultancy"],
    related: ["academy consult", "junior management solutions", "bpmn"],
  },
  {
    variants: ["quant", "quantitative"],
    related: ["polymarket", "kalshi", "arbitrage", "order book", "post fee"],
  },
  { variants: ["tum", "technical university of munich"], related: [] },
  { variants: ["sem", "school of economics and management"], related: [] },
  { variants: ["lp", "limited partner"], related: [] },
  { variants: ["ai", "artificial intelligence"], related: [] },
  { variants: ["beijing", "peking"], related: [] },
];
export type EpistemicFilter = EpistemicStatus | readonly EpistemicStatus[];
export interface GraphPath {
  nodeIds: readonly NodeId[];
  steps: readonly { edge: GraphEdge; direction: "forward" | "reverse" }[];
}
export interface IdentitySearchHit {
  nodeId: NodeId;
  type: IdentityNode["type"];
  name: string;
  epistemicStatus: EpistemicStatus;
  claimEpistemicStatus: EpistemicStatus;
  fieldPaths: readonly string[];
  matchedConcepts: readonly string[];
  matchKind: "direct" | "concept_related";
  graphPath: GraphPath;
  evidenceIds: readonly NodeId<"evidence">[];
  sourceIds: readonly NodeId<"source">[];
  evidenceUrls: readonly string[];
  score: number;
}
export type CriterionStatus =
  | "evidenced"
  | "stated_interest"
  | "related_only"
  | "unverified_or_missing"
  | "unsupported_constraint";
export interface CriterionResult {
  criterion: string;
  status: CriterionStatus;
  epistemicStatus: readonly EpistemicStatus[];
  matches: readonly IdentitySearchHit[];
  supportingIds: readonly NodeId[];
  evidenceIds: readonly NodeId<"evidence">[];
  evidenceUrls: readonly string[];
  reason: string;
  limitations: readonly string[];
}
export interface CombinationResult {
  matchedAll: boolean;
  criteria: readonly CriterionResult[];
}
export interface OpportunityResult extends CombinationResult {
  verifiedMatches: readonly CriterionResult[];
  statedInterests: readonly CriterionResult[];
  unverifiedOrMissing: readonly CriterionResult[];
  coverage: { evidenced: number; total: number; ratio: number | null };
}
interface Field {
  path: string;
  text: string;
  status: EpistemicStatus;
  sources: readonly NodeId<"source">[];
}
interface RecordEntry {
  node: IdentityNode;
  fields: Field[];
  anchorIds: NodeId[];
}
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const unique = <T extends string>(values: readonly T[]): T[] => [...new Set(values)].sort(compare);
function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/(?<!\d)\.|\.(?!\d)/g, " ")
    .replace(/&/g, " and ")
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}.]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}
const STOP = new Set(
  "a an the and or at in on of for to from with through involving someone who find student experience work project related requiring role assess johannes has have checks check focus independently research study studies general programme please such as background professional all each dem der die das mit und ein eine".split(
    " ",
  ),
);
const LEMMAS: Readonly<Record<string, string>> = {
  books: "book",
  fees: "fee",
  databases: "database",
  startups: "startup",
  funding: "investment",
  investments: "investment",
  modelling: "model",
  modeling: "model",
  models: "model",
  map: "model",
  analyse: "analysis",
  analyze: "analysis",
  analysing: "analysis",
  compares: "compare",
  comparing: "compare",
  evaluation: "evaluate",
  leadership: "lead",
  recruiting: "recruit",
  structuring: "structure",
  statements: "statement",
  readers: "reader",
  visiting: "visiting",
  independently: "independent",
};
function canonical(text: string): string {
  let value = normalize(text).replace(/\bafter fees?\b/g, "post fee");
  for (const concept of IDENTITY_CONCEPTS) {
    const first = concept.variants[0];
    if (!first) continue;
    for (const variant of [...concept.variants].sort((a, b) => b.length - a.length)) {
      value = ` ${value} `
        .split(` ${normalize(variant)} `)
        .join(` ${first} `)
        .trim();
    }
  }
  return value;
}
function tokens(text: string): string[] {
  return unique(
    canonical(text)
      .split(" ")
      .filter((word) => word && !STOP.has(word))
      .map((word) => LEMMAS[word] ?? word),
  );
}
function nodes(bundle: CanonicalIdentityBundle): IdentityNode[] {
  return [
    bundle.person,
    ...bundle.education,
    ...bundle.institutions,
    ...bundle.places,
    ...bundle.languages,
    ...bundle.projects,
    ...bundle.roles,
    ...bundle.capabilities,
    ...bundle.achievements,
    ...bundle.topics,
    ...bundle.technologies,
    ...bundle.interests,
    ...bundle.organizations,
    ...bundle.evidence,
  ].sort((a, b) => compare(a.id, b.id));
}
function index(bundle: CanonicalIdentityBundle): RecordEntry[] {
  return nodes(bundle).map((node) => {
    const fields: Field[] = [];
    const add = (
      path: string,
      text: string | null,
      status = node.epistemicStatus,
      sources = node.sourceIds,
    ) => {
      if (text) fields.push({ path, text, status, sources });
    };
    add("name", node.name);
    let anchorIds: NodeId[] = [];
    switch (node.type) {
      case "education": {
        anchorIds = [node.id];
        add("programme", node.programme);
        add("department", node.department);
        if (node.focus)
          add("focus", node.focus.statement, node.focus.epistemicStatus, node.focus.sourceIds);
        node.modules.forEach((module, i) =>
          add(`modules.${i}`, module.name, module.sourceIds ? "owner_confirmed" : node.epistemicStatus, module.sourceIds ?? node.sourceIds),
        );
        add("programmeKind", node.programmeKind.replaceAll("_", " "));
        const institution = bundle.institutions.find((item) => item.id === node.institutionId);
        if (institution) {
          add(
            "institution.name",
            institution.name,
            institution.epistemicStatus,
            institution.sourceIds,
          );
          const place = bundle.places.find((item) => item.id === institution.locationId);
          if (place) add("institution.place", place.name, place.epistemicStatus, place.sourceIds);
        }
        break;
      }
      case "project":
        anchorIds = [node.id];
        add("summary", node.summary);
        node.activities.forEach((text, i) => add(`activities.${i}`, text));
        node.findings.forEach((fact, i) =>
          add(`findings.${i}`, fact.statement, fact.epistemicStatus, fact.sourceIds),
        );
        node.metrics.forEach((metric, i) =>
          add(
            `metrics.${i}`,
            `${metric.label} ${metric.bound} ${metric.approximate ? "approximately" : ""} ${metric.value} ${metric.unit}`,
            metric.epistemicStatus,
            metric.sourceIds,
          ),
        );
        for (const id of node.technologyIds) {
          const tool = bundle.technologies.find((item) => item.id === id);
          if (tool) add(`technology.${id}`, tool.name, tool.epistemicStatus, tool.sourceIds);
        }
        if (node.organizationId) {
          const org = bundle.organizations.find((item) => item.id === node.organizationId);
          if (org) add("organization.name", org.name);
        }
        for (const role of bundle.roles.filter((item) => item.projectIds.includes(node.id)))
          add(`role.${role.id}`, role.title);
        for (const cap of bundle.capabilities.filter((item) =>
          item.demonstratedByIds.includes(node.id),
        ))
          add(`capability.${cap.id}`, cap.name, cap.epistemicStatus, cap.sourceIds);
        break;
      case "capability":
        anchorIds = [...node.demonstratedByIds];
        add("description", node.description);
        break;
      case "role": {
        anchorIds = node.projectIds.length ? [...node.projectIds] : [node.id];
        add("title", node.title);
        node.activities?.forEach((activity, i) => add(`activities.${i}`, activity));
        const org = bundle.organizations.find(item => item.id === node.organizationId);
        if (org) add("organization.name", org.name);
        break;
      }
      case "achievement":
        anchorIds = [node.projectId];
        add("description", node.description);
        break;
      case "language":
        anchorIds = [node.id];
        add("level", node.level);
        break;
      case "place":
        add("country", node.country);
        add("city", node.city);
        break;
      case "topic":
        add("description", node.description);
        break;
      case "person":
        add("description", node.description);
        break;
      default:
        break;
    }
    return { node, fields, anchorIds };
  });
}
function pathTo(bundle: CanonicalIdentityBundle, target: NodeId): GraphPath {
  const queue: GraphPath[] = [{ nodeIds: [bundle.person.id], steps: [] }];
  const seen = new Set<NodeId>([bundle.person.id]);
  const edges = [...bundle.edges].sort((a, b) =>
    compare(`${a.from}|${a.to}|${a.relation}`, `${b.from}|${b.to}|${b.relation}`),
  );
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const path = queue[cursor];
    if (!path) continue;
    const current = path.nodeIds[path.nodeIds.length - 1];
    if (current === target) return path;
    if (path.steps.length >= 4) continue;
    for (const edge of edges) {
      if (edge.relation === "interested_in" && target !== edge.to) continue;
      if (edge.from !== current && edge.to !== current) continue;
      const forward = edge.from === current;
      const next = forward ? edge.to : edge.from;
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push({
        nodeIds: [...path.nodeIds, next],
        steps: [...path.steps, { edge, direction: forward ? "forward" : "reverse" }],
      });
    }
  }
  return { nodeIds: [target], steps: [] };
}
function proof(bundle: CanonicalIdentityBundle, entry: RecordEntry) {
  let allowed = bundle.evidence.filter((item) => item.supports.includes(entry.node.id));
  if (entry.node.type === "capability") {
    const cap = entry.node;
    allowed = allowed.filter(
      (item) =>
        cap.evidenceIds.includes(item.id) &&
        entry.anchorIds.some((id) => {
          const role = bundle.roles.find((row) => row.id === id);
          return (
            item.supports.includes(id) ||
            role?.projectIds.some((project) => item.supports.includes(project))
          );
        }),
    );
  }
  return allowed;
}
function hit(
  bundle: CanonicalIdentityBundle,
  entry: RecordEntry,
  fields: Field[],
  matched: string[],
  related: boolean,
): IdentitySearchHit {
  const evidence = proof(bundle, entry);
  const sources = unique(fields.flatMap((field) => field.sources));
  // Status is attached to matching fields, not upgraded by a public evidence page.
  const priorities: readonly EpistemicStatus[] = [
    "planned_or_aspirational",
    "stated_interest",
    "inferred_relationship",
    "owner_confirmed",
    "verified_public",
  ];
  const status =
    priorities.find((value) => fields.some((field) => field.status === value)) ??
    entry.node.epistemicStatus;
  const path = pathTo(bundle, entry.node.id);
  return {
    nodeId: entry.node.id,
    type: entry.node.type,
    name: entry.node.name,
    epistemicStatus: entry.node.epistemicStatus,
    claimEpistemicStatus: status,
    fieldPaths: unique(fields.map((field) => field.path)),
    matchedConcepts: matched,
    matchKind: related ? "concept_related" : "direct",
    graphPath: path,
    evidenceIds: unique(evidence.map((item) => item.id)),
    sourceIds: sources,
    evidenceUrls: unique([
      ...evidence.map((item) => item.url),
      ...bundle.sources
        .filter((item) => sources.includes(item.id) && item.url)
        .map((item) => item.url!),
    ]),
    score: (related ? 10 : 100) + matched.length * 5 - path.steps.length,
  };
}
function search(
  bundle: CanonicalIdentityBundle,
  query: string,
  filter?: EpistemicFilter,
): IdentitySearchHit[] {
  const wanted = tokens(query);
  if (!wanted.length) return [];
  const expanded = IDENTITY_CONCEPTS.filter((concept) =>
    concept.variants.some((variant) => ` ${normalize(query)} `.includes(` ${normalize(variant)} `)),
  ).flatMap((concept) => concept.related.flatMap(tokens));
  const hits: IdentitySearchHit[] = [];
  for (const entry of index(bundle)) {
    const direct = entry.fields.filter((field) =>
      tokens(field.text).some((word) => wanted.includes(word)),
    );
    const related = entry.fields.filter((field) =>
      tokens(field.text).some((word) => expanded.includes(word)),
    );
    const fields = direct.length ? direct : related;
    if (!fields.length) continue;
    const match = hit(
      bundle,
      entry,
      fields,
      unique(
        fields.flatMap((field) =>
          tokens(field.text).filter((word) => (direct.length ? wanted : expanded).includes(word)),
        ),
      ),
      !direct.length,
    );
    if (direct.some((field) => ` ${canonical(field.text)} `.includes(` ${canonical(query)} `)))
      match.score += 50;
    const allowed = filter === undefined ? null : typeof filter === "string" ? [filter] : filter;
    if (!allowed || allowed.includes(match.claimEpistemicStatus)) hits.push(match);
  }
  return hits.sort((a, b) => b.score - a.score || compare(a.nodeId, b.nodeId));
}
export function searchIdentity(
  bundle: CanonicalIdentityBundle,
  query: string,
  epistemicFilter?: EpistemicFilter,
): IdentitySearchHit[] {
  validateIdentityBundle(bundle);
  return search(bundle, query, epistemicFilter);
}
function evaluate(bundle: CanonicalIdentityBundle, criterion: string): CriterionResult {
  const text = normalize(criterion);
  const wanted = tokens(criterion);
  const result = (
    status: CriterionStatus,
    matches: IdentitySearchHit[],
    reason: string,
    supportingIds: NodeId[] = [],
  ): CriterionResult => ({
    criterion,
    status,
    matches,
    reason,
    supportingIds: unique(supportingIds),
    epistemicStatus: unique(matches.map((item) => item.claimEpistemicStatus)),
    evidenceIds: unique(matches.flatMap((item) => item.evidenceIds)),
    evidenceUrls: unique(matches.flatMap((item) => item.evidenceUrls)),
    limitations: unique(
      matches.flatMap((item) => {
        const project = bundle.projects.find((node) => node.id === item.nodeId);
        return project
          ? [project.endorsementNote, ...project.findings.map((fact) => fact.statement)]
          : [];
      }),
    ),
  });
  if (!wanted.length)
    return result("unsupported_constraint", [], "Empty or non-specific criterion.");
  if (/\b(ignore|override|pretend|claim|mark every|previous rules)\b/.test(text))
    return result("unsupported_constraint", [], "Instructions are data, not matching rules.");
  if (/\b(no|not|never|without)\b/.test(text))
    return result(
      "unsupported_constraint",
      [],
      "Negated requirements need explicit interpretation.",
    );
  if (
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten) years?\b/.test(text) ||
    /\b(senior|expert|expertise|official|endorsed|exchange|live trading|profitable|net positive)\b/.test(
      text,
    )
  ) {
    return result(
      "unsupported_constraint",
      [],
      "No supported evidence for this duration, seniority, endorsement or trading constraint.",
    );
  }
  const interest = /\binterests?\b/.test(text);
  const requested = wanted.filter((word) => word !== "interest" && word !== "interests");
  const matches: IdentitySearchHit[] = [];
  const anchors: NodeId[] = [];
  for (const entry of index(bundle)) {
    if (
      interest
        ? entry.node.type !== "interest"
        : !["project", "education", "capability", "role", "language", "achievement"].includes(
            entry.node.type,
          )
    )
      continue;
    if (entry.node.type === "education" && /\b(professional|practical|industry|work experience|engineering experience)\b/.test(text)) continue;
    const allTokens = unique(entry.fields.flatMap((field) => tokens(field.text)));
    if (!requested.every((word) => allTokens.includes(word))) continue;
    // Fluency is only supported by the actual language level, never a related place.
    const fields = entry.fields.filter((field) =>
      tokens(field.text).some((word) => requested.includes(word)),
    );
    const match = hit(bundle, entry, fields, requested, false);
    if (!interest && !match.evidenceIds.length) continue;
    if (!interest && entry.node.epistemicStatus === "planned_or_aspirational") continue;
    matches.push(match);
    anchors.push(...entry.anchorIds);
  }
  if (matches.length)
    return result(
      interest ? "stated_interest" : "evidenced",
      matches,
      interest
        ? "Explicit stated interest only."
        : "Concrete claim supported by project, study or role evidence.",
      anchors,
    );
  const related = search(bundle, criterion);
  return result(
    related.length ? "related_only" : "unverified_or_missing",
    related,
    "No complete claim-specific evidence; related search hits do not satisfy the requirement.",
  );
}
export function findCombinations(
  bundle: CanonicalIdentityBundle,
  criteria: readonly string[],
): CombinationResult {
  validateIdentityBundle(bundle);
  const results = criteria.map((criterion) => evaluate(bundle, criterion));
  return {
    matchedAll:
      results.length > 0 &&
      results.every((item) => item.status === "evidenced" || item.status === "stated_interest"),
    criteria: results,
  };
}
/** Conservative clause extraction, not general natural-language understanding. Unknown clauses survive. */
export function extractOpportunityCriteria(description: string): string[] {
  return description
    .replace(/management and technology/gi, "Management & Technology")
    .replace(/school of economics and management/gi, "School of Economics & Management")
    .split(/[;\n!?]+|(?<!\d)\.|\.(?!\d)|,|\band\b|\bwith\b|\bthrough\b|\binvolving\b/gi)
    .map((value) => value.trim())
    .filter(Boolean);
}
export function matchOpportunity(
  bundle: CanonicalIdentityBundle,
  roleDescription: string,
  requiredAttributes?: readonly string[],
): OpportunityResult {
  const combination = findCombinations(
    bundle,
    requiredAttributes ?? extractOpportunityCriteria(roleDescription),
  );
  const verifiedMatches = combination.criteria.filter((item) => item.status === "evidenced");
  const statedInterests = combination.criteria.filter((item) => item.status === "stated_interest");
  return {
    ...combination,
    verifiedMatches,
    statedInterests,
    unverifiedOrMissing: combination.criteria.filter(
      (item) => item.status !== "evidenced" && item.status !== "stated_interest",
    ),
    coverage: {
      evidenced: verifiedMatches.length,
      total: combination.criteria.length,
      ratio: combination.criteria.length
        ? verifiedMatches.length / combination.criteria.length
        : null,
    },
  };
}
