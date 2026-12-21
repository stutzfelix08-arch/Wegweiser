import { OAuth2Client } from 'google-auth-library';

export interface TaskAuthOptions {
  /** Erwartete Audience = WORKER_URL */
  audience: string;
  /** Nur Tokens dieses Dienstkontos werden akzeptiert. */
  serviceAccountEmail: string;
}

export type TaskVerifier = (authorizationHeader: string | undefined) => Promise<boolean>;

/**
 * Prüft das OIDC-Token, das Cloud Tasks mitschickt: Signatur von Google,
 * Ablaufzeit, Audience und das Dienstkonto. Alles andere wird abgelehnt.
 */
export function createTaskVerifier(opts: TaskAuthOptions, client: OAuth2Client = new OAuth2Client()): TaskVerifier {
  return async (authorizationHeader) => {
    const match = /^Bearer (\S+)$/.exec(authorizationHeader ?? '');
    if (!match?.[1]) return false;
    try {
      const ticket = await client.verifyIdToken({ idToken: match[1], audience: opts.audience });
      const payload = ticket.getPayload();
      return payload?.email === opts.serviceAccountEmail && payload.email_verified === true;
    } catch {
      return false;
    }
  };
}
