export type OrderMode = "delivery" | "dine_in";

export type PaymentMethod = "pay_at_store" | "razorpay";

export type PaymentStatus = "not_required" | "pending" | "paid" | "failed";

/** Razorpay Checkout session returned by the API (order_id is Razorpay's id). */
export type RazorpayCheckout = {
  key_id: string;
  order_id: string;
  amount: number;
  currency: string;
};

export type MenuItem = {
  id: number;
  name: string;
  slug: string;
  description: string;
  price_paise: number;
  price_inr: string;
  image: string;
  is_available: boolean;
  is_vegetarian: boolean;
  calories: number | null;
  category: number;
};

export type Category = {
  id: number;
  name: string;
  slug: string;
  sort_order: number;
  image: string;
  is_active: boolean;
  items: MenuItem[];
};

export type Deal = {
  id: number;
  title: string;
  slug: string;
  description: string;
  headline_price_paise: number;
  price_inr: string;
  strikethrough_price_paise: number | null;
  was_price_inr: string | null;
  image: string;
  sort_order: number;
  is_active: boolean;
  items: MenuItem[];
};

export type Store = {
  id: number;
  name: string;
  city: string;
  address: string;
  latitude: string;
  longitude: string;
  phone: string;
  supports_delivery: boolean;
  supports_dine_in: boolean;
};

export type SiteSettings = {
  site_name: string;
  tagline: string;
  support_email: string;
  support_phone: string;
  hero_delivery_days: string;
  disclaimer_images: string;
  /** Google Business / Maps share or profile URL for customers. */
  google_listing_url?: string;
};

export type CartLine = {
  menuItemId: number;
  name: string;
  pricePaise: number;
  quantity: number;
  image?: string;
};

export type OrderLineOut = {
  id: number;
  name_snapshot: string;
  quantity: number;
  unit_price_paise: number;
  line_total_paise: number;
};

export type Order = {
  id: number;
  mode: OrderMode;
  status: string;
  store: number | null;
  delivery_address_snapshot: string;
  subtotal_paise: number;
  tax_paise: number;
  total_paise: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  created_at: string;
  lines: OrderLineOut[];
};

export type PlaceOrderResponse = {
  order: Order;
  razorpay: RazorpayCheckout | null;
};

export type SavedAddress = {
  id: number;
  label: string;
  line1: string;
  line2: string;
  city: string;
  pincode: string;
  latitude: string | null;
  longitude: string | null;
  is_default: boolean;
};

export type AuthTokens = {
  access: string;
  refresh: string;
};

export type AccountProfile = {
  email: string;
  full_name: string;
  first_name: string;
  last_name: string;
  loyalty_points: number;
  phone: string;
  is_staff?: boolean;
  is_superuser?: boolean;
};

export type AdminAnalyticsSummary = {
  from: string;
  to: string;
  orders_total: number;
  orders_active: number;
  orders_cancelled: number;
  orders_waiting_payment: number;
  revenue_paise: number;
  revenue_inr: string;
  online_paid_paise: number;
  online_paid_inr: string;
  avg_order_value_paise: number;
  avg_order_value_inr: string;
  unique_customers_with_account: number;
  by_mode: Record<string, number>;
  by_payment_method: Record<string, number>;
  by_status: Record<string, number>;
  by_payment_status: Record<string, number>;
};

export type AdminTimeseriesPoint = {
  date: string;
  orders: number;
  revenue_paise: number;
  revenue_inr: string;
};

export type AdminTopItem = {
  name: string;
  units_sold: number;
  revenue_paise: number;
  revenue_inr: string;
  orders_count: number;
};

export type AdminTopCustomer = {
  user_id: number;
  email: string;
  name: string;
  orders: number;
  spent_paise: number;
  spent_inr: string;
};

export type AdminOrderRow = Order & {
  updated_at: string;
  guest_email: string;
  guest_phone: string;
  store_name: string;
  user_email: string;
  user_display_name: string;
  payment_collect?:
    | "paid_online"
    | "at_pickup"
    | "online_pending"
    | "online_failed"
    | "other";
  payment_label?: string;
  payment_detail?: string;
  is_paid_online?: boolean;
};

export type AdminOrdersPage = {
  count: number;
  next: string | null;
  previous: string | null;
  results: AdminOrderRow[];
};

export type AdminQueueLine = {
  name_snapshot: string;
  quantity: number;
};

export type AdminQueueOrder = {
  id: number;
  queue_position: number;
  created_at: string;
  minutes_waiting: number;
  status: string;
  mode: OrderMode;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_collect:
    | "paid_online"
    | "at_pickup"
    | "online_pending"
    | "online_failed"
    | "other";
  payment_label: string;
  payment_detail: string;
  is_paid_online: boolean;
  customer_name: string;
  customer_email: string;
  guest_phone: string;
  store_name: string;
  delivery_summary: string;
  total_paise: number;
  total_inr: string;
  lines: AdminQueueLine[];
};

export type AdminQueueResponse = {
  generated_at: string;
  prepare_now: AdminQueueOrder[];
  payment_hold: AdminQueueOrder[];
  counts: { prepare_now: number; payment_hold: number };
};
