import Link from "next/link";

/** The admin's pages. */
export function AdminNav({ current }: { current: "orders" | "settings" }) {
  const link = (href: string, label: string, active: boolean) => (
    <Link href={href} className={active ? "border-b-2 border-brass pb-1 text-bone" : "pb-1 text-ash hover:text-bone"}>
      {label}
    </Link>
  );
  return (
    <nav className="mt-4 flex gap-6 text-sm">
      {link("/admin/orders", "Orders", current === "orders")}
      {link("/admin/settings", "Settings", current === "settings")}
    </nav>
  );
}
