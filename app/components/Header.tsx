"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "../providers";

const links = [
  { href: "/menu", label: "Menu" },
  { href: "/cart", label: "Cart" },
  { href: "/checkout", label: "Checkout" },
];

export default function Header() {
  const { cart } = useCart();
  const pathname = usePathname();
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <header className="sticky top-0 z-50 border-b border-cream-200 bg-cream-50/80 backdrop-blur-md">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 font-display text-lg font-semibold text-cream-50 transition-colors group-hover:bg-brand-700">
            ዐ
          </span>
          <span className="font-display text-xl font-semibold tracking-tight text-ink-900">
            Addis Eats
          </span>
        </Link>

        <div className="flex items-center gap-1 sm:gap-2">
          {links.map(({ href, label }) => {
            const active = pathname === href;
            const isCart = href === "/cart";
            return (
              <Link
                key={href}
                href={href}
                className={`relative rounded-full px-3.5 py-2 text-sm font-medium transition-colors sm:px-4 ${
                  active
                    ? "bg-brand-50 text-brand-700"
                    : "text-ink-700 hover:bg-cream-100 hover:text-ink-900"
                }`}
              >
                {label}
                {isCart && cartCount > 0 && (
                  <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-semibold text-white">
                    {cartCount}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
