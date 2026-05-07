import { apiFetch } from "@/lib/config";
import type { Category } from "@/lib/types";
import { MenuClient } from "./menu-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Menu",
};

export default async function MenuPage() {
  const categories = await apiFetch<Category[]>("/categories/", {
    revalidate: 30,
  });
  return <MenuClient categories={categories} />;
}
