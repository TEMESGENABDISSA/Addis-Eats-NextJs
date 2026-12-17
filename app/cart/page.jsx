"use client";

import Link from "next/link";
import { useCart } from "../providers";

export default function CartPage() {
  const { cart, removeFromCart, clearCart } = useCart();

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-4xl font-semibold tracking-tight text-ink-900">
        Your cart
      </h1>

      {cart.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-cream-300 bg-white/60 px-6 py-16 text-center">
          <p className="font-display text-xl font-semibold text-ink-700">
            Your cart is empty
          </p>
          <p className="mt-2 text-sm text-ink-500">
            The wats are waiting — go grab something delicious.
          </p>
          <Link
            href="/menu"
            className="mt-6 inline-block rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
          >
            Browse the menu
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 md:grid-cols-[1fr_320px]">
          <ul className="space-y-3">
            {cart.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between rounded-2xl border border-cream-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <p className="font-display text-lg font-semibold text-ink-900">
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-sm text-ink-500">
                    {item.price} birr × {item.quantity}
                  </p>
                </div>
                <div className="flex items-center gap-5">
                  <span className="font-display text-lg font-semibold text-brand-600">
                    {item.price * item.quantity} birr
                  </span>
                  <button
                    onClick={() => removeFromCart(item.id)}
                    className="text-sm font-medium text-ink-400 transition-colors hover:text-red-600"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <aside className="h-fit rounded-2xl border border-cream-200 bg-white p-6 shadow-sm">
            <h2 className="font-display text-lg font-semibold text-ink-900">
              Order summary
            </h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-ink-500">
                <dt>Items</dt>
                <dd>{cart.reduce((n, i) => n + i.quantity, 0)}</dd>
              </div>
              <div className="flex justify-between text-ink-500">
                <dt>Subtotal</dt>
                <dd>{total} birr</dd>
              </div>
              <div className="flex justify-between text-ink-500">
                <dt>Delivery</dt>
                <dd>Calculated at checkout</dd>
              </div>
            </dl>
            <div className="mt-4 flex justify-between border-t border-cream-200 pt-4">
              <span className="font-semibold text-ink-900">Total</span>
              <span className="font-display text-xl font-semibold text-brand-600">
                {total} birr
              </span>
            </div>
            <Link
              href="/checkout"
              className="mt-5 block rounded-full bg-brand-600 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-brand-700"
            >
              Proceed to checkout
            </Link>
            <button
              onClick={clearCart}
              className="mt-3 w-full text-center text-xs font-medium text-ink-400 transition-colors hover:text-red-600"
            >
              Clear cart
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
