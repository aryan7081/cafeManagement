import type { Metadata } from "next";
import { AnalyticsDashboard } from "./analytics-dashboard";

export const metadata: Metadata = {
  title: "Store analytics",
  description: "Revenue, orders, and customer insights for staff.",
};

export default function AdminAnalyticsPage() {
  return <AnalyticsDashboard />;
}
