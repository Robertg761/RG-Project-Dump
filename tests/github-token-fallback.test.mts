import assert from "node:assert/strict";
import test from "node:test";

// An expired or revoked token returns 401 on every request. 401 is not
// retryable, so without a fallback a dead token takes down every render until
// somebody notices — which is exactly what happened when the site's PAT hit its
// 30-day expiry. Dropping the token and retrying unauthenticated degrades to
// the 60-requests/hour anonymous limit instead of failing outright.
//
// node --test runs each file in its own process, so setting the token here does
// not leak into projects.test.mts, which covers the unauthenticated path.
process.env.GITHUB_TOKEN = "ghp_expired_token_for_test";
const { getRepoMeta } = await import("../src/lib/projects.ts");

test("a rejected token is dropped and the request retried unauthenticated", async () => {
  const sentAuthHeaders: (string | null)[] = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    const auth = new Headers(init?.headers).get("authorization");
    sentAuthHeaders.push(auth);

    // Fail while the token is attached, succeed once it has been dropped.
    if (auth) return new Response(null, { status: 401 });
    return Response.json({ name: "HA-Desktop-Widget", private: false });
  }) as typeof globalThis.fetch;

  try {
    const repo = await getRepoMeta("HA-Desktop-Widget");

    assert.equal(repo?.name, "HA-Desktop-Widget");
    assert.equal(sentAuthHeaders.length, 2);
    assert.match(sentAuthHeaders[0] ?? "", /^Bearer /);
    assert.equal(sentAuthHeaders[1], null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("the token stays dropped for subsequent requests", async () => {
  const sentAuthHeaders: (string | null)[] = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    sentAuthHeaders.push(new Headers(init?.headers).get("authorization"));
    return Response.json({ name: "HA-Desktop-Widget", private: false });
  }) as typeof globalThis.fetch;

  try {
    // The previous test already tripped the rejection, so this must not pay the
    // cost of a doomed authenticated attempt all over again.
    await getRepoMeta("some-other-project");

    assert.deepEqual(sentAuthHeaders, [null]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
