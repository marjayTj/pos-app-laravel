import React, { createContext, useContext, useMemo, useState } from 'react';

export type CounterItem = {
  id: string;
  name: string;
  barcode?: string | null;
  imageUrl?: string | null;
  price: number;
  costPrice: number;
  qty: number;
  stock: number;
  discount?: Discount | null;
};

type Client = {
  customerName: string;
  address: string;
  tin: string;
  businessStyle: string;
};

export type Discount = {
  type: 'amount' | 'percent';
  value: number;
};

type CounterOrderContextValue = {
  items: CounterItem[];
  subtotal: number;
  netTotal: number;
  itemDiscountTotal: number;
  orderDiscountAmount: number;
  totalDiscount: number;
  totalQty: number;
  discount: Discount;
  setDiscount: (d: Discount) => void;
  change: number;
  cashInput: string;
  paymentMethod: string;
  setPaymentMethod: (payment: string) => void;
  setCashInput: React.Dispatch<React.SetStateAction<string>>;
  resetPayment: () => void;
  client: Client;
  updateClient: (patch: Partial<Client>) => void;
  addItem: (item: {
    id: string;
    name: string;
    barcode?: string | null;
    imageUrl?: string | null;
    price: number;
    costPrice: number;
    stock: number;
  }) => void;
  increment: (id: string) => void;
  decrement: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  setItemDiscount: (id: string, discount: Discount | null) => void;
  remove: (id: string) => void;
  clear: () => void;
};

const CounterOrderContext = createContext<CounterOrderContextValue | null>(null);

export const CounterOrderProvider = ({ children }: { children: React.ReactNode }) => {
  const [order, setOrder] = useState<Record<string, CounterItem>>({});

  const computeLineDiscount = (lineTotal: number, lineDiscount?: Discount | null) => {
    if (!lineDiscount) return 0;
    const raw =
      lineDiscount.type === 'percent'
        ? lineTotal * (Number(lineDiscount.value ?? 0) / 100)
        : Number(lineDiscount.value ?? 0);
    return Math.min(Math.max(raw, 0), lineTotal);
  };

  const items = useMemo(() => Object.values(order), [order]);
  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.qty, 0),
    [items],
  );
  const totalQty = useMemo(() => items.reduce((sum, item) => sum + item.qty, 0), [items]);

  // FOR DISCOUNT
  const [discount, setDiscount] = useState<Discount>({ type: 'amount', value: 0 });
  const itemDiscountTotal = useMemo(
    () =>
      items.reduce((sum, item) => {
        const lineTotal = item.price * item.qty;
        return sum + computeLineDiscount(lineTotal, item.discount ?? null);
      }, 0),
    [items],
  );
  const eligibleOrderDiscountSubtotal = useMemo(
    () =>
      items.reduce((sum, item) => {
        if (item.discount) return sum;
        return sum + item.price * item.qty;
      }, 0),
    [items],
  );
  const rawOrderDiscountAmount =
    discount.type === 'percent'
      ? eligibleOrderDiscountSubtotal * (discount.value / 100)
      : discount.value;
  const orderDiscountAmount = Math.min(
    Math.max(rawOrderDiscountAmount, 0),
    eligibleOrderDiscountSubtotal,
  );
  const totalDiscount = itemDiscountTotal + orderDiscountAmount;

  //NET TOTAL
  const netTotal = Math.max(subtotal - totalDiscount, 0);

  const [cashInput, setCashInput] = useState('');

  const change = Math.max(Number(cashInput) - netTotal, 0);

  const [paymentMethod, setPaymentMethod] = useState('');

  const resetPayment = () => {
    setDiscount({ type: 'amount', value: 0 });
    setCashInput('');
    setClient({ customerName: '', address: '', tin: '', businessStyle: '' });
  };

  const addItem = (item: {
    id: string;
    name: string;
    barcode?: string | null;
    imageUrl?: string | null;
    price: number;
    costPrice: number;
    stock: number;
  }) => {
    setOrder((prev) => {
      const existing = prev[item.id];
      if (existing && existing.qty >= existing.stock) return prev;
      if (!existing && item.stock <= 0) return prev;
      const nextQty = existing ? existing.qty + 1 : 1;
      return { ...prev, [item.id]: { ...item, qty: nextQty } };
    });
  };

  const increment = (id: string) => {
    setOrder((prev) => {
      const existing = prev[id];
      if (!existing) return prev;
      if (existing.qty >= existing.stock) return prev;
      return { ...prev, [id]: { ...existing, qty: existing.qty + 1 } };
    });
  };

  const decrement = (id: string) => {
    setOrder((prev) => {
      const existing = prev[id];
      if (!existing) return prev;
      const nextQty = existing.qty - 1;
      if (nextQty <= 0) {
        const { [id]: _removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [id]: { ...existing, qty: nextQty } };
    });
  };

  const remove = (id: string) => {
    setOrder((prev) => {
      const { [id]: _removed, ...rest } = prev;
      return rest;
    });
  };

  const setQty = (id: string, qty: number) => {
    setOrder((prev) => {
      const existing = prev[id];
      if (!existing) return prev;
      if (!Number.isFinite(qty)) return prev;
      const normalized = Number(qty.toFixed(3));
      if (normalized <= 0) {
        const { [id]: _removed, ...rest } = prev;
        return rest;
      }
      const capped = Math.min(normalized, existing.stock);
      return { ...prev, [id]: { ...existing, qty: capped } };
    });
  };

  const setItemDiscount = (id: string, lineDiscount: Discount | null) => {
    setOrder((prev) => {
      const existing = prev[id];
      if (!existing) return prev;
      if (!lineDiscount || !Number.isFinite(lineDiscount.value) || lineDiscount.value <= 0) {
        const { discount: _prevDiscount, ...restItem } = existing;
        return { ...prev, [id]: { ...restItem, discount: null } };
      }
      const next: Discount = {
        type: lineDiscount.type === 'percent' ? 'percent' : 'amount',
        value: Math.max(Number(lineDiscount.value), 0),
      };
      return { ...prev, [id]: { ...existing, discount: next } };
    });
  };

  const clear = () => setOrder({});

  const [client, setClient] = useState<Client>({
    customerName: '',
    address: '',
    tin: '',
    businessStyle: '',
  });

  const updateClient = (patch: Partial<Client>) => {
    setClient((c) => ({ ...c, ...patch }));
  };

  const value: CounterOrderContextValue = {
    items,
    subtotal,
    itemDiscountTotal,
    orderDiscountAmount,
    totalDiscount,
    totalQty,
    discount,
    setDiscount,
    netTotal,
    client,
    change,
    cashInput,
    setCashInput,
    paymentMethod,
    setPaymentMethod,
    resetPayment,
    updateClient,
    addItem,
    increment,
    decrement,
    setQty,
    setItemDiscount,
    remove,
    clear,
  };

  return <CounterOrderContext.Provider value={value}>{children}</CounterOrderContext.Provider>;
};

export const useCounterOrder = () => {
  const ctx = useContext(CounterOrderContext);
  if (!ctx) {
    throw new Error('useCounterOrder must be used within CounterOrderProvider');
  }
  return ctx;
};
