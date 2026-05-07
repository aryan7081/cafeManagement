import { apiFetch } from "@/lib/config";
import type { Deal } from "@/lib/types";
import { DealsClient } from "./deals-client";

export const dynamic = "force-dynamic";

export const metadata = { title: "Deals" };

export default async function DealsPage() {
  const deals = await apiFetch<Deal[]>("/deals/", { revalidate: 30 });
  return <DealsClient deals={deals} />;
}
