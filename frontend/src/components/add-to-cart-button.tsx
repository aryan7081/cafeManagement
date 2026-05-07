"use client";

import { useAppStore } from "@/providers/app-store";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Phase = "idle" | "loading" | "added";

const LOADING_MS = 200;
const SUCCESS_MS = 1400;

export type AddToCartButtonProps = {
  disabled?: boolean;
  idleLabel?: string;
  loadingLabel?: string;
  addedLabel?: string;
  className?: string;
} & (
  | {
      /** Menu line item: syncs with cart and shows − / qty / + after first add. */
      menuItemId: number;
      name: string;
      pricePaise: number;
      image?: string;
      onAdd?: never;
    }
  | {
      /** Bundle / custom add (e.g. deals): one-shot button with short success state. */
      onAdd: () => void;
      menuItemId?: never;
      name?: never;
      pricePaise?: never;
      image?: never;
    }
);

function cx(...parts: (string | false | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

function MenuLineQtyControl({
  menuItemId,
  name,
  pricePaise,
  image,
  disabled,
  className,
}: {
  menuItemId: number;
  name: string;
  pricePaise: number;
  image?: string;
  disabled?: boolean;
  className?: string;
}) {
  const { cart, addToCart, setQuantity } = useAppStore();
  const qty = useMemo(
    () => cart.find((l) => l.menuItemId === menuItemId)?.quantity ?? 0,
    [cart, menuItemId],
  );

  const inc = () => {
    if (disabled) return;
    if (qty === 0) {
      addToCart({ menuItemId, name, pricePaise, image });
    } else {
      setQuantity(menuItemId, qty + 1);
    }
  };

  const dec = () => {
    if (qty <= 0) return;
    setQuantity(menuItemId, qty - 1);
  };

  if (qty === 0) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={inc}
        className={cx(
          "relative inline-flex items-center justify-center rounded-full font-semibold",
          "text-white shadow-sm transition-all duration-200 ease-out",
          "motion-safe:active:scale-[0.97]",
          "min-w-[5.75rem] px-2.5 py-1.5 text-xs sm:min-w-[10rem] sm:px-4 sm:py-2 sm:text-sm",
          disabled
            ? "cursor-not-allowed bg-stone-300 text-stone-500 shadow-none"
            : "bg-brand hover:bg-brand-dark hover:shadow-md",
          className,
        )}
      >
        Add
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={`Quantity for ${name}`}
      className={cx(
        "inline-flex h-8 items-stretch overflow-hidden rounded-full border border-stone-200 bg-white shadow-sm sm:h-9",
        className,
      )}
    >
      <button
        type="button"
        onClick={dec}
        className={cx(
          "flex min-w-[2rem] items-center justify-center px-2 text-base font-bold leading-none text-ink",
          "transition-colors hover:bg-stone-100 active:bg-stone-200",
          "focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand",
        )}
        aria-label={`Remove one ${name} from cart`}
      >
        −
      </button>
      <span
        className="flex min-w-[1.75rem] items-center justify-center border-x border-stone-200 px-1 text-xs font-bold tabular-nums text-ink sm:min-w-[2rem] sm:text-sm"
        aria-live="polite"
      >
        {qty}
      </span>
      <button
        type="button"
        onClick={inc}
        disabled={disabled}
        className={cx(
          "flex min-w-[2rem] items-center justify-center px-2 text-base font-bold leading-none text-ink",
          "transition-colors hover:bg-stone-100 active:bg-stone-200",
          "focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand",
          disabled && "cursor-not-allowed text-stone-400 hover:bg-transparent active:bg-transparent",
        )}
        aria-label={`Add one more ${name} to cart`}
      >
        +
      </button>
    </div>
  );
}

export function AddToCartButton(props: AddToCartButtonProps) {
  if (
    "menuItemId" in props &&
    props.menuItemId != null &&
    props.name != null &&
    props.pricePaise != null
  ) {
    return (
      <MenuLineQtyControl
        menuItemId={props.menuItemId}
        name={props.name}
        pricePaise={props.pricePaise}
        image={props.image}
        disabled={props.disabled}
        className={props.className}
      />
    );
  }

  if (!("onAdd" in props) || !props.onAdd) {
    return null;
  }

  return (
    <BundleAddButton
      onAdd={props.onAdd}
      disabled={props.disabled}
      idleLabel={props.idleLabel}
      loadingLabel={props.loadingLabel}
      addedLabel={props.addedLabel}
      className={props.className}
    />
  );
}

function BundleAddButton({
  onAdd,
  disabled = false,
  idleLabel = "Add",
  loadingLabel = "Adding…",
  addedLabel = "Added to cart",
  className = "",
}: {
  onAdd: () => void;
  disabled?: boolean;
  idleLabel?: string;
  loadingLabel?: string;
  addedLabel?: string;
  className?: string;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const handleClick = () => {
    if (phase !== "idle" || disabled) return;

    clearTimers();
    setPhase("loading");

    const t1 = setTimeout(() => {
      onAdd();
      setPhase("added");
      const t2 = setTimeout(() => {
        setPhase("idle");
      }, SUCCESS_MS);
      timersRef.current.push(t2);
    }, LOADING_MS);
    timersRef.current.push(t1);
  };

  const isBusy = phase === "loading";
  const isAdded = phase === "added";
  const btnDisabled = disabled || isBusy || isAdded;

  return (
    <button
      type="button"
      disabled={btnDisabled}
      aria-busy={isBusy}
      onClick={handleClick}
      className={[
        "relative inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-full font-semibold",
        "text-white shadow-sm transition-all duration-200 ease-out",
        "motion-safe:active:scale-[0.97]",
        "min-w-[5.75rem] px-2.5 py-1.5 text-xs sm:min-w-[10rem] sm:px-4 sm:py-2 sm:text-sm",
        disabled && phase === "idle"
          ? "cursor-not-allowed bg-stone-300 text-stone-500 shadow-none"
          : phase === "idle"
            ? "bg-brand hover:bg-brand-dark hover:shadow-md"
            : phase === "loading"
              ? "cursor-wait bg-brand-dark shadow-inner"
              : "bg-emerald-600 shadow-md ring-2 ring-emerald-500/40",
        className,
      ].join(" ")}
    >
      {phase === "loading" ? (
        <>
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            {isBusy ? loadingLabel : addedLabel}
          </span>
          <span
            className="size-3.5 shrink-0 rounded-full border-2 border-white/25 border-t-white motion-safe:animate-spin sm:size-4"
            aria-hidden
          />
          <span className="hidden sm:inline" aria-hidden>
            {loadingLabel}
          </span>
          <span className="inline sm:hidden" aria-hidden>
            …
          </span>
        </>
      ) : phase === "added" ? (
        <>
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            {addedLabel}
          </span>
          <svg
            className="size-3.5 shrink-0 stroke-current stroke-2 sm:size-4"
            viewBox="0 0 24 24"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M20 6L9 17l-5-5" />
          </svg>
          <span className="hidden sm:inline" aria-hidden>
            {addedLabel}
          </span>
          <span className="inline sm:hidden" aria-hidden>
            Added
          </span>
        </>
      ) : (
        <span>{idleLabel}</span>
      )}
    </button>
  );
}
