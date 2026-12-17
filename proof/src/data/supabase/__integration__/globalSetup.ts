import { execFileSync } from 'node:child_process';
import type { TestProject } from 'vitest/node';

export interface LocalStack {
  url: string;
  publishableKey: string;
  secretKey: string;
}

declare module 'vitest' {
  export interface ProvidedContext {
    localStack: LocalStack;
  }
}

/**
 * Reads URL and keys of the running local stack, so no key is written in the
 * repository. Fails with a hint when the stack is not running.
 */
export default function setup(project: TestProject) {
  let status: Record<string, string>;
  try {
    const out = execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    status = JSON.parse(out.slice(out.indexOf('{')));
  } catch {
    throw new Error('Local Supabase is not running. Start it with `npx supabase start`.');
  }
  project.provide('localStack', {
    url: status.API_URL!,
    publishableKey: status.PUBLISHABLE_KEY!,
    secretKey: status.SECRET_KEY!,
  });
}
