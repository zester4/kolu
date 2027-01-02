// Vercel Workflow uses the Local World (.workflow-data) whenever it is not
// running on Vercel. Railway is the QStash / Upstash worker and must not start
// or read those runs. Detect Railway from RAILWAY_* or from a production
// process that is not Vercel. Local `next dev` and tests may still use Local World.

type EnvMap = Record<string, string | undefined>;

export function isRailwayHost(env: EnvMap = process.env): boolean {
  return Boolean(
    env.RAILWAY_ENVIRONMENT ||
      env.RAILWAY_PUBLIC_DOMAIN ||
      env.RAILWAY_PROJECT_ID ||
      env.RAILWAY_SERVICE_ID
  );
}

export function isVercelHost(env: EnvMap = process.env): boolean {
  return Boolean(env.VERCEL || env.VERCEL_ENV || env.VERCEL_DEPLOYMENT_ID);
}

export function isLocalWorkflowDev(env: EnvMap = process.env): boolean {
  if (isRailwayHost(env) || isVercelHost(env)) {
    return false;
  }
  return env.NODE_ENV !== "production";
}

export function workflowRunsOnThisHost(env: EnvMap = process.env): boolean {
  if (isRailwayHost(env)) {
    return false;
  }
  if (isVercelHost(env) || env.VERCEL_DEPLOYMENT_ID) {
    return true;
  }
  return isLocalWorkflowDev(env);
}

export function assertDurableWorkflowWorld(
  action: string,
  env: EnvMap = process.env
): void {
  if (workflowRunsOnThisHost(env)) {
    return;
  }
  const message = `[workflow] refusing to ${action} on this host. Vercel Workflow start/getRun belongs on Vercel (PUBLIC_API_BASE_URL). Railway runs QStash and Upstash only; Local World is not used there.`;
  console.error(message);
  throw new Error(message);
}
