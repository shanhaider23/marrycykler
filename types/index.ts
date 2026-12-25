// types/index.ts
export type OpeningHour = {
  closed?: boolean;
  open: string;
  close: string;
};

export type AppSettings = {
  business_name: string;
  tagline: string;
  hero_title: string;
  hero_subtitle: string;
  phone: string;
  whatsapp: string;
  email: string;
  booking_email: string;
  address: string;
  currency: string;
  notice_banner: string;
  show_banner: boolean;
  features: string[];
  opening_hours: Record<string, OpeningHour>;
  // Added by the website plugin (version 2). Missing on older plugin versions.
  about_text?: string;
  location_note?: string;
  gallery?: string[];
  play_url?: string;
  reviews_url?: string;
  /** True when the shop takes online payment with Stripe. */
  payments_online?: boolean;
  /** Plugin 3.0+: bookings are confirmed right away (and paid right away when payments_online). */
  instant_booking?: boolean;
  /** Plugin 3.0+: customers may choose to pay in the shop instead of online. */
  allow_shop_payment?: boolean;
  /** Customers get an SMS confirmation (website plugin 3.3.2+). */
  sms_enabled?: boolean;
  /** Plugin 3.4+: most bikes in one booking that is paid in the shop (0 = no limit). */
  shop_max_bikes?: number;
  /** Plugin 3.4+: shop bookings are confirmed by tapping a link in an email. */
  shop_email_check?: boolean;
  /** Plugin 3.4+: the "I am human" check (Cloudflare Turnstile) must be passed to book. */
  captcha?: boolean;
};

export type Bike = {
  id: number;
  name: string;
  description: string;
  price_per_day: string;
  quantity: string;
  image?: string | false;
  active: boolean;
};

export type FaqItem = {
  id: number;
  question: string;
  answer: string;
};

export type Availability = {
  name: string;
  /** Bikes left for the chosen dates. null means no stock limit is set. */
  available: number | null;
};

/** 'check_email' (plugin 3.4+): waiting for the customer to tap the link in the email. */
export type BookingStatus = 'new' | 'pending' | 'check_email' | 'confirmed' | 'completed' | 'cancelled';

export type BookingResult = {
  success: boolean;
  booking_id: number;
  message: string;
  days?: number;
  total?: string;
  /** Plugin 3.0+. 'pending' = waiting for payment, 'confirmed' = booked. */
  status?: BookingStatus;
  /** Stripe Checkout page to open when the customer pays now. */
  checkout_url?: string;
  /** Key to look the booking up again (GET /bookings/{id}?key=). */
  access?: string;
  pay_url?: string;
  payment_choice?: 'shop' | 'online';
  /** The address the confirmation link was sent to (status 'check_email'). */
  email?: string;
};

export type BookingState = {
  booking_id: number;
  status: BookingStatus;
  paid: boolean;
  paid_amount: string;
  total: string;
  payment_choice: string;
  expired: boolean;
  pay_url: string;
};

export type BookingPayload = {
  name: string;
  email: string;
  phone?: string;
  /** Several bike types in one booking (website plugin 3.3+). */
  items?: { bike_type: string; quantity: number }[];
  bike_type: string;
  quantity: number;
  start_date: string;
  end_date: string;
  notes?: string;
  source?: 'app' | 'website';
  payment_choice?: 'online' | 'shop';
  /** Answer of the "I am human" check, when the shop has it switched on. */
  captcha_token?: string;
};
