// Re-exports the canonical detector from .agents/hooks/lib/detect-profile.mjs (single source of truth).
export {
  computeManifestFingerprint,
  findActivePlan,
  LITE_MAX_FILES,
  PROFILE_CACHE_REL,
  PROFILE_TTL_MS,
  readConfiguredProfile,
  resolveRepoProfile,
} from '../../.agents/hooks/lib/detect-profile.mjs';
