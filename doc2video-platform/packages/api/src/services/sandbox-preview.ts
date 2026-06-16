import type { AppContext } from "../context.js";
import {
  createPreviewSession,
  createPreviewToken,
  getPreviewSession,
  parsePreviewCookie,
  previewBase,
  previewCookieName,
  previewPath,
  verifyPreviewToken,
  type PreviewClaims,
} from "./preview-token.js";

const PREVIEW_TTL_MS = 15 * 60_000;
const PREVIEW_URL_CACHE = new Map<
  string,
  { url: string; expiresAt: number }
>();

function previewUrlCacheKey(
  projectId: string,
  userId: string,
  params?: { chapter?: number; step?: number },
): string {
  const chapter = params?.chapter ?? "";
  const step = params?.step ?? "";
  return `${projectId}:${userId}:${chapter}:${step}`;
}

function previewSecret(ctx: AppContext): string {
  return process.env.PREVIEW_TOKEN_SECRET ?? `${ctx.config.dataRoot}:preview-dev`;
}

export function buildPreviewClaims(
  ctx: AppContext,
  projectId: string,
  ro = true,
): PreviewClaims {
  return {
    projectId,
    userId: ctx.userId,
    tenantId: ctx.tenantId,
    exp: Date.now() + PREVIEW_TTL_MS,
    ro,
  };
}

export function issuePreviewUrl(
  ctx: AppContext,
  projectId: string,
  params?: { chapter?: number; step?: number },
): { url: string; expiresAt: string } {
  const cacheKey = previewUrlCacheKey(projectId, ctx.userId, params);
  const cached = PREVIEW_URL_CACHE.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return {
      url: cached.url,
      expiresAt: new Date(cached.expiresAt).toISOString(),
    };
  }

  const claims = buildPreviewClaims(ctx, projectId);
  const token = createPreviewToken(claims, previewSecret(ctx));
  const search = new URLSearchParams({ token });
  if (params?.chapter !== undefined) {
    search.set("chapter", String(params.chapter));
  }
  if (params?.step !== undefined) {
    search.set("step", String(params.step));
  }
  const url = `${previewPath(projectId)}/?${search.toString()}`;
  PREVIEW_URL_CACHE.set(cacheKey, { url, expiresAt: claims.exp });
  return {
    url,
    expiresAt: new Date(claims.exp).toISOString(),
  };
}

/** Non-blocking: only return preview URL when sandbox is already running. */
export function previewUrlIfRunning(
  ctx: AppContext,
  projectId: string,
  sandbox: { getInstance(projectId: string): { port?: number; status: string } | undefined },
  params?: { chapter?: number; step?: number },
): { url: string; sandboxStatus: "running" } | { url: null; sandboxStatus: "cold" } {
  const inst = sandbox.getInstance(projectId);
  if (
    !inst?.port ||
    (inst.status !== "running" && inst.status !== "pinned")
  ) {
    return { url: null, sandboxStatus: "cold" };
  }
  return {
    url: issuePreviewUrl(ctx, projectId, params).url,
    sandboxStatus: "running",
  };
}

export function hasPresentationArtifacts(artifactPaths: string[]): boolean {
  return artifactPaths.some((p) => p.startsWith("presentation/"));
}

export function authorizePreviewRequest(
  ctx: AppContext,
  projectId: string,
  req: { query: Record<string, unknown>; headers: Record<string, unknown> },
): PreviewClaims | null {
  const token =
    typeof req.query.token === "string" ? req.query.token : undefined;
  const secret = previewSecret(ctx);

  if (token) {
    const claims = verifyPreviewToken(token, secret, projectId);
    if (claims) return claims;
  }

  const cookieHeader =
    typeof req.headers.cookie === "string" ? req.headers.cookie : undefined;
  const sessionId = parsePreviewCookie(cookieHeader, projectId);
  if (!sessionId) return null;

  const session = getPreviewSession(sessionId);
  if (!session || session.projectId !== projectId) return null;

  return {
    projectId: session.projectId,
    userId: session.userId,
    tenantId: ctx.tenantId,
    exp: session.exp,
    ro: true,
  };
}

export function previewSessionCookie(claims: PreviewClaims): string {
  const session = createPreviewSession(claims);
  const maxAge = Math.max(0, Math.floor((claims.exp - Date.now()) / 1000));
  const name = previewCookieName(claims.projectId);
  const path = previewPath(claims.projectId);
  return `${name}=${session.id}; Path=${path}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

export { previewBase };
