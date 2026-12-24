import { clerkAppearance } from "@/lib/clerk-appearance";
import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { DM_Sans } from "next/font/google";
import "./globals.css";

const dmSans = DM_Sans({
  weight: ["400", "500", "700", "800"],
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "RediSetHack - Learn. Code. Level Up.",
  description:
    "Programming learning platform with lessons, quizzes, code practice, and progression rewards.",
};

const authLocalization = {
  unstable__errors: {
    form_identifier_not_found:
      "No account associated with this email, please sign up",
    external_account_not_found:
      "No account associated with this email, please sign up",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider localization={authLocalization} appearance={clerkAppearance}>
      <html
        lang="en"
        className={`${dmSans.variable} h-full antialiased`}
      >
        <body className="min-h-full flex flex-col font-sans">
          <main className="flex-1 flex flex-col">{children}</main>
        </body>
      </html>
    </ClerkProvider>
  );
}
