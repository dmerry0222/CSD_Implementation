import { OverlayToaster, Position, type Toaster, type ToastProps } from "@blueprintjs/core";
import { createRoot } from "react-dom/client";

/** Global Toaster, created once and mounted on document.body. */
let instance: Promise<Toaster> | null = null;
const get = () => (instance ??= OverlayToaster.createAsync({ position: Position.BOTTOM_RIGHT, maxToasts: 4 }, { domRenderer: (el, container) => createRoot(container).render(el) }));

export async function showToast(props: ToastProps & { key?: string }) {
  const { key, ...rest } = props;
  const t = await get();
  return t.show(rest, key);
}
export async function dismissToast(key: string) {
  (await get()).dismiss(key);
}
