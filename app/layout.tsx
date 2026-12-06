import { Schibsted_Grotesk, Newsreader } from "next/font/google";
import { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nexo Assist",
};

const schibsted = Schibsted_Grotesk({
  variable: "--font-schibsted-grotesk",
  subsets: ["latin"],
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
});

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-br"
      className={`${schibsted.variable} ${newsreader.variable} antialiased bg-paper`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
