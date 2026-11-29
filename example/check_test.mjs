// check() against a server standing in for PostHog: what it sends, and what
// it makes of the answers.

import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import { check } from "@benbirt/posthog-dashboard/node";
import { INSIGHTS } from "./insights.js";

/** Starts a server that answers each query with `answer(query)`, and records what it was sent. */
async function posthog(answer) {
  const requests = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const { query } = JSON.parse(body);
    requests.push({ url: req.url, authorization: req.headers.authorization, query });
    const [status, reply] = answer(query);
    res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(reply));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { host: `http://127.0.0.1:${server.address().port}`, requests, close: () => server.close() };
}

test("every query is sent, unwrapped, to the project's query API", async () => {
  const server = await posthog(() => [200, { results: [] }]);
  try {
    assert.equal(await check(INSIGHTS, { project: "42", host: server.host, key: "phx_test" }), true);
    assert.equal(server.requests.length, Object.keys(INSIGHTS).length);
    for (const request of server.requests) {
      assert.equal(request.url, "/api/projects/42/query/");
      assert.equal(request.authorization, "Bearer phx_test");
    }
    assert.deepEqual(
      server.requests.map((r) => r.query),
      Object.values(INSIGHTS).map((i) => i.query.source),
    );
  } finally {
    server.close();
  }
});

test("a query PostHog refuses fails the check, and the rest are still sent", async () => {
  const server = await posthog((query) =>
    query.kind === "FunnelsQuery" ? [400, { detail: "no such event" }] : [200, { results: [] }],
  );
  try {
    assert.equal(await check(INSIGHTS, { project: "42", host: server.host, key: "phx_test" }), false);
    assert.equal(server.requests.length, Object.keys(INSIGHTS).length);
  } finally {
    server.close();
  }
});

test("an answer without results fails the check", async () => {
  const server = await posthog(() => [200, { detail: "queued" }]);
  try {
    assert.equal(await check(INSIGHTS, { project: "42", host: server.host, key: "phx_test" }), false);
  } finally {
    server.close();
  }
});

test("without a key nothing is sent", async () => {
  const server = await posthog(() => [200, { results: [] }]);
  try {
    await assert.rejects(check(INSIGHTS, { project: "42", host: server.host, key: "" }), /POSTHOG_API_KEY/);
    assert.equal(server.requests.length, 0);
  } finally {
    server.close();
  }
});
