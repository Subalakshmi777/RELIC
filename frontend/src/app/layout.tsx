import type { Metadata } from "next";
import "./globals.css";
import { ClientLayout } from "./client-layout";

export const metadata: Metadata = {
  title: "RELIC // Mission Control Observatory",
  description: "Futuristic SpaceX-inspired observability system for reconstructing, replaying, and resolving SRE incidents.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full bg-[#050816] text-[#f3f4f6]">
      <head>
        <meta name="theme-color" content="#050816" />
      </head>
      <body className="h-full">
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  );
}
