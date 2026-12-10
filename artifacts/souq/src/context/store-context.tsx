import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '@/context/auth-context';
import { brandsFor, categoriesFor, getProduct, seedProducts, type Product } from '@/lib/catalog';
import { unitFils, deliveryFils, type DeliveryMethod } from '@/lib/money';
import { readJSON, writeJSON } from '@/lib/storage';
import { supabase } from '@/lib/supabase';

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
type CatalogState = 'loading' | 'ready' | 'offline' | 'error';

interface StoreValue {
  products: Product[];
  categories: string[];
  brands: string[];
  catalogState: CatalogState;
  catalogError: string | null;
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
  toggleFavorite: (id: string) => Promise<boolean>;
  orders: Order[];
  accountDataLoading: boolean;
  accountDataError: string | null;
  placeOrder: (delivery: DeliveryInfo) => Promise<Order>;
  getOrder: (id: string) => Order | undefined;
  lastAdded: { id: string; at: number } | null;
}

const StoreContext = createContext<StoreValue | null>(null);
const K = { cart: 'souq.cart.v1', fav: 'souq.favorites.v1', orders: 'souq.orders.v1' };

function readCart(productList: Product[] = seedProducts): CartLine[] {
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
      !getProduct(productList, candidate.id)
    ) return [];
    return [{ id: candidate.id, qty: Math.min(MAX_QTY, candidate.qty) }];
  });
}

