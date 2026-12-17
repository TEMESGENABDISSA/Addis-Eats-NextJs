"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";
import type { Order } from "@/lib/orders";

type OrderStatusProps = {
  id: string;
  initialData: Order;
};

const statusStyles: Record<string, string> = {
  pending: "bg-gold-400/15 text-gold-500 ring-gold-400/30",
  confirmed: "bg-emerald-100 text-emerald-700 ring-emerald-300",
  cancelled: "bg-red-100 text-red-700 ring-red-300",
};

export default function OrderStatus({ id, initialData }: OrderStatusProps) {
  const { data, error, isLoading } = useSWR<Order>(
    `/api/orders/${id}`,
    fetcher,
    {
      fallbackData: initialData,
      refreshInterval: 5000,
      revalidateOnFocus: false,
    }
  );

  if (error) {
    return (
      <p className="mx-auto max-w-2xl px-4 py-12 text-red-600">
        Could not load the order.
      </p>
    );
  }

  if (!data) {
    return (
      <p className="mx-auto max-w-2xl px-4 py-12 text-ink-500">Loading…</p>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-4xl font-semibold tracking-tight text-ink-900">
        Order status
      </h1>

      <div className="mt-8 rounded-3xl border border-cream-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">
              Order ID
            </p>
            <p className="mt-0.5 font-mono text-sm text-ink-700">{data.id}</p>
          </div>
          <span
            className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize ring-1 ${statusStyles[data.status] ?? "bg-cream-100 text-ink-700 ring-cream-300"}`}
          >
            {data.status}
          </span>
        </div>

        <dl className="mt-8 grid gap-6 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-ink-400">
              Customer
            </dt>
            <dd className="mt-1 text-ink-900">{data.name}</dd>
            <dd className="text-sm text-ink-500">{data.phone}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-ink-400">
              Delivery address
            </dt>
            <dd className="mt-1 text-ink-900">{data.address}</dd>
          </div>
        </dl>

        <div className="mt-8 border-t border-cream-200 pt-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-400">
            Items
          </h2>
          {data.items.length === 0 ? (
            <p className="mt-2 text-sm text-ink-400">No items</p>
          ) : (
            <ul className="mt-3 divide-y divide-cream-100">
              {data.items.map((item, index) => (
                <li
                  key={index}
                  className="flex justify-between py-2.5 text-sm"
                >
                  <span className="text-ink-700">
                    {item.name}{" "}
                    <span className="text-ink-400">× {item.quantity}</span>
                  </span>
                  <span className="font-medium text-ink-900">
                    ETB {item.price * item.quantity}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-6 flex items-baseline justify-between border-t border-cream-200 pt-6">
          <span className="text-sm font-semibold text-ink-700">Total</span>
          <span className="font-display text-3xl font-semibold text-brand-600">
            ETB {data.total}
          </span>
        </div>

        <p className="mt-6 text-xs text-ink-400">
          Order placed {new Date(data.createdAt).toLocaleString()} · refreshes
          automatically every 5 seconds
        </p>
      </div>
    </div>
  );
}
