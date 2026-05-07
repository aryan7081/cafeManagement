import { apiFetch } from "@/lib/config";
import type { Store } from "@/lib/types";
import { StoresExplorer } from "./stores-explorer";

export const dynamic = "force-dynamic";

export const metadata = { title: "Stores" };

export default async function StoresPage() {
  const stores = await apiFetch<Store[]>("/stores/", { revalidate: 120 });
  return <StoresExplorer initialStores={stores} />;
}
