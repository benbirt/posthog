// Builds the queries of a PostHog dashboard's insights. index.d.ts gives the
// types: which events, properties and measures a site may name.

/** The property filter PostHog takes for one of `where`'s conditions. */
function filter({ property, is }) {
  return { type: "event", key: property, operator: is === "set" ? "is_set" : "is_not_set" };
}

export function dashboard(host) {
  // Only the site's own events: a PostHog project may take events from
  // several sites.
  const fromTheSite = { type: "event", key: "$host", operator: "exact", value: host };
  const lastNinetyDays = { date_from: "-90d" };

  return {
    trend(events, options) {
      return {
        kind: "InsightVizNode",
        source: {
          kind: "TrendsQuery",
          dateRange: lastNinetyDays,
          properties: [fromTheSite, ...(options.where ?? []).map(filter)],
          interval: options.interval,
          series: [events].flat().map((event) => ({
            kind: "EventsNode",
            event,
            math: options.math,
            ...("of" in options && { math_property: options.of }),
          })),
          ...(options.breakdown && { breakdownFilter: { breakdown: options.breakdown, breakdown_type: "event" } }),
          ...(options.asBars && { trendsFilter: { display: "ActionsBarValue" } }),
        },
      };
    },

    funnel(steps) {
      return {
        kind: "InsightVizNode",
        source: {
          kind: "FunnelsQuery",
          dateRange: lastNinetyDays,
          properties: [fromTheSite],
          series: steps.map(([event, label]) => ({ kind: "EventsNode", event, custom_name: label })),
          funnelsFilter: { funnelWindowInterval: 1, funnelWindowIntervalUnit: "day", funnelOrderType: "ordered" },
        },
      };
    },
  };
}
