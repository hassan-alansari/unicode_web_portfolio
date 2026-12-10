import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getProduct, type Product } from '@/lib/catalog';
import { unitFils, deliveryFils, type DeliveryMethod } from '@/lib/money';
import { readJSON, writeJSON } from '@/lib/storage';

export interface CartLine { id: string; qty: number }
export interface DeliveryInfo {
  fullName: string;
  phone: string;
  email: string;
  governorate: string;
  area: string;
  block: string;
  street: string;
  avenue?: string;
  building: string;
  floor?: string;
  apartment?: string;
  notes?: string;
  method: DeliveryMethod;
}
export interface OrderLine { id: string; name: string; brand: string; image: string; size: string; qty: number; unitFils: number }
export interface Order {
  id: string;
  createdAt: string;
  lines: OrderLine[];
  subtotalFils: number;
  deliveryFils: number;
  totalFils: number;
  delivery: DeliveryInfo;
}

export const MAX_QTY = 10;

interface StoreValue {
  cart: CartLine[];
  cartItems: { product: Product; qty: number; lineFils: number }[];
  cartCount: number;
  subtotalFils: number;
  addToCart: (id: string, qty?: number) => void;
  setQty: (id: string, qty: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  favorites: string[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => boolean;
  orders: Order[];
  placeOrder: (delivery: DeliveryInfo) => Order;
  getOrder: (id: string) => Order | undefined;
  lastAdded: { id: string; at: number } | null;
}

const StoreContext = createContext<StoreValue | null>(null);
const K = { cart: 'souq.cart.v1', fav: 'souq.favorites.v1', orders: 'souq.orders.v1' };

function readCart(): CartLine[] {
  const stored = readJSON<unknown>(K.cart, []);
  if (!Array.isArray(stored)) return [];

  return stored.flatMap((line): CartLine[] => {
    if (typeof line !== 'object' || line === null) return [];
    const candidate = line as Record<string, unknown>;
    if (
      typeof candidate.id !== 'string' ||
      typeof candidate.qty !== 'number' ||
      !Number.isInteger(candidate.qty) ||
      candidate.qty <= 0 ||
      !getProduct(candidate.id)
    ) return [];
    return [{ id: candidate.id, qty: Math.min(MAX_QTY, candidate.qty) }];
  });
}

function readFavorites(): string[] {
  const stored = readJSON<unknown>(K.fav, []);
  if (!Array.isArray(stored)) return [];
  return [...new Set(stored.filter((id): id is string => typeof id === 'string' && Boolean(getProduct(id))))];
}

function readOrders(): Order[] {
  const stored = readJSON<unknown>(K.orders, []);
  return Array.isArray(stored) ? stored as Order[] : [];
}

function newOrderId() {
  const n = Date.now().toString(36).toUpperCase().slice(-5);
  const r = Math.floor(Math.random() * 1296).toString(36).toUpperCase().padStart(2, '0');
  return `SQ-${n}${r}`;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartLine[]>(readCart);
  const [favorites, setFavorites] = useState<string[]>(readFavorites);
  const [orders, setOrders] = useState<Order[]>(readOrders);
  const [lastAdded, setLastAdded] = useState<{ id: string; at: number } | null>(null);

  useEffect(() => writeJSON(K.cart, cart), [cart]);
  useEffect(() => writeJSON(K.fav, favorites), [favorites]);
  useEffect(() => writeJSON(K.orders, orders), [orders]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === K.cart) setCart(readCart());
      if (e.key === K.fav) setFavorites(readFavorites());
      if (e.key === K.orders) setOrders(readOrders());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const addToCart = useCallback((id: string, qty = 1) => {
    setCart((prev) => {
      const ex = prev.find((l) => l.id === id);
      if (ex) return prev.map((l) => (l.id === id ? { ...l, qty: Math.min(MAX_QTY, l.qty + qty) } : l));
      return [...prev, { id, qty: Math.min(MAX_QTY, qty) }];
    });
    setLastAdded({ id, at: Date.now() });
  }, []);
  const setQty = useCallback((id: string, qty: number) => {
    setCart((prev) =>
      qty <= 0 ? prev.filter((l) => l.id !== id) : prev.map((l) => (l.id === id ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)),
    );
  }, []);
  const removeFromCart = useCallback((id: string) => setCart((p) => p.filter((l) => l.id !== id)), []);
  const clearCart = useCallback(() => setCart([]), []);

  const isFavorite = useCallback((id: string) => favorites.includes(id), [favorites]);
  const toggleFavorite = useCallback(
    (id: string) => {
      const next = !favorites.includes(id);
      setFavorites((p) => (p.includes(id) ? p.filter((x) => x !== id) : [id, ...p]));
      return next;
    },
    [favorites],
  );

  const cartItems = useMemo(
    () =>
      cart.flatMap((l) => {
        const product = getProduct(l.id);
        return product ? [{ product, qty: l.qty, lineFils: unitFils(product) * l.qty }] : [];
      }),
    [cart],
  );
  const subtotalFils = useMemo(() => cartItems.reduce((s, i) => s + i.lineFils, 0), [cartItems]);
  const cartCount = useMemo(() => cart.reduce((s, l) => s + l.qty, 0), [cart]);

  const placeOrder = useCallback(
    (delivery: DeliveryInfo) => {
      const lines: OrderLine[] = cartItems.map(({ product, qty }) => ({
        id: product.id,
        name: product.name,
        brand: product.brand,
        image: product.image,
        size: product.size,
        qty,
        unitFils: unitFils(product),
      }));
      const sub = lines.reduce((s, l) => s + l.unitFils * l.qty, 0);
      const del = deliveryFils(delivery.method, sub);
      const order: Order = {
        id: newOrderId(),
        createdAt: new Date().toISOString(),
        lines,
        subtotalFils: sub,
        deliveryFils: del,
        totalFils: sub + del,
        delivery,
      };
      setOrders((p) => [order, ...p].slice(0, 20));
      writeJSON(K.orders, [order, ...orders].slice(0, 20));
      setCart([]);
      return order;
    },
    [cartItems, orders],
  );
  const getOrder = useCallback((id: string) => orders.find((o) => o.id === id), [orders]);

  const value: StoreValue = {
    cart, cartItems, cartCount, subtotalFils, addToCart, setQty, removeFromCart, clearCart,
    favorites, isFavorite, toggleFavorite, orders, placeOrder, getOrder, lastAdded,
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
