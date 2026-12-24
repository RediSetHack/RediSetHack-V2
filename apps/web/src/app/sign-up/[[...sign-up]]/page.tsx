import { SignUp } from "@clerk/nextjs";
import { PublicPage } from "@/components/public-page";
import { Card } from "@/components/neo";

export default function SignUpPage() {
  return (
    <PublicPage>
      <Card className="w-full max-w-md space-y-6 p-4 sm:p-6">
        <h1 className="text-3xl">sign up</h1>
        <SignUp
          fallbackRedirectUrl="/sign-up/complete"
          forceRedirectUrl="/sign-up/complete"
        />
      </Card>
    </PublicPage>
  );
}
