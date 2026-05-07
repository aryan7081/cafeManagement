"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items: { href: string; label: string }[] = [
  { href: "/", label: "Home" },
  { href: "/menu", label: "Menu" },
  { href: "/deals", label: "Deals" },
  { href: "/stores", label: "Stores" },
  { href: "/account", label: "Account" },
];

export function BottomDock() {
  const pathname = usePathname();

  return (
    <div className="sm:hidden fixed bottom-0 inset-x-0 z-50 border-t border-stone-200 bg-paper/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
      <nav className="max-w-6xl mx-auto grid grid-cols-5 text-[10px] font-semibold text-stone-600">
        {items.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 py-2 ${
                active ? "text-brand" : ""
              }`}
            >
              <span className="text-lg leading-none">
                {item.href === "/" && "⌂"}
                {item.href === "/menu" && "☰"}
                {item.href === "/deals" && "%"}
                {item.href === "/stores" && "◎"}
                {item.href === "/account" && "☺"}
              </span>
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
