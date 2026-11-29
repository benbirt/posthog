// Types for `index.js`. A site describes its events as a union of objects, each
// with a `name` and its properties, and gets query builders that accept only
// those events and properties:
//
//   type Event = { name: "$pageview" } | { name: "played"; track: string; seconds: number };
//   const { trend, funnel } = dashboard<Event>("example.com");
//   trend("played", { math: "avg", of: "seconds", interval: "week", breakdown: "track" });

/** An event's own properties: everything but its name. */
export type PropertyOf<Events extends { name: string }, E extends Events["name"]> = Exclude<
  keyof Extract<Events, { name: E }>,
  "name"
> &
  string;

/** The properties of an event that are numbers, so can be averaged. */
export type NumberPropertyOf<Events extends { name: string }, E extends Events["name"]> = {
  [P in PropertyOf<Events, E>]: Extract<Events, { name: E }>[P] extends number ? P : never;
}[PropertyOf<Events, E>];

/** A property PostHog's SDK adds to every event, such as `$referring_domain`. */
export type SdkProperty = `$${string}`;

/** Where a tile sits on PostHog's 12-column dashboard grid. */
export interface Tile {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** PostHog's query for an insight, as its insight API takes it. */
export interface Query {
  kind: "InsightVizNode";
  source: Record<string, unknown>;
}

/** One insight on a dashboard. */
export interface Insight {
  name: string;
  description: string;
  tile: Tile;
  query: Query;
}

/** How many times an event happened, how many visitors it had, or the average of one of its numbers. */
export type Measure<Events extends { name: string }, E extends Events["name"]> =
  { math: "total" | "dau" } | { math: "avg"; of: NumberPropertyOf<Events, E> };

export interface TrendOptions<Events extends { name: string }, E extends Events["name"]> {
  interval: "day" | "week";
  /** Splits series by a property of the first event, or one the SDK adds. */
  breakdown?: PropertyOf<Events, E> | SdkProperty;
  /** Totals as bars, not lines over time. */
  asBars?: boolean;
  /** Counts only events on which each of these properties is, or is not, set. */
  where?: readonly { property: PropertyOf<Events, E>; is: "set" | "not_set" }[];
}

export interface Dashboard<Events extends { name: string }> {
  /**
   * A chart of one or more events. Property names in `options` are checked
   * against the first event.
   */
  trend<E extends Events["name"]>(
    events: E | readonly [E, ...Events["name"][]],
    options: Measure<Events, E> & TrendOptions<Events, E>,
  ): Query;

  /** The share of visitors who go on through each step, in order, within a day. */
  funnel(steps: readonly (readonly [event: Events["name"], label: string])[]): Query;
}

/**
 * Query builders for a site's events. Every query covers the last 90 days and
 * counts only events whose `$host` is `host`.
 */
export function dashboard<Events extends { name: string }>(host: string): Dashboard<Events>;
