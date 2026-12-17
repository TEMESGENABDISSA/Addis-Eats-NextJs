"use client";

import { useActionState } from "react";
import { placeOrder } from "../actions";
import { useCart } from "../providers";

// Force dynamic: This route will read session cookies and live pricing
export const dynamic = "force-dynamic";

const inputClass =
  "mt-1.5 w-full rounded-xl border-0 bg-cream-100 px-4 py-2.5 text-sm text-ink-900 ring-1 ring-cream-300 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-60";
const labelClass = "block text-sm font-medium text-ink-700";
const errorClass = "mt-1.5 text-sm text-red-600";

export default function CheckoutPage() {
  const { cart, clearCart } = useCart();
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const [state, formAction, pending] = useActionState(placeOrder, null);

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-ink-900">
          Checkout
        </h1>
        <div className="mt-8 rounded-2xl border border-dashed border-cream-300 bg-white/60 px-6 py-16 text-center">
          <p className="font-display text-xl font-semibold text-ink-700">
            Nothing to check out
          </p>
          <p className="mt-2 text-sm text-ink-500">
            Add a few dishes to your cart first.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-4xl font-semibold tracking-tight text-ink-900">
        Checkout
      </h1>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        {/* Delivery form */}
        <div className="rounded-2xl border border-cream-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="font-display text-xl font-semibold text-ink-900">
            Delivery details
          </h2>
          <form action={formAction} className="mt-6 space-y-5">
            <input type="hidden" name="cartItems" value={JSON.stringify(cart)} />

            <div>
              <label htmlFor="name" className={labelClass}>
                Full name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                placeholder="Abebe Kebede"
                className={inputClass}
                disabled={pending}
              />
              {state?.fieldErrors?.name && (
                <p className={errorClass}>{state.fieldErrors.name[0]}</p>
              )}
            </div>

            <div>
              <label htmlFor="phone" className={labelClass}>
                Phone
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                required
                placeholder="09... or +2519..."
                className={inputClass}
                disabled={pending}
              />
              {state?.fieldErrors?.phone && (
                <p className={errorClass}>{state.fieldErrors.phone[0]}</p>
              )}
            </div>

            <div>
              <label htmlFor="address" className={labelClass}>
                Delivery address
              </label>
              <textarea
                id="address"
                name="address"
                required
                rows={3}
                placeholder="Building, road, landmark — Bole, Addis Ababa"
                className={inputClass}
                disabled={pending}
              />
              {state?.fieldErrors?.address && (
                <p className={errorClass}>{state.fieldErrors.address[0]}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={pending}
              className="w-full rounded-full bg-brand-600 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:bg-ink-400"
            >
              {pending ? "Placing order…" : `Place order · ${total} birr`}
            </button>

            {state?.error && !state.fieldErrors && (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
                {state.error}
              </p>
            )}

            {state?.success && (
              <div className="rounded-2xl bg-emerald-50 px-5 py-4 ring-1 ring-emerald-200">
                <p className="font-semibold text-emerald-800">
                  Order placed successfully!
                </p>
                <p className="mt-1 text-sm text-emerald-700">
                  Order ID: {state.order.id} — track it from your receipt.
                </p>
              </div>
            )}
          </form>
        </div>

        {/* Order summary */}
        <aside className="h-fit rounded-2xl border border-cream-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-xl font-semibold text-ink-900">
            Order summary
          </h2>
          <ul className="mt-4 space-y-3">
            {cart.map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-ink-700">
                  {item.name}{" "}
                  <span className="text-ink-400">× {item.quantity}</span>
                </span>
                <span className="font-medium text-ink-900">
                  {item.price * item.quantity} birr
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex justify-between border-t border-cream-200 pt-4">
            <span className="font-semibold text-ink-900">Total</span>
            <span className="font-display text-2xl font-semibold text-brand-600">
              {total} birr
            </span>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-ink-400">
            Pay with TeleBirr or cash on delivery. Your order goes to the
            nearest partner kitchen as soon as you confirm.
          </p>
        </aside>
      </div>
    </div>
  );
}
