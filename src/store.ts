import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { RESTAURANTS, DISHES, PRODUCTS } from './data/repository';

export type CartLine = { id: string; name: string; price: number; qty: number; restaurantId?: string };
export type Order = {
  id: string;
  placedAt: number;
  etaMinutes: number;
  windowMinutes: number;
  total: number;
  discount: number;
  deliveryFee: number;
  restaurantName: string;
  items: { name: string; qty: number; price: number }[];
  arrivedAt: number | null;
  credited: number;
  creditFiled: boolean;
};
export type SurveyResponse = {
  id: string;
  at: number;
  orderFrequency: string;
  cookOrOrder: string;
  discountThreshold: string;
  windowPreference: string;
  living: string;
};

type State = {
  cart: Record<string, CartLine>;
  orders: Order[];
  wallet: number;
  survey: SurveyResponse[];
  groupId: string | null;
  memberId: string | null;
  memberName: string;
  hostel: string;
  setHostel: (h: string) => void;
  addToCart: (id: string, name: string, price: number, restaurantId?: string) => void;
  setQty: (id: string, qty: number) => void;
  clearCart: () => void;
  placeOrder: (o: Omit<Order, 'id' | 'placedAt' | 'arrivedAt' | 'credited' | 'creditFiled'>) => string;
  setArrival: (orderId: string, arrivedAt: number | null) => void;
  fileCredit: (orderId: string, amount: number) => void;
  addSurvey: (r: Omit<SurveyResponse, 'id' | 'at'>) => void;
  setGroup: (groupId: string | null, memberId: string | null, memberName?: string) => void;
  setMemberName: (name: string) => void;
};

const uid = () => Math.random().toString(36).slice(2, 10);

export const findItem = (id: string) => {
  const d = DISHES.find((x) => x.id === id);
  if (d) return { name: d.name, price: d.price, restaurantId: d.restaurantId };
  const p = PRODUCTS.find((x) => x.id === id);
  if (p) return { name: p.name, price: p.price, restaurantId: undefined };
  return null;
};

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      cart: {},
      orders: [],
      wallet: 0,
      survey: [],
      groupId: null,
      memberId: null,
      memberName: '',
      hostel: 'Hostel A',
      setHostel: (h) => set({ hostel: h }),
      addToCart: (id, name, price, restaurantId) =>
        set((s) => {
          const cur = s.cart[id];
          return { cart: { ...s.cart, [id]: { id, name, price, restaurantId, qty: (cur?.qty ?? 0) + 1 } } };
        }),
      setQty: (id, qty) =>
        set((s) => {
          const next = { ...s.cart };
          if (qty <= 0) delete next[id];
          else if (next[id]) next[id] = { ...next[id], qty };
          return { cart: next };
        }),
      clearCart: () => set({ cart: {} }),
      placeOrder: (o) => {
        const id = 'CG' + Math.floor(100000 + Math.random() * 899999);
        set((s) => ({
          orders: [{ ...o, id, placedAt: Date.now(), arrivedAt: null, credited: 0, creditFiled: false }, ...s.orders],
          cart: {},
        }));
        return id;
      },
      setArrival: (orderId, arrivedAt) =>
        set((s) => ({ orders: s.orders.map((o) => (o.id === orderId ? { ...o, arrivedAt } : o)) })),
      fileCredit: (orderId, amount) =>
        set((s) => {
          const o = s.orders.find((x) => x.id === orderId);
          if (!o || o.creditFiled || amount <= 0) return s;
          return {
            wallet: s.wallet + amount,
            orders: s.orders.map((x) => (x.id === orderId ? { ...x, credited: amount, creditFiled: true } : x)),
          };
        }),
      addSurvey: (r) => set((s) => ({ survey: [{ ...r, id: uid(), at: Date.now() }, ...s.survey] })),
      setGroup: (groupId, memberId, memberName) =>
        set((s) => ({ groupId, memberId, memberName: memberName ?? s.memberName })),
      setMemberName: (name) => set({ memberName: name }),
    }),
    { name: 'swiggy-campus-v1' },
  ),
);

export const cartTotal = (cart: Record<string, CartLine>) =>
  Object.values(cart).reduce((s, l) => s + l.price * l.qty, 0);
export const cartCount = (cart: Record<string, CartLine>) =>
  Object.values(cart).reduce((s, l) => s + l.qty, 0);
export const restaurantName = (id?: string) => RESTAURANTS.find((r) => r.id === id)?.name ?? 'Campus order';
