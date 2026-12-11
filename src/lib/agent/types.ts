// Shared types for the assistant. Used by the browser, the Express server and the tests.

export type AgentOrderItem = { name: string; qty: number; price: number };

/** Same fields as the store's Order, so rules that read orders work on either side. */
export type AgentOrder = {
  id: string;
  placedAt: number;
  etaMinutes: number;
  windowMinutes: number;
  total: number;
  discount: number;
  deliveryFee: number;
  restaurantName: string;
  items: AgentOrderItem[];
  arrivedAt: number | null;
  credited: number;
  creditFiled: boolean;
};

export type AgentContext = {
  now: number;
  campusId: string;
  memberName: string;
  cart: {
    restaurantId: string | null;
    lines: { dishId: string; name: string; qty: number; price: number }[];
    subtotal: number;
  };
  orders: AgentOrder[];
  memory: { diet: 'any' | 'veg'; budget: number | null };
  examWeek: boolean;
  /** Whether the student has joined Campus Pass. */
  passMember?: boolean;
  groupId: string | null;
  memberId: string | null;
};

/** A state or money change the student must confirm in the page before it happens. */
export type Proposal =
  | { kind: 'add_to_cart'; restaurantId: string; items: { dishId: string; qty: number }[]; summary: string }
  | { kind: 'apply_coupon'; code: string; summary: string }
  | { kind: 'create_group'; restaurantId: string; host: string; summary: string }
  | { kind: 'add_to_group'; groupId: string; dishId: string; qty: number; summary: string }
  | { kind: 'file_claim'; orderId: string; issue: 'late' | 'wrong' | 'payment'; summary: string }
  | { kind: 'book_table'; cafeId: string; dateKey: string; time: string; guests: number; deal: string | null; summary: string }
  | { kind: 'open_checkout'; summary: string }
  | { kind: 'open_page'; href: string; summary: string };

export type ToolResult =
  | { ok: true; data: Record<string, unknown>; proposal?: Proposal }
  | { ok: false; error: string; data?: Record<string, unknown> };

export type TraceStep = {
  n: number;
  tool: string;
  input: unknown;
  ok: boolean;
  output: string;   // short, human-readable summary of the result
};

/** A result the page can draw as a card, instead of printing data. */
export type AgentCard =
  | { kind: 'restaurant'; id: string; name: string; cuisine: string; rating: number; etaMinutes: number }
  | { kind: 'dish'; restaurantId: string; id: string; name: string; price: number; veg: boolean };

export type AgentResponse = {
  reply: string;
  lang: 'en' | 'hi';
  mode: 'rules' | 'model';
  fallback: boolean;  // true when the model was configured but could not be used
  trace: TraceStep[];
  proposals: Proposal[];
  cards?: AgentCard[];   // restaurants or dishes the reply mentions
};
