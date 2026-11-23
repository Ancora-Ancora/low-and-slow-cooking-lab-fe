import type { CookListOrder } from "./api";

const KEY = "lsl.cooks.order";
const ORDERS: readonly CookListOrder[] = ["custom", "last_cooked", "rating"];

/** The order last chosen on this device, `custom` when none or unreadable. */
export function readOrder(): CookListOrder {
  try {
    const stored = localStorage.getItem(KEY);
    return ORDERS.find((order) => order === stored) ?? "custom";
  } catch {
    return "custom";
  }
}

/** Remembers the order; storage may be blocked, then it is only not kept. */
export function saveOrder(order: CookListOrder): void {
  try {
    localStorage.setItem(KEY, order);
  } catch {
    // Not remembered; the home still works.
  }
}
