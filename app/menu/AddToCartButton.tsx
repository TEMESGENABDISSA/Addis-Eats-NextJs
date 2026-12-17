"use client";

import { useState } from "react";
import { useCart } from "../providers";

type AddToCartButtonProps = {
  id: string;
  name: string;
  price: number;
};

export default function AddToCartButton({ id, name, price }: AddToCartButtonProps) {
  const { addToCart } = useCart();
  const [added, setAdded] = useState(false);

  const handleAdd = () => {
    addToCart({ id, name, price });
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  };

  return (
    <button
      onClick={handleAdd}
      className={`w-full rounded-full px-4 py-2.5 text-sm font-semibold transition-all ${
        added
          ? "bg-emerald-600 text-white"
          : "bg-brand-600 text-white hover:bg-brand-700 active:scale-[0.98]"
      }`}
    >
      {added ? "Added ✓" : "Add to cart"}
    </button>
  );
}
