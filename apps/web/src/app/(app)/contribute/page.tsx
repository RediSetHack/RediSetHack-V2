import { auth } from "@clerk/nextjs/server";
import { ContributorDrafts } from "@/components/contributor-drafts";
import { ContributorApplicationPanel } from "@/components/contributor-application";
import {
  ApiError,
  getContributorDrafts,
  getMyContributorApplication,
  type ContributorApplication,
  type ContributorDraftItem,
} from "@/lib/api-client";
import { Alert } from "@/components/neo";

export default async function ContributePage() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
  const { getToken } = await auth();
  const token = (await getToken()) ?? "";

  let drafts: ContributorDraftItem[] | null = null;
  let denied = false;
  try {
    drafts = await getContributorDrafts(apiUrl, token);
  } catch (error) {
    denied = error instanceof ApiError && error.status === 403;
  }

  // Not a contributor yet: show their application instead of the drafts.
  let application: ContributorApplication | null | undefined;
  if (denied) {
    application = await getMyContributorApplication(apiUrl, token).catch(() => undefined);
  }

  return (
    <div className="neo-page mx-auto min-w-0 w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:p-10">
      <header>
        <h1 className="text-4xl font-extrabold">contribute</h1>
        <p className="mt-2 text-(--neo-muted)">Propose a zone, stage, quest or CTF challenge for review.</p>
      </header>

      {denied && application !== undefined ? (
        <ContributorApplicationPanel apiUrl={apiUrl} initial={application} />
      ) : drafts === null ? (
        <Alert>
          {denied
            ? "Your contributor application could not be loaded. Please try again later."
            : "Your drafts could not be loaded. Please try again later."}
        </Alert>
      ) : (
        <ContributorDrafts apiUrl={apiUrl} initial={drafts} />
      )}
    </div>
  );
}
