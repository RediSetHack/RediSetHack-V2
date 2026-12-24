import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PublicPage } from "@/components/public-page";
import { CharacterPicker } from "@/components/character-selector";
import { Alert, Card, Progress } from "@/components/neo";
import { getCharacters, getProfile, syncUser } from "@/lib/api-client";

export default async function SignUpCompletePage() {
  const { userId, getToken } = await auth();

  if (!userId) {
    redirect("/sign-up");
  }

  const token = await getToken();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

  if (!token) {
    return <OnboardingRetry />;
  }

  try {
    await syncUser(apiUrl, token);
  } catch (err) {
    console.error("Failed to sync user to database after signup:", err);
    return <OnboardingRetry />;
  }

  let profile = null;
  try {
    profile = await getProfile(apiUrl, token);
  } catch (err) {
    console.error("Failed to load profile after sync:", err);
  }

  if (profile?.character) {
    redirect("/");
  }

  let characters = [];
  try {
    characters = await getCharacters(apiUrl);
  } catch (err) {
    console.error("Failed to load character catalog:", err);
    return <OnboardingRetry />;
  }

  return (
    <PublicPage header={false}>
      <Card className="w-full max-w-4xl space-y-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <span>step 2 of 2</span>
          <Progress label="signup progress" value={100} className="w-32" />
        </div>
        <h1 className="text-3xl sm:text-4xl">pick your character</h1>
        <CharacterPicker characters={characters} apiUrl={apiUrl} />
        <Link href="/" className="neo-button neo-ghost neo-press">
          skip for now
        </Link>
      </Card>
    </PublicPage>
  );
}

function OnboardingRetry() {
  return (
    <PublicPage header={false}>
      <Alert className="max-w-md space-y-4">
        <h1 className="text-xl">we couldn’t finish setting up your account.</h1>
        <p>Please try again in a moment.</p>
        <Link
          className="neo-button neo-primary neo-press"
          href="/sign-up/complete"
        >
          retry onboarding
        </Link>
      </Alert>
    </PublicPage>
  );
}
