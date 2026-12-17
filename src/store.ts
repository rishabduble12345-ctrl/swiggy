import { DEFAULT_DEALS, type DealSettings } from './lib/deals';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { RESTAURANTS, DISHES, PRODUCTS } from './data/repository';
import { makeReferralCode } from './lib/pass';
import type { Goal } from './lib/goals';
import { dayStreak, withBoost, type AuraEntry } from './lib/aura';
import type { FlagDay, FlagGoal } from './lib/greenflag';

export type GameDay = {
  foodle?: { guesses: string[]; done: boolean; solved: boolean };
  mix?: { found: number[]; mistakes: number; done: boolean };
  take?: { choice: number; points: number; shares: number[]; votes: number; done: true };
};
export type GameKey = keyof GameDay;

export type CartLine = {
  id: string;            // line key: dish id, plus a suffix when size or add-ons differ
  dishId: string;
  name: string;
  price: number;         // unit price including size and add-ons
  qty: number;
  restaurantId?: string;
  optionText?: string;   // e.g. "Large · Extra portion"
};
export type CartInput = Omit<CartLine, 'qty'>;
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
  tip?: number;
  couponCode?: string | null;
  notes?: string;
  restaurantId?: string;
  rating?: number;      // 1-5, set by the customer after delivery
  gateClose?: string | null;   // the student's gate closing time when they ordered, "HH:MM"
  run?: { key: string; label: string; emoji: string } | null;   // set when the order rides a Gate Run
  saath?: { group: string; holdMin: number; arriveIn: number; with: string[] } | null;   // Saath Saath: the kitchen started later so this order arrives with the others
  bag?: { martTotal: number; units: number; feeSaved: number; orders?: string[] } | null;   // set when Instamart items were clubbed in with Ek Bag
};
export type TableBooking = {
  id: string;          // 'TB' + 6 digits
  cafeId: string;
  cafeName: string;
  dateKey: string;     // YYYY-MM-DD
  time: string;        // 24-hour start time
  guests: number;
  deal: string | null;
  fee: number;         // booking fee charged after the student waiver
  createdAt: number;
};
export type HelpCase = {
  id: string;            // 'HC' + 6 digits
  issue: string;         // HelpIssueId
  orderId: string | null;
  text: string;
  at: number;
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

export type TiffinSub = {
  id: string; kitchenId: string; planId: string; slot: string; startDate: string; days: 'mon-sat' | 'mon-sun';
  hostel: string; campusId: string; total: number; createdAt: number; skips: string[]; pausedUntil: string | null; status: 'active' | 'cancelled';
};

type State = {
  cart: Record<string, CartLine>;
  coupon: string | null;
  tip: number;
  cutlery: boolean;
  instructions: string;
  orders: Order[];
  wallet: number;
  survey: SurveyResponse[];
  groupId: string | null;
  memberId: string | null;
  memberName: string;
  hostel: string;
  setHostel: (h: string) => void;
  campusId: string;
  setCampus: (id: string) => void;
  /** Settings for the built-in deal ranking on Discover (see lib/deals). */
  deals: DealSettings;
  setDeals: (d: Partial<DealSettings>) => void;
  /** The student's open chat with a customer executive: id plus the secret that proves it is theirs. */
  supportChat: { id: string; token: string } | null;
  setSupportChat: (c: { id: string; token: string } | null) => void;
  /** Saath Mein: which neighbour pings to show, and the ping this device has live (it expires in 15 minutes). */
  saathMode: 'off' | 'match' | 'all';
  setSaathMode: (m: 'off' | 'match' | 'all') => void;
  mySaath: { id: string; groupId: string; memberId: string; alias: string; restaurantId: string; until: number } | null;
  setMySaath: (s: State['mySaath']) => void;
  /** Monthly tiffin plans started on this device. */
  tiffinSubs: TiffinSub[];
  addTiffin: (s: Omit<TiffinSub, 'id' | 'createdAt' | 'skips' | 'pausedUntil' | 'status'>) => TiffinSub;
  toggleTiffinSkip: (id: string, date: string) => void;
  pauseTiffin: (id: string, until: string | null) => void;
  cancelTiffin: (id: string) => void;
  /** Aura goals: pledged, proved and rewarded. Proof photos stay in this browser. */
  goals: Goal[];
  addGoal: (g: Goal) => void;
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  removeGoal: (id: string) => void;
  /** Head-to-head challenges this browser is in. The token proves which player you are. */
  duels: { code: string; token: string }[];
  addDuel: (d: { code: string; token: string }) => void;
  removeDuel: (code: string) => void;
  /** Aura points ledger (earned and spent), daily game progress and healthy-eating days. Stored on this device. */
  auraLog: AuraEntry[];
  addAura: (pts: number, why: string) => void;
  gameDays: string[];
  games: Record<string, GameDay>;
  saveGame: <K extends GameKey>(day: string, game: K, state: NonNullable<GameDay[K]>) => void;
  finishGame: <K extends GameKey>(day: string, game: K, state: NonNullable<GameDay[K]>, basePts: number, why: string) => number;
  flagDays: Record<string, FlagDay>;
  flagGoal: FlagGoal | null;
  setFlagDay: (day: string, d: FlagDay) => void;
  setFlagGoal: (g: FlagGoal | null) => void;
  deviceId: string;
  examWeek: boolean;
  setExamWeek: (on: boolean) => void;
  /** Suggestions the user dismissed, keyed by day and kind, so they stay dismissed for the day. */
  dismissed: Record<string, true>;
  dismiss: (key: string) => void;
  /** Dietary preferences and budget the assistant may remember. Cleared by "forget me". */
  memory: { diet: 'any' | 'veg'; budget: number | null };
  setMemory: (m: Partial<State['memory']>) => void;
  forgetMe: () => void;
  /** Days (YYYY-MM-DD) on which the student chose to order rather than cook. Feeds the Campus Pass streak. */
  passChoices: string[];
  recordPassChoice: (day: string) => void;
  /** Invite code for this device, shown on Profile. Random, not tied to the student's identity. */
  referralCode: string;
  /** Help cases recorded on this device. Nothing is sent from this build. */
  helpCases: HelpCase[];
  addHelpCase: (c: Omit<HelpCase, 'id' | 'at'>) => HelpCase;
  /** Table bookings made on Dineout, newest first. Stored on this device. */
  bookings: TableBooking[];
  addBooking: (b: Omit<TableBooking, 'id' | 'createdAt'>) => TableBooking;
  /** Restaurant ids saved by the student. */
  favourites: string[];
  toggleFavourite: (restaurantId: string) => void;
  /** Returns false, and adds nothing, if the cart already holds another restaurant's dishes. */
  addToCart: (line: CartInput, allowMixed?: boolean) => boolean;
  setQty: (id: string, qty: number) => void;
  clearCart: () => void;
  applyCoupon: (code: string | null) => void;
  /** When the student's gate closes, "HH:MM" in India time, or null if not set. */
  /** Whether the student has joined Campus Pass (free during the pilot). */
  passMember: boolean;
  setPassMember: (on: boolean) => void;
  gateClose: string | null;
  setGateClose: (hm: string | null) => void;
  /** Hostel Drops this device is part of (drop id -> member id), the wing and nickname last used, and late credits already claimed. */
  /** Instamart orders chosen to club into the next food order, and ones already clubbed. */
  clubIds: string[];
  clubDone: string[];
  toggleClub: (id: string) => void;
  finishClub: (ids: string[]) => void;
  /** Voice only mode (Bol Do): the whole page becomes a talking assistant. Spoken replies and hands-free listening can be switched off. */
  /** Saath Saath: kitchens at different distances are timed so a mixed cart arrives together. On by default. */
  together: boolean;
  setTogether: (on: boolean) => void;
  voiceOnly: boolean;
  voiceSpeak: boolean;
  voiceHands: boolean;
  setVoice: (patch: Partial<{ voiceOnly: boolean; voiceSpeak: boolean; voiceHands: boolean }>) => void;
  myDrops: Record<string, string>;
  dropWing: string;
  dropNick: string;
  dropCredits: Record<string, number>;
  rememberDrop: (id: string, memberId: string, wing?: string, nick?: string) => void;
  claimDropCredit: (id: string, amount: number) => void;
  setTip: (amount: number) => void;
  setCutlery: (on: boolean) => void;
  setInstructions: (text: string) => void;
  placeOrder: (o: Omit<Order, 'id' | 'placedAt' | 'arrivedAt' | 'credited' | 'creditFiled'>) => string;
  setArrival: (orderId: string, arrivedAt: number | null) => void;
  rateOrder: (orderId: string, stars: number) => void;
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
      coupon: null,
      tip: 0,
      cutlery: false,
      instructions: '',
      orders: [],
      wallet: 0,
      survey: [],
      groupId: null,
      memberId: null,
      memberName: '',
      hostel: 'Hostel A',
      setHostel: (h) => set({ hostel: h }),
      campusId: 'lakeview',
      setCampus: (id) => set({ campusId: id, hostel: '' }),
      deals: DEFAULT_DEALS,
      setDeals: (d) => set((s) => ({ deals: { ...DEFAULT_DEALS, ...s.deals, ...d } })),
      supportChat: null,
      setSupportChat: (c) => set({ supportChat: c }),
      saathMode: 'match',
      setSaathMode: (m) => set({ saathMode: m }),
      mySaath: null,
      setMySaath: (v) => set({ mySaath: v }),
      tiffinSubs: [],
      goals: [],
      auraLog: [],
      addAura: (pts, why) => set((st) => ({ auraLog: [{ id: Math.random().toString(36).slice(2, 9), at: Date.now(), pts, why }, ...(st.auraLog ?? [])].slice(0, 300) })),
      gameDays: [],
      games: {},
      saveGame: (day, game, state) => set((st) => ({ games: { ...(st.games ?? {}), [day]: { ...(st.games?.[day] ?? {}), [game]: state } } })),
      finishGame: (day, game, state, basePts, why) => {
        const st = get();
        if ((st.games?.[day] as Record<string, { done?: boolean }> | undefined)?.[game]?.done) return 0;
        const days = [...new Set([...(st.gameDays ?? []), day])];
        const pts = withBoost(basePts, dayStreak(days, day));
        const keep = Object.fromEntries(Object.entries({ ...(st.games ?? {}), [day]: { ...(st.games?.[day] ?? {}), [game]: state } }).sort().slice(-14));
        set({ games: keep, gameDays: days.sort().slice(-60), auraLog: [{ id: Math.random().toString(36).slice(2, 9), at: Date.now(), pts, why }, ...(st.auraLog ?? [])].slice(0, 300) });
        return pts;
      },
      flagDays: {},
      flagGoal: null,
      setFlagDay: (day, d) => set((st) => ({ flagDays: Object.fromEntries(Object.entries({ ...(st.flagDays ?? {}), [day]: d }).sort().slice(-60)) })),
      setFlagGoal: (g) => set({ flagGoal: g }),
      deviceId: Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12),
      duels: [],
      addDuel: (d) => set((st) => ({ duels: [d, ...(st.duels ?? []).filter((x) => x.code !== d.code)].slice(0, 20) })),
      removeDuel: (code) => set((st) => ({ duels: (st.duels ?? []).filter((x) => x.code !== code) })),
      addGoal: (g) => set((st) => ({ goals: [g, ...(st.goals ?? [])] })),
      updateGoal: (id, patch) => set((st) => ({ goals: (st.goals ?? []).map((g) => (g.id === id ? { ...g, ...patch } : g)) })),
      removeGoal: (id) => set((st) => ({ goals: (st.goals ?? []).filter((g) => g.id !== id || g.status !== 'active') })),
      addTiffin: (v) => {
        const sub: TiffinSub = { ...v, id: 'TF' + uid().toUpperCase().slice(0, 6), createdAt: Date.now(), skips: [], pausedUntil: null, status: 'active' };
        set((st) => ({ tiffinSubs: [sub, ...(st.tiffinSubs ?? [])] }));
        return sub;
      },
      toggleTiffinSkip: (id, date) => set((st) => ({ tiffinSubs: (st.tiffinSubs ?? []).map((t) => (t.id === id ? { ...t, skips: t.skips.includes(date) ? t.skips.filter((d) => d !== date) : [...t.skips, date] } : t)) })),
      pauseTiffin: (id, until) => set((st) => ({ tiffinSubs: (st.tiffinSubs ?? []).map((t) => (t.id === id ? { ...t, pausedUntil: until } : t)) })),
      cancelTiffin: (id) => set((st) => ({ tiffinSubs: (st.tiffinSubs ?? []).map((t) => (t.id === id ? { ...t, status: 'cancelled' as const } : t)) })),
      examWeek: false,
      setExamWeek: (on) => set({ examWeek: on }),
      dismissed: {},
      dismiss: (key) => set((s) => ({ dismissed: { ...s.dismissed, [key]: true } })),
      memory: { diet: 'any', budget: null },
      referralCode: makeReferralCode(),
      setMemory: (m) => set((s) => ({ memory: { ...s.memory, ...m } })),
      forgetMe: () => set({ memory: { diet: 'any', budget: null } }),
      passChoices: [],
      recordPassChoice: (day) => set((s) => (s.passChoices.includes(day) ? s : { passChoices: [...s.passChoices, day] })),
      helpCases: [],
      addHelpCase: (c) => {
        const item: HelpCase = { ...c, id: 'HC' + String(Math.floor(100000 + Math.random() * 900000)), at: Date.now() };
        set((s) => ({ helpCases: [item, ...s.helpCases] }));
        return item;
      },
      bookings: [],
      addBooking: (b) => {
        const booking: TableBooking = {
          ...b,
          id: 'TB' + String(Math.floor(100000 + Math.random() * 900000)),
          createdAt: Date.now(),
        };
        set((s) => ({ bookings: [booking, ...s.bookings] }));
        return booking;
      },
      favourites: [],
      toggleFavourite: (restaurantId) =>
        set((s) => ({
          favourites: s.favourites.includes(restaurantId)
            ? s.favourites.filter((id) => id !== restaurantId)
            : [...s.favourites, restaurantId],
        })),
      addToCart: (line, allowMixed = false) => {
        const others = !allowMixed && Object.values(get().cart).some((l) => l.restaurantId && line.restaurantId && l.restaurantId !== line.restaurantId);
        if (others) return false;
        set((s) => {
          const cur = s.cart[line.id];
          return { cart: { ...s.cart, [line.id]: { ...line, qty: (cur?.qty ?? 0) + 1 } } };
        });
        return true;
      },
      setQty: (id, qty) =>
        set((s) => {
          const next = { ...s.cart };
          if (qty <= 0) delete next[id];
          else if (next[id]) next[id] = { ...next[id], qty };
          return { cart: next };
        }),
      clearCart: () => set({ cart: {}, coupon: null }),
      applyCoupon: (code) => set({ coupon: code }),
      passMember: false,
      setPassMember: (on) => set({ passMember: on }),
      gateClose: null,
      setGateClose: (hm) => set({ gateClose: hm }),
      together: true,
      setTogether: (on) => set({ together: on }),
      clubIds: [],
      clubDone: [],
      toggleClub: (id) => set((s) => { const c = s.clubIds ?? []; return { clubIds: c.includes(id) ? c.filter((x) => x !== id) : [...c, id] }; }),
      finishClub: (ids) => set((s) => ({ clubIds: [], clubDone: [...(s.clubDone ?? []), ...ids] })),
      voiceOnly: false,
      voiceSpeak: true,
      voiceHands: true,
      setVoice: (patch) => set(patch),
      myDrops: {},
      dropWing: '',
      dropNick: '',
      dropCredits: {},
      rememberDrop: (id, memberId, wing, nick) => set((s) => ({ myDrops: { ...(s.myDrops ?? {}), [id]: memberId }, dropWing: wing ?? s.dropWing ?? '', dropNick: nick ?? s.dropNick ?? '' })),
      claimDropCredit: (id, amount) => set((s) => ((s.dropCredits ?? {})[id] || amount <= 0 ? s : { dropCredits: { ...(s.dropCredits ?? {}), [id]: amount } })),
      setTip: (amount) => set({ tip: amount }),
      setCutlery: (on) => set({ cutlery: on }),
      setInstructions: (text) => set({ instructions: text.slice(0, 140) }),
      placeOrder: (o) => {
        const id = 'CG' + Math.floor(100000 + Math.random() * 899999);
        set((s) => ({
          orders: [{ ...o, id, placedAt: Date.now(), arrivedAt: null, credited: 0, creditFiled: false }, ...s.orders],
          goals: (s.goals ?? []).map((g) => (g.reward && s.coupon && g.reward.code === s.coupon.toUpperCase() && !g.reward.usedOn ? { ...g, reward: { ...g.reward, usedOn: id } } : g)),
          cart: {},
          coupon: null,
          tip: 0,
          cutlery: false,
          instructions: '',
        }));
        return id;
      },
      rateOrder: (orderId, stars) =>
        set((s) => ({ orders: s.orders.map((o) => (o.id === orderId ? { ...o, rating: Math.min(5, Math.max(1, Math.round(stars))) } : o)) })),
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
