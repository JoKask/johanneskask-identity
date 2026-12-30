// Canonical identity graph for Johannes Kask.
// This folder is the single source of truth for machine-readable output
// (JSON-LD, files under public/, fact blocks). Rules the types enforce:
// - every node says how its content is known (EpistemicStatus) and where from;
// - an interest can only ever be a stated interest, never experience;
// - a project must say whether any institution stands behind it;
// - there is no field for the name of any third person.

export type EpistemicStatus =
  | "verified_public"
  | "owner_confirmed"
  | "inferred_relationship"
  | "stated_interest"
  | "planned_or_aspirational";

export type EndorsementStatus =
  | "not_applicable"
  | "independent_no_institutional_endorsement"
  | "academic_coursework_graded";

export type NodeKind =
  | "person"
  | "institution"
  | "education"
  | "organization"
  | "role"
  | "project"
  | "achievement"
  | "capability"
  | "topic"
  | "interest"
  | "technology"
  | "language"
  | "place"
  | "evidence"
  | "source";

export type NodeId<K extends NodeKind = NodeKind> = `${K}:${string}`;

/** The existing public routes; a node may only point at one of these. */
export type CanonicalPath =
  | "/"
  | "/work"
  | "/work/tum-startup-investment-snapshot"
  | "/work/young-founders-fund"
  | "/work/academy-consult"
  | "/work/prediction-market-research"
  | "/work/process-intelligence"
  | "/about"
  | "/contact";

/** Year and month, for example "2026-03". */
export type ISODate = `${number}-${number}-${number}`;

export type YearMonth = `${number}-${number}`;

export interface Period {
  start: YearMonth;
  end: YearMonth | "present";
}

export type NonEmpty<T> = readonly [T, ...T[]];

interface BaseNode<K extends NodeKind, S extends EpistemicStatus = EpistemicStatus> {
  id: NodeId<K>;
  type: K;
  name: string;
  epistemicStatus: S;
  sourceIds: NonEmpty<NodeId<"source">>;
}

/** A single statement with its own provenance, for facts that differ from their node. */
export interface Fact {
  statement: string;
  epistemicStatus: Exclude<EpistemicStatus, "stated_interest" | "planned_or_aspirational">;
  sourceIds: NonEmpty<NodeId<"source">>;
}

/** A number, never free text. People other than Johannes appear only as counts. */
export interface Metric {
  label: string;
  value: number;
  unit: string;
  approximate: boolean;
  bound: "exact" | "at_least" | "more_than";
  /** Month the figure was last confirmed. */
  asOf: YearMonth;
  epistemicStatus: "verified_public" | "owner_confirmed";
  sourceIds: NonEmpty<NodeId<"source">>;
}

export interface SourceNode {
  id: NodeId<"source">;
  type: "source";
  name: string;
  kind: "public_page" | "public_post" | "owner_statement" | "private_document";
  /** Public-safe provenance only; never an uploaded file path or private download URL. */
  issuer?: string;
  documentDate?: `${number}-${number}-${number}`;
  pages?: readonly number[];
  /** Public address, or null for a statement Johannes made directly. */
  url: string | null;
  /** Day the source was last read or the statement was made. */
  retrieved: `${number}-${number}-${number}`;
}

export interface EvidenceNode extends BaseNode<"evidence"> {
  kind: "case_study_page" | "published_edition" | "profile_page";
  url: string;
  supports: NonEmpty<NodeId>;
}

export interface PersonNode extends BaseNode<"person"> {
  givenName: string;
  familyName: string;
  description: string;
  url: string;
  sameAs: readonly string[];
  homeBaseId: NodeId<"place">;
}

export interface LanguageNode extends BaseNode<"language"> {
  level: "Native" | "C2" | "C1" | "B2" | "B1" | "A2" | "A1" | "Conversational" | "Beginner";
}

export interface GeographicExperienceNode extends BaseNode<"place"> {
  country: string;
  city: string;
  /** Munich is home; a stay abroad is never presented as a second base. */
  kind: "home_base" | "earlier_study_and_work" | "temporary_study";
  context: string;
  period: Period | null;
}

export interface InstitutionNode extends BaseNode<"institution"> {
  kind: "university";
  shortName: string | null;
  locationId: NodeId<"place">;
}

interface EducationBase extends BaseNode<"education"> {
  institutionId: NodeId<"institution">;
  programme: string;
  department: string | null;
  focus: Fact | null;
  period: Period;
  grade: { value: number; scale: "German, 1.0 (best) to 5.0 (fail)"; asOf?: `${number}-${number}-${number}`; sourceIds?: NonEmpty<NodeId<"source">> } | null;
  modules: readonly { name: string; grade: number | null; completion?: "passed"; sourceIds?: NonEmpty<NodeId<"source">> }[];
}

