import { SharedProfileView } from "@/components/shared-profile-view";
import { PublicPage } from "@/components/public-page";
import {
  ApiError,
  getBadgeDefinitions,
  getSharedProfile,
  type SharedProfile,
} from "@/lib/api-client";

export default async function SharedProfilePage({
  params,
}: Readonly<{ params: Promise<{ shareId: string }> }>) {
  const { shareId } = await params;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  let profile: SharedProfile | null = null;
  let error = false;
  try {
    profile = await getSharedProfile(apiUrl, shareId);
  } catch (e) {
    error = !(e instanceof ApiError && e.status === 404);
  }

  // Badge descriptions live in the public Badge catalog; the shared summary
  // only carries the earned Badges, so the tooltip text is looked up by slug.
  const badgeDescriptions: Record<string, string> = {};
  try {
    for (const definition of await getBadgeDefinitions(apiUrl)) {
      if (definition.description) {
        badgeDescriptions[definition.slug] = definition.description;
      }
    }
  } catch {
    // The summary still renders without the tooltips.
  }

  return (
    <PublicPage>
      <div className="w-full max-w-4xl">
        <SharedProfileView
          profile={profile}
          error={error}
          badgeDescriptions={badgeDescriptions}
        />
      </div>
    </PublicPage>
  );
}
