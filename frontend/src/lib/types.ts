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
