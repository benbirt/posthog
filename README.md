# posthog

Common utilities for managing PostHog resources, distributed as a Bazel module.
Today it contains `dashboard/`, which lets a site keep a PostHog dashboard as
code. It holds nothing about any particular dashboard. Each site defines its
own insights, names its own dashboard, owns its OpenTofu state and applies from
its own repository.

## Dashboard

Copy `example/BUILD.bazel`, `example/insights.ts` and `example/main.tf` into a
site's package, along with the `npm_link_package` target from the root
`BUILD.bazel`.

### Dependencies

This module is not in a registry. Pin it by commit in `MODULE.bazel`:

```starlark
bazel_dep(name = "posthog", version = "0.0.0")
git_override(
    module_name = "posthog",
    commit = "<commit>",
    remote = "https://github.com/benbirt/posthog.git",
)
```

Link the query-builder package in the `BUILD.bazel` that holds `node_modules`:

```starlark
load("@aspect_rules_js//npm:defs.bzl", "npm_link_package")

npm_link_package(
    name = "node_modules/@benbirt/posthog-dashboard",
    src = "@posthog//dashboard:pkg",
)
```

`@benbirt/posthog-dashboard` is plain JavaScript (`dashboard/index.js`) with
hand-written types (`dashboard/index.d.ts`), so there is no TypeScript build in
this module to depend on.

### Insights

Define the site's events as a union of objects and export `INSIGHTS`:

```ts
import { dashboard, type Insight } from "@benbirt/posthog-dashboard";

type Event = { name: "$pageview" } | { name: "played"; track: string; seconds: number };

const { trend, funnel } = dashboard<Event>("example.com");

export const INSIGHTS: Record<string, Insight> = {
  seconds: {
    name: "Seconds played",
    description: "Average seconds per play, by track.",
    tile: { x: 0, y: 0, w: 6, h: 5 },
    query: trend("played", {
      math: "avg",
      of: "seconds",
      interval: "week",
      breakdown: "track",
    }),
  },
  funnel: {
    name: "From visit to play",
    description: "Visitors who played within a day.",
    tile: { x: 6, y: 0, w: 6, h: 5 },
    query: funnel([
      ["$pageview", "Visited"],
      ["played", "Played"],
    ]),
  },
};
```

Every query filters to events whose `$host` matches the host passed to
`dashboard`, because one PostHog project may receive events from several sites.
Every query covers the last 90 days.

The builders accept only event names from `Event`. `breakdown` accepts a
property of the first event or a `$`-prefixed SDK property. `avg` averages only
a `number` property of the first event. `where` checks only whether properties
of the first event are set or not set. See `dashboard/index.d.ts` for the full
types and options.

### Build and checks

Compile `insights.ts` and wire `posthog_insights` into `tf_deploy`:

```starlark
load("@aspect_rules_ts//ts:defs.bzl", "ts_project")
load("@posthog//dashboard:defs.bzl", "posthog_insights")
load("@rules_tofu//tf:defs.bzl", "tf_deploy")

ts_project(
    name = "lib",
    srcs = ["insights.ts"],
    tsconfig = "//:tsconfig",
    deps = ["//:node_modules/@benbirt/posthog-dashboard"],
)

posthog_insights(
    name = "insights",
    data = ["//:package_json"],
    lib = ":lib",
    project = "12345",
)

tf_deploy(
    name = "dashboard",
    srcs = ["main.tf"],
    data = [":insights"],
    providers = ["@tf_providers//posthog/posthog"],
    deps = ["@posthog//dashboard"],
)
```

The compiled module must be an ES module that Node can run. When `package.json`
sets `"type": "module"`, pass a target providing it in `data`, as `example/`
does with `//:package_json`. If `@benbirt/posthog-dashboard` is linked outside
the root package, pass that target as `package`.

`posthog_insights` creates two targets:

- `<name>` writes `<name>.json` for OpenTofu.
- `<name>.check` sends each query to PostHog's EU cloud query API
  (`https://eu.posthog.com`) to check it against PostHog's schema. `tofu plan`
  does not check queries. Run it via `bazel run` with `POSTHOG_API_KEY` set.

### OpenTofu

Configure the `PostHog/posthog` provider and call the module by its exact
`module_source`:

```hcl
module "usage" {
  source = "git::https://github.com/benbirt/posthog.git//dashboard"

  name        = "Example usage"
  description = "How example.com is used."
  insights    = jsondecode(file("${path.module}/insights.json"))
}
```

`rules_tofu` supplies the module from `@posthog//dashboard` in `deps`.
`tofu init` does not fetch it from git. `dashboard/main.tf` declares
`PostHog/posthog` with a floor of `>= 1.0`. The site configures the provider
and its own lock chooses the version.

The keys of `INSIGHTS` become the `for_each` keys on
`posthog_insight.this["<key>"]`. Renaming a key replaces that insight.

A site that already manages these resources at its root can move them with
`moved` blocks targeting:

- `module.<name>.posthog_dashboard.this`
- `module.<name>.posthog_insight.this`
- `module.<name>.posthog_dashboard_layout.this`

## Working on it

```sh
bazel build //...
bazel test //...
bazel run //tools:format
bazel run //tools:lint
```

The CI job `test` delegates to `benbirt/github-infra`'s `bazel-ci` action,
which runs `actionlint` over the workflows, `bazel test //...`,
`//tools:format.check` and `//tools:lint`. Formatting, Starlark lint and the
shared Bazel settings in `tools/shared.bazelrc` come from
`benbirt/bazel-style`.

`example/` is the test suite:

- Compiling `//example:lib` checks the types against the `@ts-expect-error`
  assertions at the end of `example/insights.ts`.
- `//example:insights_test` diffs the generated JSON against
  `example/insights.golden.json`. `example/BUILD.bazel` has the command to
  refresh the golden file.
- `//example:check_test` runs `check()` against a local HTTP server.
- `bazel build //example` validates the OpenTofu module without a backend.

Dependabot updates the example's npm dev dependencies,
`dashboard/.terraform.lock.hcl` and GitHub Actions. Bazel, the Bazel modules
and Node are updated by `benbirt/github-infra`'s scheduled workflow.
