import { SignIn } from "@clerk/nextjs";
import Link from "next/link";
import { PublicPage } from "@/components/public-page";
import { Card, Alert } from "@/components/neo";

interface SignInPageProps {
  readonly searchParams?: Promise<{ error?: string }>;
}

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = searchParams ? await searchParams : undefined;
  const isNoAccount = params?.error === "no_account";

  return (
    <PublicPage>
      <Card className="w-full max-w-md space-y-6 p-4 sm:p-6">
        <h1 className="text-3xl">sign in</h1>
        {isNoAccount && (
          <Alert>
            <p>No account associated with this email, please sign up.</p>
            <Link href="/sign-up" className="font-bold underline">
              go to sign up →
            </Link>
          </Alert>
        )}
        <SignIn />
      </Card>
    </PublicPage>
  );
}
