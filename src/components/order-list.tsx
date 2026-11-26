import { CheckIcon, ChevronRightIcon } from "@radix-ui/react-icons";
import { FC } from "react";

import { cn, formatMstsDate } from "@/lib/utils";
import { MstsOrder } from "@/types/msts.type";

interface OrderListProps {
  orders: MstsOrder[];
  currentCode: string | null;
  onOpen: (code: string) => void;
}

export const OrderList: FC<OrderListProps> = ({ orders, currentCode, onOpen }) => {
  return (
    <ul className="divide-y divide-line">
      {orders.map((order) => {
        const isCurrent = order.code === currentCode;

        return (
          <li key={order.code}>
            <button
              type="button"
              onClick={() => onOpen(order.code)}
              className="flex gap-2 items-center py-2 pr-2 pl-3 w-full text-left hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            >
              <span className="grid flex-1 min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-2">
                <span className="text-[13px] font-semibold tabular-nums truncate text-ink">
                  {order.code}
                </span>
                <span className="text-xs tabular-nums leading-5 whitespace-nowrap text-subtle">
                  {formatMstsDate(order.orderedAt)}
                </span>
                <span
                  className={cn(
                    "flex col-span-2 gap-1 items-center text-xs",
                    isCurrent ? "text-emerald-700" : "text-subtle"
                  )}
                  title={order.atfStatus ?? undefined}
                >
                  {isCurrent && <CheckIcon aria-hidden className="-ml-0.5 size-3.5" />}
                  {isCurrent
                    ? "Ticket'taki sipariş"
                    : order.atfCreated
                      ? "ATF kaydı var"
                      : "ATF kaydı yok"}
                </span>
              </span>
              <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-slate-400" />
            </button>
          </li>
        );
      })}
    </ul>
  );
};

export const OrderListSkeleton: FC = () => {
  return (
    <div aria-hidden className="divide-y divide-line">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="px-3 py-2.5 space-y-2">
          <span className="flex justify-between">
            <span className="w-24 h-3 rounded motion-safe:animate-pulse bg-slate-100" />
            <span className="w-16 h-3 rounded motion-safe:animate-pulse bg-slate-100" />
          </span>
          <span className="block w-20 h-2.5 rounded motion-safe:animate-pulse bg-slate-100" />
        </div>
      ))}
    </div>
  );
};