export type EducationNode =
  | (EducationBase & {
      programmeKind: "degree" | "degree_not_completed_transfer";
      degree: string;
      isExchangeProgramme: false;
    })
  | (EducationBase & {
      programmeKind: "independent_visiting_study";
      degree: null;
      /** A visiting study arranged independently is not an exchange programme. */
      isExchangeProgramme: false;
      arrangement: string;
    });

export interface OrganizationNode extends BaseNode<"organization"> {
  kind: "venture_fund" | "student_consultancy" | "company";
  description: string;
  locationId: NodeId<"place">;
}

export interface MembershipRoleNode extends BaseNode<"role"> {
  activities?: readonly string[];
  organizationId: NodeId<"organization"> | null;
  title: string;
  period: Period;
  projectIds: readonly NodeId<"project">[];
}

export interface ProjectOrPublicationNode extends BaseNode<"project"> {
  kind: "publication" | "project_study" | "organisation_work" | "research_project" | "client_project";
  alternateNames: readonly { name: string; note: string }[];
  canonicalPath: CanonicalPath;
  summary: string;
  period: Period | null;
  endorsementStatus: EndorsementStatus;
  /** Plain sentence that states who does and does not stand behind the work. */
  endorsementNote: string;
  clientDisclosure: "named" | "anonymised" | "not_applicable";
  organizationId: NodeId<"organization"> | null;
  /** Number of people on the team including Johannes; no names. */
  teamSize: number | null;
  locationId: NodeId<"place"> | null;
  activities: readonly string[];
  metrics: readonly Metric[];
  findings: readonly Fact[];
  technologyIds: readonly NodeId<"technology">[];
  topicIds: readonly NodeId<"topic">[];
}

export interface AchievementNode extends BaseNode<"achievement"> {
  projectId: NodeId<"project">;
  description: string;
  metric: Metric | null;
  evidenceIds: NonEmpty<NodeId<"evidence">>;
}

export interface CapabilityNode extends BaseNode<"capability"> {
  /** A capability exists only if a project shows it. */
  description: string;
  demonstratedByIds: NonEmpty<NodeId<"project" | "role">>;
  evidenceIds: NonEmpty<NodeId<"evidence">>;
}

export interface TopicNode extends BaseNode<"topic"> {
  description: string;
}

/** An interest is something Johannes says he cares about. It is not experience. */
export interface InterestNode extends BaseNode<"interest", "stated_interest"> {
  isProfessionalExperience: false;
}

export interface TechnologyNode extends BaseNode<"technology"> {
  kind: "software" | "notation" | "platform" | "ai_tool" | "custom_build";
}

export type IdentityNode =
  | PersonNode
  | LanguageNode
  | GeographicExperienceNode
  | InstitutionNode
  | EducationNode
  | OrganizationNode
  | MembershipRoleNode
  | ProjectOrPublicationNode
  | AchievementNode
  | CapabilityNode
  | TopicNode
  | InterestNode
  | TechnologyNode
  | EvidenceNode;

export type EdgeRelation =
  | "speaks"
  | "based_in"
  | "stayed_in"
  | "studied_at"
  | "offered_by"
  | "offers_programme"
  | "member_of"
  | "held_role"
  | "role_at"
  | "created"
  | "contributed_to"
  | "carried_out_for"
  | "used_technology"
  | "about_topic"
  | "demonstrates"
  | "achieved"
  | "located_in"
  | "evidenced_by"
  | "interested_in"
  | "has_focus"
  | "part_of"
  | "has_capability"
  | "role_in"
  | "relates_to";

export interface GraphEdge {
  from: NodeId;
  to: NodeId;
  relation: EdgeRelation;
  epistemicStatus: EpistemicStatus;
  /** Policy weight, not a calibrated statistical probability. */
  confidence: number;
  validFrom: YearMonth | null;
  validTo: YearMonth | "present" | null;
  assertedOn: ISODate;
  evidenceIds: readonly NodeId<"evidence">[];
}

export interface ChangelogEntry {
  date: `${number}-${number}-${number}`;
  summary: string;
  nodeIds: readonly NodeId[];
}

export interface CanonicalIdentityBundle {
  schemaVersion: string;
  lastUpdated: ISODate;
  epistemicPolicy: string;
  person: PersonNode;
  languages: readonly LanguageNode[];
  places: readonly GeographicExperienceNode[];
  institutions: readonly InstitutionNode[];
  education: readonly EducationNode[];
  organizations: readonly OrganizationNode[];
  roles: readonly MembershipRoleNode[];
  projects: readonly ProjectOrPublicationNode[];
  achievements: readonly AchievementNode[];
  capabilities: readonly CapabilityNode[];
  topics: readonly TopicNode[];
  interests: readonly InterestNode[];
  technologies: readonly TechnologyNode[];
  evidence: readonly EvidenceNode[];
  sources: readonly SourceNode[];
  edges: readonly GraphEdge[];
  changelog: readonly ChangelogEntry[];
}
