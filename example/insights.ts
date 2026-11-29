// A site's description of its dashboard, as each consumer writes one: its
// events, and insights that can only name those events and their properties.
// The build writes it as insights.json, which insights.golden.json pins, so a
// change to what the builders produce shows up here before it reaches a
// site's plan.

import { dashboard, type Insight } from "@benbirt/posthog-dashboard";

/** Every event the example site sends, with its properties. */
type Event =
  | { name: "$pageview" }
  | { name: "signed_up"; plan: string }
  | { name: "played"; track: string; seconds: number; simulated: string | null };

const { trend, funnel } = dashboard<Event>("example.com");

export const INSIGHTS: Record<string, Insight> = {
  visitors: {
    name: "Visitors per day",
    description: "Unique visitors each day.",
    tile: { x: 0, y: 0, w: 6, h: 5 },
    query: trend("$pageview", { math: "dau", interval: "day" }),
  },
  referrers: {
    name: "Page views, by referrer",
    description: "Page views by the site that linked here.",
    tile: { x: 6, y: 0, w: 6, h: 5 },
    query: trend("$pageview", { math: "total", interval: "day", breakdown: "$referring_domain", asBars: true }),
  },
  seconds: {
    name: "Seconds played",
    description: "Average seconds per play, by track, each week. Simulated plays are left out.",
    tile: { x: 0, y: 5, w: 6, h: 5 },
    query: trend("played", {
      math: "avg",
      of: "seconds",
      interval: "week",
      breakdown: "track",
      where: [{ property: "simulated", is: "not_set" }],
    }),
  },
  actions: {
    name: "Sign-ups and plays",
    description: "Sign-ups and plays each week.",
    tile: { x: 6, y: 5, w: 6, h: 5 },
    query: trend(["signed_up", "played"], { math: "total", interval: "week" }),
  },
  funnel: {
    name: "From visit to play",
    description: "Of each day's visitors, how many signed up and played.",
    tile: { x: 0, y: 10, w: 12, h: 6 },
    query: funnel([
      ["$pageview", "Visited"],
      ["signed_up", "Signed up"],
      ["played", "Played"],
    ]),
  },
};

// What the types refuse. Each line fails to compile without the directive
// above it, and the directive fails if its line compiles.

// @ts-expect-error not an event the site sends
trend("purchased", { math: "total", interval: "day" });
// @ts-expect-error not a property of played
trend("played", { math: "total", interval: "day", breakdown: "plan" });
// @ts-expect-error track is not a number
trend("played", { math: "avg", of: "track", interval: "day" });
// @ts-expect-error not a property of played
trend("played", { math: "total", interval: "day", where: [{ property: "plan", is: "set" }] });
// @ts-expect-error not an event the site sends
funnel([["purchased", "Bought"]]);
