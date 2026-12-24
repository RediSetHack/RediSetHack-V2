import { clerkAppearance } from "@/lib/clerk-appearance";
import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { DM_Sans, Nunito, Press_Start_2P, VT323 } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/y2k-dialog";

const dmSans = DM_Sans({
  weight: ["400", "500", "700", "800"],
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

const pressStart = Press_Start_2P({
  weight: "400",
  variable: "--font-pixel",
  subsets: ["latin"],
});

const vt323 = VT323({
  weight: "400",
  variable: "--font-pixel-lg",
  subsets: ["latin"],
});

const nunito = Nunito({
  weight: ["400", "600", "700", "800"],
  variable: "--font-body",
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
        className={`${pressStart.variable} ${vt323.variable} ${nunito.variable} ${dmSans.variable} h-full antialiased`}
      >
        <body className="min-h-full flex flex-col font-body">
          <ToastProvider>
            <main className="flex-1 flex flex-col">{children}</main>
          </ToastProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
