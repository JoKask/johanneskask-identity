import type { CanonicalIdentityBundle } from "../generated/types";
/** Data are fully validated before generation. Runtime guard must not ship private deny-list terms. */
export function validateIdentityBundle(bundle: CanonicalIdentityBundle): CanonicalIdentityBundle {
  if (!bundle.person || bundle.person.id !== "person:johannes-kask" || !Array.isArray(bundle.projects) || !Array.isArray(bundle.edges))
    throw new Error("Invalid prepared public identity bundle");
  return bundle;
}
