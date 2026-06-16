import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export interface PreviewClaims {
  projectId: string;
  userId: string;
  tenantId: string;
  exp: number;
  ro?: boolean;
}

export interface PreviewSession {
  id: string;
  projectId: string;
  userId: string;
  exp: number;
}

const sessions = new Map<string, PreviewSession>();

export function previewPath(projectId: string): string {
  return `/api/v1/projects/${projectId}/sandbox/preview`;
}

export function previewBase(projectId: string): string {
  return `${previewPath(projectId)}/`;
}

export function createPreviewToken(
  claims: PreviewClaims,
  secret: string,
): string {
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const sig = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyPreviewToken(
  token: string,
  secret: string,
  expectedProjectId: string,
): PreviewClaims | null {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;

  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expectedSig = createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const claims = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as PreviewClaims;
    if (claims.projectId !== expectedProjectId) return null;
    if (claims.exp < Date.now()) return null;
    return claims;
  } catch {
    return null;
  }
}

export function createPreviewSession(claims: PreviewClaims): PreviewSession {
  const session: PreviewSession = {
    id: randomUUID(),
    projectId: claims.projectId,
    userId: claims.userId,
    exp: claims.exp,
  };
  sessions.set(session.id, session);
  return session;
}

export function getPreviewSession(sessionId: string): PreviewSession | undefined {
  const session = sessions.get(sessionId);
  if (!session) return undefined;
  if (session.exp < Date.now()) {
    sessions.delete(sessionId);
    return undefined;
  }
  return session;
}

export function previewCookieName(projectId: string): string {
  return `d2v_preview_${projectId.slice(0, 8)}`;
}

export function parsePreviewCookie(
  cookieHeader: string | undefined,
  projectId: string,
): string | undefined {
  if (!cookieHeader) return undefined;
  const name = previewCookieName(projectId);
  for (const part of cookieHeader.split(";")) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === name) return rest.join("=");
  }
  return undefined;
}

export function clearPreviewSessionsForTests(): void {
  sessions.clear();
}
