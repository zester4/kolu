"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useState } from "react";

const links = [
  { href: "/#capabilities", label: "Capabilities" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

export function LandingNav({ current }: { current?: "pricing" }) {
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => {
    setOpen((value) => !value);
  }, []);
  const close = useCallback(() => {
    setOpen(false);
  }, []);

  return (
    <header className="landing-bar">
      <div className="landing-bar-row">
        <Link aria-label="Kolu home" className="landing-bar-brand" href="/">
          <Image
            alt=""
            height={18}
            src="/kolu-logo.png"
            unoptimized
            width={18}
          />
          <span>Kolu</span>
        </Link>
        <nav aria-label="Main navigation" className="landing-bar-links">
          {links.map((link) => (
            <Link
              aria-current={
                current === "pricing" && link.href === "/pricing"
                  ? "page"
                  : undefined
              }
              href={link.href}
              key={link.href}
            >
              {link.label}
            </Link>
          ))}
          <span aria-hidden="true" className="landing-bar-rule" />
          <Link href="/login">Sign in</Link>
        </nav>
        <button
          aria-controls="landing-menu"
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          className="landing-bar-toggle"
          onClick={toggle}
          type="button"
        >
          <span />
          <span />
        </button>
      </div>
      {open ? (
        <nav
          aria-label="Mobile navigation"
          className="landing-bar-menu"
          id="landing-menu"
        >
          {links.map((link) => (
            <Link href={link.href} key={link.href} onClick={close}>
              {link.label}
            </Link>
          ))}
          <Link href="/login" onClick={close}>
            Sign in
          </Link>
        </nav>
      ) : null}
    </header>
  );
}
