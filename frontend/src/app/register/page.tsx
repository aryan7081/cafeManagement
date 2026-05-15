import { redirect } from "next/navigation";

/** Password registration removed — sign-in is Google-only. */
export default function RegisterPage({
  searchParams,
}: {
  searchParams: { next?: string };
}) {
  const n = searchParams.next;
  const next =
    typeof n === "string" && n.startsWith("/") && !n.startsWith("//")
      ? n
      : null;
  redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
}
