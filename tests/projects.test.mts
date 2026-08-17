import assert from "node:assert/strict";
import test from "node:test";

// projects.ts reads GITHUB_TOKEN once at import time, and these cases describe
// the unauthenticated path. Clear it before importing so the results don't
// depend on whether the developer happens to have a token in their shell.
// The authenticated 401 path is covered in github-token-fallback.test.mts.
delete process.env.GITHUB_TOKEN;
const { getRepoMeta, getRepoTotalDownloads } = await import("../src/lib/projects.ts");

async function withMockFetch(
  mockFetch: typeof globalThis.fetch,
  callback: () => Promise<void>
) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mockFetch;

  try {
    await callback();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("getRepoMeta returns null for a genuine GitHub 404", async () => {
  await withMockFetch(
    async () => new Response(null, { status: 404 }),
    async () => {
      assert.equal(await getRepoMeta("missing-project"), null);
    }
  );
});

test("getRepoMeta throws for a non-retryable GitHub API failure", async () => {
  let requestCount = 0;

  await withMockFetch(
    async () => {
      requestCount += 1;
      return new Response(null, { status: 401 });
    },
    async () => {
      await assert.rejects(
        getRepoMeta("HA-Desktop-Widget"),
        /GitHub API request failed with status 401/
      );
      assert.equal(requestCount, 1);
    }
  );
});

test("getRepoMeta retries and then throws for a transient GitHub failure", async () => {
  let requestCount = 0;

  await withMockFetch(
    async () => {
      requestCount += 1;
      return new Response(null, { status: 503 });
    },
    async () => {
      await assert.rejects(
        getRepoMeta("HA-Desktop-Widget"),
        /GitHub API request failed with status 503/
      );
      assert.equal(requestCount, 3);
    }
  );
});

test("getRepoMeta still returns a public repository", async () => {
  await withMockFetch(
    async () =>
      Response.json({
        name: "HA-Desktop-Widget",
        private: false,
      }),
    async () => {
      const repo = await getRepoMeta("HA-Desktop-Widget");
      assert.equal(repo?.name, "HA-Desktop-Widget");
    }
  );
});

// The three outcomes below must stay distinguishable: the route caches "empty"
// for 15 minutes and "unknown" for 60 seconds, so collapsing them would either
// re-ask GitHub every minute about a repo that has no releases, or pin a
// transient failure in the CDN for a quarter of an hour.
test("getRepoTotalDownloads sums asset downloads across releases", async () => {
  await withMockFetch(
    async () =>
      Response.json([
        { tag_name: "v2", assets: [{ download_count: 7 }, { download_count: 3 }] },
        { tag_name: "v1", assets: [{ download_count: 5 }] },
      ]),
    async () => {
      assert.deepEqual(await getRepoTotalDownloads("HA-Desktop-Widget"), {
        status: "ok",
        total: 15,
      });
    }
  );
});

test("getRepoTotalDownloads reports a genuine zero as ok, not as empty", async () => {
  await withMockFetch(
    async () => Response.json([{ tag_name: "v1", assets: [{ download_count: 0 }] }]),
    async () => {
      assert.deepEqual(await getRepoTotalDownloads("HA-Desktop-Widget"), {
        status: "ok",
        total: 0,
      });
    }
  );
});

test("getRepoTotalDownloads reports a repo with no releases as empty", async () => {
  await withMockFetch(
    async () => Response.json([]),
    async () => {
      assert.deepEqual(await getRepoTotalDownloads("HA-Desktop-Widget"), {
        status: "empty",
      });
    }
  );
});

test("getRepoTotalDownloads throws when GitHub is unreadable", async () => {
  await withMockFetch(
    async () => new Response(null, { status: 401 }),
    async () => {
      await assert.rejects(
        getRepoTotalDownloads("HA-Desktop-Widget"),
        /GitHub API request failed with status 401/
      );
    }
  );
});

test("a non-array body served with a 2xx is treated as empty, not a crash", async () => {
  await withMockFetch(
    async () => Response.json({ message: "unexpected payload" }),
    async () => {
      assert.deepEqual(await getRepoTotalDownloads("HA-Desktop-Widget"), {
        status: "empty",
      });
    }
  );
});
