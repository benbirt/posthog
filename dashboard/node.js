// What a site's build does with its insights: writes them for OpenTofu, and
// checks their queries against PostHog. Run under Node.

import { writeFileSync } from "node:fs";

/** Writes the insights as JSON, for the `insights` variable of the dashboard module. */
export function write(insights, path) {
  writeFileSync(path, JSON.stringify(insights, null, 2) + "\n");
}

/**
 * Runs each insight's query through PostHog's query API, which checks it
 * against PostHog's schema: `tofu plan` does not, so a malformed query would
 * otherwise fail only at apply. Returns whether every query passed.
 */
export async function check(insights, { project, host = "https://eu.posthog.com", key = process.env.POSTHOG_API_KEY }) {
  if (!key) throw new Error("POSTHOG_API_KEY is not set");
  let ok = true;
  for (const [name, insight] of Object.entries(insights)) {
    // The query API takes the query itself, not the InsightVizNode wrapping it for display.
    const response = await fetch(`${host}/api/projects/${project}/query/`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: insight.query.source }),
    });
    const body = await response.json();
    if (response.ok && body.results !== undefined) console.log(`ok: ${name}`);
    else {
      console.log(`FAILED: ${name}: ${(body.detail ?? JSON.stringify(body)).slice(0, 400)}`);
      ok = false;
    }
  }
  return ok;
}
