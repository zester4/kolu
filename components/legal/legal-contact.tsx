import Link from "next/link";
import { legalConfig } from "@/lib/legal/config";

export function LegalContact({ topic }: { topic: string }) {
  return (
    <p>
      For {topic}, email{" "}
      <a
        className="underline underline-offset-4 hover:text-foreground"
        href={`mailto:${legalConfig.contactEmail}`}
      >
        {legalConfig.contactEmail}
      </a>
      . {legalConfig.postalAddress} You can also use the support option in the{" "}
      {legalConfig.productName} app or the{" "}
      <Link
        className="underline underline-offset-4 hover:text-foreground"
        href="/contact"
      >
        contact form
      </Link>
      .
    </p>
  );
}