function readFavorites(productList: Product[] = seedProducts): string[] {
  const stored = readJSON<unknown>(K.fav, []);
  if (!Array.isArray(stored)) return [];
  return [...new Set(stored.filter((id): id is string => typeof id === 'string' && Boolean(getProduct(productList, id))))];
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

function fromOrderRow(row: Record<string, unknown>): Order {
  return {
    id: String(row.id),
    createdAt: String(row.created_at),
    lines: row.lines as OrderLine[],
    subtotalFils: Number(row.subtotal_fils),
    deliveryFils: Number(row.delivery_fils),
    totalFils: Number(row.total_fils),
    delivery: row.delivery as DeliveryInfo,
  };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>(seedProducts);
  const [catalogState, setCatalogState] = useState<CatalogState>(supabase ? 'loading' : 'offline');
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [cart, setCart] = useState<CartLine[]>(readCart);
  const [favorites, setFavorites] = useState<string[]>(readFavorites);
  const [orders, setOrders] = useState<Order[]>(readOrders);
  const [accountDataLoading, setAccountDataLoading] = useState(false);
  const [accountDataError, setAccountDataError] = useState<string | null>(null);
  const [lastAdded, setLastAdded] = useState<{ id: string; at: number } | null>(null);

  useEffect(() => {
    if (!supabase) {
      setCatalogState('offline');
      return;
    }
    let active = true;
    void supabase.from('products').select('*').order('popularity', { ascending: false }).then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setCatalogError(error.message);
        setCatalogState('error');
        return;
      }
      const rows = (data ?? []).map((row) => ({
        id: row.id,
        name: row.name,
        brand: row.brand,
        category: row.category,
        gender: row.gender as Product['gender'],
        price: Number(row.price),
        image: row.image,
        description: row.description,
        size: row.size,
        sourceURL: row.source_url,
        priceStatus: row.price_status as Product['priceStatus'],
        priceCheckedAt: row.price_checked_at,
        popularity: row.popularity,
        isNew: row.is_new,
        isOffer: row.is_offer,
      }));
      setProducts(rows);
      setCatalogError(null);
      setCatalogState('ready');
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    writeJSON(K.cart, cart);
  }, [cart]);

  useEffect(() => {
    if (!user) {
      writeJSON(K.fav, favorites);
      writeJSON(K.orders, orders);
    }
  }, [favorites, orders, user]);

  useEffect(() => {
    if (!user) {
      setFavorites(readFavorites(products));
      setOrders(readOrders());
      setAccountDataLoading(false);
      setAccountDataError(null);
      return;
    }

    setFavorites([]);
    setOrders([]);
    setAccountDataLoading(true);
    if (!supabase) {
      setAccountDataLoading(false);
      setAccountDataError('Supabase is not configured, so account data cannot be loaded.');
      return;
    }

    let active = true;
    setAccountDataError(null);
    void Promise.all([
      supabase.from('favorites').select('product_id').order('created_at', { ascending: false }),
      supabase.from('orders').select('id,created_at,lines,subtotal_fils,delivery_fils,total_fils,delivery').order('created_at', { ascending: false }).limit(20),
    ]).then(([favoriteResult, orderResult]) => {
        if (!active) return;
        if (favoriteResult.error || orderResult.error) {
          setAccountDataError(favoriteResult.error?.message ?? orderResult.error?.message ?? 'Account data could not be loaded.');
          return;
        }
        setFavorites((favoriteResult.data ?? []).map((row) => row.product_id));
        setOrders((orderResult.data ?? []).map((row) => fromOrderRow(row as unknown as Record<string, unknown>)));
      }).catch((error: unknown) => {
        if (active) setAccountDataError(error instanceof Error ? error.message : 'Account data could not be loaded.');
      }).finally(() => {
        if (active) setAccountDataLoading(false);
      });
    return () => { active = false; };
  }, [user?.id, products]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === K.cart) setCart(readCart(products));
      if (!user && e.key === K.fav) setFavorites(readFavorites(products));
      if (!user && e.key === K.orders) setOrders(readOrders());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [products, user]);

  const addToCart = useCallback((id: string, qty = 1) => {
    setCart((prev) => {
      const ex = prev.find((line) => line.id === id);
      if (ex) return prev.map((line) => (line.id === id ? { ...line, qty: Math.min(MAX_QTY, line.qty + qty) } : line));
      return [...prev, { id, qty: Math.min(MAX_QTY, qty) }];
    });
    setLastAdded({ id, at: Date.now() });
  }, []);
  const setQty = useCallback((id: string, qty: number) => {
    setCart((prev) =>
      qty <= 0 ? prev.filter((line) => line.id !== id) : prev.map((line) => (line.id === id ? { ...line, qty: Math.min(MAX_QTY, qty) } : line)),
    );
  }, []);
  const removeFromCart = useCallback((id: string) => setCart((prev) => prev.filter((line) => line.id !== id)), []);
  const clearCart = useCallback(() => setCart([]), []);

  const isFavorite = useCallback((id: string) => favorites.includes(id), [favorites]);
  const toggleFavorite = useCallback(async (id: string) => {
    const wasSaved = favorites.includes(id);
    if (user && supabase) {
      const result = wasSaved
        ? await supabase.from('favorites').delete().eq('user_id', user.id).eq('product_id', id)
        : await supabase.from('favorites').insert({ user_id: user.id, product_id: id });
      if (result.error) throw result.error;
    }
    setFavorites((previous) => previous.includes(id) ? previous.filter((savedId) => savedId !== id) : [id, ...previous]);
    return !wasSaved;
  }, [favorites, user]);

  const cartItems = useMemo(
    () => cart.flatMap((line) => {
      const product = getProduct(products, line.id);
      return product ? [{ product, qty: line.qty, lineFils: unitFils(product) * line.qty }] : [];
    }),
    [cart, products],
  );
  const subtotalFils = useMemo(() => cartItems.reduce((sum, item) => sum + item.lineFils, 0), [cartItems]);
  const cartCount = useMemo(() => cart.reduce((sum, line) => sum + line.qty, 0), [cart]);

  const placeOrder = useCallback(async (delivery: DeliveryInfo) => {
    const lines: OrderLine[] = cartItems.map(({ product, qty }) => ({
      id: product.id,
      name: product.name,
      brand: product.brand,
      image: product.image,
      size: product.size,
      qty,
      unitFils: unitFils(product),
    }));
    const subtotal = lines.reduce((sum, line) => sum + line.unitFils * line.qty, 0);
    const deliveryAmount = deliveryFils(delivery.method, subtotal);
    const order: Order = {
      id: newOrderId(),
      createdAt: new Date().toISOString(),
      lines,
      subtotalFils: subtotal,
      deliveryFils: deliveryAmount,
      totalFils: subtotal + deliveryAmount,
      delivery,
    };

    if (user && supabase) {
      const { data, error } = await supabase.from('orders').insert({
        id: order.id,
        user_id: user.id,
        lines: order.lines,
        subtotal_fils: order.subtotalFils,
        delivery_fils: order.deliveryFils,
        total_fils: order.totalFils,
        delivery: order.delivery,
      }).select('created_at').single();
      if (error) throw error;
      order.createdAt = data.created_at;
    } else {
      writeJSON(K.orders, [order, ...orders].slice(0, 20));
    }

    setOrders((previous) => [order, ...previous].slice(0, 20));
    setCart([]);
    return order;
  }, [cartItems, orders, user]);
  const getOrder = useCallback((id: string) => orders.find((order) => order.id === id), [orders]);
  const categories = useMemo(() => categoriesFor(products), [products]);
  const brands = useMemo(() => brandsFor(products), [products]);

  const value: StoreValue = {
    products, categories, brands, catalogState, catalogError,
    cart, cartItems, cartCount, subtotalFils, addToCart, setQty, removeFromCart, clearCart,
    favorites, isFavorite, toggleFavorite, orders, accountDataLoading, accountDataError, placeOrder, getOrder, lastAdded,
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
}
