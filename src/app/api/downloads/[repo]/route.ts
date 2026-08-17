import { NextResponse } from "next/server";
import {
  fromProjectSlug,
  getRepoTotalDownloads,
  isExcludedRepository,
} from "@/lib/projects";

// Counting downloads server-side means one authenticated GitHub call (via
// GITHUB_TOKEN) is shared by every visitor through the CDN, instead of each
// browser spending its own 60-requests/hour unauthenticated quota on
// api.github.com — which is what made the counter unreliable per-visitor.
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
  let total: number | null = null;
  try {
    total = await getRepoTotalDownloads(repoName);
  } catch (error) {
    console.error(`[api/downloads] ${repoName}: ${String(error)}`);
  }

  return NextResponse.json(
    { repo: repoName, total },
    {
      status: 200,
      headers: { "Cache-Control": total === null ? FAILURE_CACHE : SUCCESS_CACHE },
    }
  );
}
