"use client";

import type { CartLine, OrderMode } from "@/lib/types";
import {
  readCart,
  readOrderMode,
  writeCart,
  writeOrderMode,
} from "@/lib/client-api";
import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

type StoreCtx = {
  orderMode: OrderMode;
  setOrderMode: (m: OrderMode) => void;
  cart: CartLine[];
  addToCart: (item: {
    menuItemId: number;
    name: string;
    pricePaise: number;
    image?: string;
  }) => void;
  setQuantity: (menuItemId: number, quantity: number) => void;
  removeLine: (menuItemId: number) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotalPaise: number;
};

const Ctx = createContext<StoreCtx | null>(null);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [orderMode, setOrderModeState] = useState<OrderMode>("delivery");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);

  React.useEffect(() => {
    setOrderModeState(readOrderMode());
    setCart(readCart());
    setHydrated(true);
  }, []);

  const setOrderMode = useCallback((m: OrderMode) => {
    writeOrderMode(m);
    setOrderModeState(m);
  }, []);

  const persistCart = useCallback((next: CartLine[]) => {
    writeCart(next);
    setCart(next);
  }, []);

  const addToCart = useCallback(
    (item: {
      menuItemId: number;
      name: string;
      pricePaise: number;
      image?: string;
    }) => {
      setCart((prev) => {
        const idx = prev.findIndex((l) => l.menuItemId === item.menuItemId);
        let next: CartLine[];
        if (idx === -1) {
          next = [
            ...prev,
            {
              menuItemId: item.menuItemId,
              name: item.name,
              pricePaise: item.pricePaise,
              quantity: 1,
              image: item.image,
            },
          ];
        } else {
          next = prev.map((l, i) =>
            i === idx ? { ...l, quantity: l.quantity + 1 } : l,
          );
        }
        writeCart(next);
        return next;
      });
    },
    [],
  );

  const setQuantity = useCallback((menuItemId: number, quantity: number) => {
    setCart((prev) => {
      const next = prev
        .map((l) =>
          l.menuItemId === menuItemId ? { ...l, quantity } : l,
        )
        .filter((l) => l.quantity > 0);
      writeCart(next);
      return next;
    });
  }, []);

  const removeLine = useCallback((menuItemId: number) => {
    setCart((prev) => {
      const next = prev.filter((l) => l.menuItemId !== menuItemId);
      writeCart(next);
      return next;
    });
  }, []);

  const clearCart = useCallback(() => persistCart([]), [persistCart]);

  const cartCount = useMemo(
    () => cart.reduce((a, l) => a + l.quantity, 0),
    [cart],
  );

  const cartSubtotalPaise = useMemo(
    () => cart.reduce((a, l) => a + l.pricePaise * l.quantity, 0),
    [cart],
  );

  const value = useMemo<StoreCtx>(
    () => ({
      orderMode,
      setOrderMode,
      cart,
      addToCart,
      setQuantity,
      removeLine,
      clearCart,
      cartCount,
      cartSubtotalPaise,
    }),
    [
      addToCart,
      cart,
      cartCount,
      cartSubtotalPaise,
      clearCart,
      orderMode,
      removeLine,
      setOrderMode,
      setQuantity,
    ],
  );

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center text-sm text-stone-500">
        Loading…
      </div>
    );
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppStore must be used within AppStoreProvider");
  return v;
}
