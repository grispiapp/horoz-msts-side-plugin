import { MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { observer } from "mobx-react-lite";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

import { searchOrders } from "@/api/msts.api";
import { OrderList, OrderListSkeleton } from "@/components/order-list";
import { Toast, ToastContent } from "@/components/toast";
import { Screen, ScreenContent } from "@/components/ui/screen";
import { useGrispi } from "@/contexts/grispi-context";
import { grispiAPI } from "@/grispi/client/api";
import {
  describeSkipped,
  ORDER_CODE_FIELD,
  PlannedField,
  resolveTicketFields,
} from "@/lib/ticket-fields";
import { isApiError } from "@/types/api.type";
import { MstsOrder } from "@/types/msts.type";

import { LoadingScreen } from "./loading-screen";
import { OrderDetailScreen } from "./order-detail-screen";

type SearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; phone: string; orders: MstsOrder[] };

type OpenOrder = { code: string; phone: string | null };

// Order codes contain letters (C2C26041225), phone numbers don't
const isOrderCode = (query: string) => /[a-z]/i.test(query);

export const HomeScreen = observer(() => {
  const { bundle, ticket, loading, refreshTicket } = useGrispi();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<SearchState>({ status: "idle" });
  const [openOrder, setOpenOrder] = useState<OpenOrder | null>(null);
  const [sentCode, setSentCode] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastContent | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fieldValue = ticket?.fieldMap?.[ORDER_CODE_FIELD]?.value;
  const currentCode = sentCode ?? (fieldValue ? String(fieldValue) : null);

  useEffect(() => {
    setSentCode(null);
  }, [ticket]);

  const runSearch = useCallback(async (phone: string) => {
    abortControllerRef.current?.abort();

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    setSearch({ status: "loading" });

    try {
      const response = await searchOrders(phone, abortController.signal);

      if (isApiError(response)) {
        setSearch({ status: "error", message: response.data.error.description });
      } else {
        setSearch({ status: "done", phone, orders: response.data });
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;

      setSearch({ status: "error", message: "Arama yapılamadı." });
    }
  }, []);

  const requesterPhone = bundle?.context.requester?.phone;

  useEffect(() => {
    if (!requesterPhone) return;

    setQuery(requesterPhone);
    runSearch(requesterPhone);
  }, [requesterPhone, runSearch]);

  const sendToTicket = async (plan: PlannedField[], code: string) => {
    if (!ticket) return false;

    const { fields, skipped } = await resolveTicketFields(plan, (key) =>
      grispiAPI.fields.getCategories(key)
    );

    try {
      await grispiAPI.tickets.updateTicket(ticket.key, { fields });
    } catch {
      return false;
    }

    await refreshTicket();
    setSentCode(code);
    setToast({
      title: "Gönderildi",
      description: [describeSkipped(skipped), "Görmek için ticket'ı yenileyin."]
        .filter(Boolean)
        .join(" "),
    });

    return true;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    const value = query.trim();

    if (!value) return;

    if (isOrderCode(value)) {
      setOpenOrder({ code: value.toUpperCase(), phone: null });
    } else {
      runSearch(value);
    }
  };

  const dismissToast = useCallback(() => setToast(null), []);

  if (loading) {
    return <LoadingScreen />;
  }

  return (
    <Screen>
      {openOrder ? (
        <OrderDetailScreen
          key={openOrder.code}
          code={openOrder.code}
          phone={openOrder.phone}
          currentCode={currentCode}
          ticket={ticket}
          onBack={() => setOpenOrder(null)}
          onSend={sendToTicket}
        />
      ) : (
        <>
          <div className="px-3 pt-3 pb-2.5 border-b border-line">
            <form role="search" onSubmit={handleSubmit} className="relative">
              <MagnifyingGlassIcon
                aria-hidden
                className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-subtle"
              />
              <input
                type="search"
                autoComplete="off"
                aria-label="Telefon veya sipariş numarası ile ara"
                placeholder="Telefon veya sipariş no"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pr-2.5 pl-8 w-full h-9 text-[13px] tabular-nums bg-white rounded-md border transition-colors outline-none border-line placeholder:text-subtle hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
              <button type="submit" className="sr-only">
                Ara
              </button>
            </form>

            <p className="mt-2 text-xs leading-5 text-subtle">
              {currentCode ? (
                <>
                  Ticket'taki sipariş:{" "}
                  <button
                    type="button"
                    onClick={() => setOpenOrder({ code: currentCode, phone: null })}
                    className="font-medium tabular-nums rounded-sm text-ink hover:text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    {currentCode}
                  </button>
                </>
              ) : (
                "Ticket'a henüz sipariş gönderilmedi."
              )}
            </p>
          </div>

          <ScreenContent aria-busy={search.status === "loading"}>
            {search.status === "idle" && (
              <p className="px-3 py-4 text-xs leading-5 text-subtle">
                {requesterPhone
                  ? "Aranıyor…"
                  : "Ticket'ta telefon numarası yok. Telefon veya sipariş numarasını yazıp Enter'a basın."}
              </p>
            )}

            {search.status === "loading" && <OrderListSkeleton />}

            {search.status === "error" && (
              <div role="alert" className="px-3 py-4 text-xs leading-5">
                <p className="text-red-700">{search.message}</p>
                <button
                  type="button"
                  onClick={() => runSearch(query.trim())}
                  className="mt-1 font-medium rounded-sm text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  Tekrar dene
                </button>
              </div>
            )}

            {search.status === "done" && search.orders.length === 0 && (
              <p className="px-3 py-4 text-xs leading-5 text-subtle">
                <span className="tabular-nums text-ink">{search.phone}</span> numarasına
                kayıtlı sipariş yok. Numarayı kontrol edip tekrar arayın.
              </p>
            )}

            {search.status === "done" && search.orders.length > 0 && (
              <>
                <p className="px-3 pt-2.5 pb-1 text-xs text-subtle">
                  {search.orders.length} sipariş, en yenisi üstte
                </p>
                <OrderList
                  orders={search.orders}
                  currentCode={currentCode}
                  onOpen={(code) => setOpenOrder({ code, phone: search.phone })}
                />
              </>
            )}
          </ScreenContent>
        </>
      )}

      <div role="status" aria-live="polite">
        {toast && <Toast toast={toast} onDismiss={dismissToast} />}
      </div>
    </Screen>
  );
});
