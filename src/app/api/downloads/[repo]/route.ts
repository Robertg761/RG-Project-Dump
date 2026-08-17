import { NextResponse } from "next/server";
import {
  fromProjectSlug,
  getRepoTotalDownloads,
  isExcludedRepository,
  type RepoDownloadTotal,
} from "@/lib/projects";

// Counting downloads server-side means one authenticated GitHub call (via
// GITHUB_TOKEN) is shared by every visitor through the CDN, instead of each
// browser spending its own 60-requests/hour unauthenticated quota on
// api.github.com — which is what made the counter unreliable per-visitor.
// A repo with no releases yet gets this too: "no releases" is a settled answer,
// not a failure, and re-asking GitHub every minute forever to re-confirm it
// burns the very quota this route exists to conserve. A first release shows up
// within the 15-minute window.
const SUCCESS_CACHE = "public, s-maxage=900, stale-while-revalidate=86400";
// Cache failures briefly so a GitHub blip can't pin an error for 15 minutes.
const FAILURE_CACHE = "public, s-maxage=60";
const REPO_NAME_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;

// The owner is fixed server-side by getRepoTotalDownloads, so this cannot be
// used to proxy arbitrary GitHub repositories.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ repo: string }> }
) {
  const { repo } = await params;
  const repoName = fromProjectSlug(repo);

  if (!REPO_NAME_PATTERN.test(repoName) || isExcludedRepository(repoName)) {
    return NextResponse.json(
      { error: "Unknown repository" },
      { status: 404, headers: { "Cache-Control": FAILURE_CACHE } }
    );
  }

  // getRepoTotalDownloads throws when GitHub is unreadable, so that a failed
  // read leaves the last good page in place rather than replacing it. This
  // route wants the opposite: a 200 carrying null, so the client can tell
  // "unknown" apart from a real zero and keep the total it already shows.
  let result: RepoDownloadTotal | { status: "unknown" };
  try {
    result = await getRepoTotalDownloads(repoName);
  } catch (error) {
    console.error(`[api/downloads] ${repoName}: ${String(error)}`);
    result = { status: "unknown" };
  }

  // Both "empty" and "unknown" send null — the client hides the badge either
  // way — but only a genuine failure is worth re-asking about a minute later.
  return NextResponse.json(
    { repo: repoName, total: result.status === "ok" ? result.total : null },
    {
      status: 200,
      headers: {
        "Cache-Control":
          result.status === "unknown" ? FAILURE_CACHE : SUCCESS_CACHE,
      },
    }
  );
}
