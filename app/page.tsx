import type { Metadata } from "next";
import { KoluLandingPage } from "@/components/landing/kolu-landing-page";

export const metadata: Metadata = {
  description:
    "Kolu is the AI teammate for founders, managers, companies, and solo operators. It remembers the business, plans the next step, and stays with the work.",
  title: "Kolu — The business teammate",
};

export default function HomePage() {
  return <KoluLandingPage />;
}
