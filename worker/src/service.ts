import { z } from "zod";
import rawBundle from "../generated/bundle.json";
import profile from "../generated/profile.json";
import graph from "../generated/graph.json";
import projects from "../generated/projects.json";
import capabilities from "../generated/capabilities.json";
import evidence from "../generated/evidence.json";
import type { CanonicalIdentityBundle } from "../generated/types";
import { searchIdentity, findCombinations, matchOpportunity } from "../generated/identityMatcher";

// Full canonical validation and privacy checks run in prepare-worker.ts before deployment.
export const bundle = rawBundle as unknown as CanonicalIdentityBundle;
const text = z.string().trim().min(1).max(1500);
const statuses = z.enum(["verified_public", "owner_confirmed", "inferred_relationship", "stated_interest", "planned_or_aspirational"]);
const strings = z.array(text).min(1).max(20);
export const matchInput = z.object({ roleDescription: text, requiredAttributes: strings.optional() }).strict();
export const searchInput = z.object({ query: text, epistemicFilter: z.array(statuses).min(1).max(5).optional() }).strict();
export const TOOL_SCHEMAS = {
  get_profile_overview: z.object({ detailLevel: z.enum(["concise", "full"]).optional() }).strict(),
  search_profile: searchInput,
  get_entity: z.object({ entityId: text }).strict(),
  get_project_with_evidence: z.object({ projectIdOrSlug: text }).strict(),
  search_capabilities: z.object({ topicOrSkill: text }).strict(),
  find_combinations: z.object({ criteria: strings }).strict(),
  match_opportunity: matchInput,
  get_profile_updates: z.object({ since: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value).optional() }).strict(),
};
export type ToolName = keyof typeof TOOL_SCHEMAS;
export const RESOURCES = { person: profile, graph, projects, capabilities, evidence } as const;
export function runTool(name: ToolName, input: unknown): unknown {
  switch (name) {
    case "get_profile_overview": {
      const { detailLevel } = TOOL_SCHEMAS[name].parse(input);
      return detailLevel === "full" ? profile : {
        schemaVersion: profile.schemaVersion, lastUpdated: profile.lastUpdated,
        person: profile.person, homeBase: profile.homeBase, education: profile.education,
        languages: profile.languages, capabilities: profile.capabilities,
        statedInterests: profile.statedInterests, epistemicPolicy: profile.epistemicPolicy,
        institutionalNonEndorsement: profile.institutionalNonEndorsement, contact: profile.contact,
      };
    }
    case "search_profile": {
      const { query, epistemicFilter } = TOOL_SCHEMAS[name].parse(input);
      return { query, results: searchIdentity(bundle, query, epistemicFilter).slice(0, 50), epistemicPolicy: bundle.epistemicPolicy };
    }
    case "get_entity": {
      const { entityId } = TOOL_SCHEMAS[name].parse(input);
      const node = graph.nodes.find(node => node.id === entityId);
      if (!node) return { found: false, entityId };
      const edges = graph.edges.filter(edge => edge.from === entityId || edge.to === entityId);
      const neighborIds = new Set(edges.flatMap(edge => [edge.from, edge.to]));
      const linkedEvidence = bundle.evidence.filter(item => item.supports.includes(entityId as never) || neighborIds.has(item.id));
      return { found: true, node, edges, neighbors: graph.nodes.filter(item => item.id !== entityId && neighborIds.has(item.id)), evidence: linkedEvidence };
    }
    case "get_project_with_evidence": {
      const { projectIdOrSlug } = TOOL_SCHEMAS[name].parse(input);
      const project = projects.projects.find(item => item.id === projectIdOrSlug || item.canonicalPath === projectIdOrSlug || item.canonicalPath === `/work/${projectIdOrSlug}`);
      return project ? { found: true, project, evidenceIds: project.evidence.map(item => item.id), sources: bundle.sources.filter(source => project.evidence.some(item => item.sourceIds.includes(source.id))) } : { found: false, projectIdOrSlug };
    }
    case "search_capabilities": {
      const { topicOrSkill } = TOOL_SCHEMAS[name].parse(input);
      const hits = searchIdentity(bundle, topicOrSkill);
      const ids = new Set(hits.filter(hit => hit.matchKind === "direct").map(hit => hit.nodeId));
      return { results: capabilities.capabilities.filter(cap => cap.evidenceChain.length > 0 && (ids.has(cap.id as never) || cap.demonstratedBy.some(node => ids.has(node.id as never)))), epistemicPolicy: bundle.epistemicPolicy };
    }
    case "find_combinations": {
      const { criteria } = TOOL_SCHEMAS[name].parse(input);
      const result = findCombinations(bundle, criteria);
      return { ...result, criteria: result.criteria.map(item => ({ ...item, matched: item.status === "evidenced" || item.status === "stated_interest" })) };
    }
    case "match_opportunity": {
      const { roleDescription, requiredAttributes } = TOOL_SCHEMAS[name].parse(input);
      return matchOpportunity(bundle, roleDescription, requiredAttributes);
    }
    case "get_profile_updates": {
      const { since } = TOOL_SCHEMAS[name].parse(input);
      return { lastUpdated: bundle.lastUpdated, changelog: bundle.changelog.filter(entry => !since || entry.date > since) };
    }
  }
}
