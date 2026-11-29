import type { Insight } from "./index.js";

/** Writes the insights as JSON, for the `insights` variable of the dashboard module. */
export function write(insights: Record<string, Insight>, path: string): void;

/**
 * Runs each insight's query through PostHog's query API, which checks it
 * against PostHog's schema. Returns whether every query passed.
 */
export function check(
  insights: Record<string, Insight>,
  options: {
    /** The PostHog project's ID. */
    project: string;
    /** PostHog's address. Defaults to the EU cloud, `https://eu.posthog.com`. */
    host?: string;
    /** A personal API key that may read queries. Defaults to `POSTHOG_API_KEY`. */
    key?: string;
  },
): Promise<boolean>;
