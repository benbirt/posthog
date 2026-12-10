"""Builds a PostHog dashboard's insights from a site's own description of them."""

load("@aspect_rules_js//js:defs.bzl", "js_binary", "js_run_binary")
load("@bazel_skylib//rules:write_file.bzl", "write_file")

def posthog_insights(
        name,
        lib,
        project,
        module = "insights.js",
        package = "//:node_modules/@benbirt/posthog-dashboard",
        data = [],
        **kwargs):
    """Writes a site's insights as JSON and checks their queries against PostHog.

    The site describes its insights in a module that exports `INSIGHTS`, a
    record of `Insight` (see `index.d.ts`), provided by `lib`. This creates:

    - `<name>`: writes `<name>.json` for the `//dashboard` OpenTofu module's
      `insights` variable. Pass it to `tf_deploy` in `data`.
    - `<name>.check`: `bazel run` sends each query to PostHog's EU cloud query
      API (`https://eu.posthog.com`) to check it against PostHog's schema.
      `tofu plan` does not check queries. Needs `POSTHOG_API_KEY`.

    Args:
      name: the JSON target's name; the file is `<name>.json`.
      lib: the target that provides the compiled `module` and what it imports.
      project: the PostHog project's ID, as a string, for `<name>.check`.
      module: the file in this package that exports `INSIGHTS`, as compiled.
      package: where the site links `@benbirt/posthog-dashboard`
        (`npm_link_package` with `@posthog//dashboard:pkg`).
      data: other files the module needs at run time, such as the
        `package.json` that says the compiled files are ES modules.
      **kwargs: passed to every target, for `visibility` and `tags`.
    """
    deps = [lib, package] + data
    imports = 'import { INSIGHTS } from "./%s";' % module

    write_file(
        name = name + "_write_js",
        out = name + ".write.mjs",
        content = [
            'import { write } from "@benbirt/posthog-dashboard/node";',
            imports,
            "write(INSIGHTS, process.argv[2]);",
            "",
        ],
        **kwargs,
    )
    js_binary(
        name = name + ".write",
        data = deps,
        entry_point = name + ".write.mjs",
        **kwargs,
    )
    js_run_binary(
        name = name,
        outs = [name + ".json"],
        args = ["$(rootpath %s.json)" % name],
        tool = name + ".write",
        **kwargs,
    )

    write_file(
        name = name + "_check_js",
        out = name + ".check.mjs",
        content = [
            'import { check } from "@benbirt/posthog-dashboard/node";',
            imports,
            "process.exit((await check(INSIGHTS, { project: %s })) ? 0 : 1);" % json.encode(project),
            "",
        ],
        **kwargs,
    )
    js_binary(
        name = name + ".check",
        data = deps,
        entry_point = name + ".check.mjs",
        **kwargs,
    )
