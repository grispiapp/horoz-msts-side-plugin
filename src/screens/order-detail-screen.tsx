import { ArrowLeftIcon } from "@radix-ui/react-icons";
import { FC, useCallback, useEffect, useMemo, useState } from "react";

import { getOrderDetail } from "@/api/msts.api";
import { DetailRow, DetailSection } from "@/components/detail-section";
import { Button } from "@/components/ui/button";
import {
  changedFieldKeys,
  FIELDS,
  formatAddress,
  PlannedField,
  planTicketFields,
} from "@/lib/ticket-fields";
import { cn, formatMstsDate } from "@/lib/utils";
import { isApiError } from "@/types/api.type";
import { Ticket } from "@/types/grispi.type";
import { MstsLocation, MstsOrderDetail, MstsParty } from "@/types/msts.type";

interface OrderDetailScreenProps {
  code: string;
  phone: string | null;
  currentCode: string | null;
  ticket: Ticket | null;
  onBack: () => void;
  onSend: (plan: PlannedField[], code: string) => Promise<boolean>;
}

type DetailState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; order: MstsOrderDetail };

function formatExpected(place: MstsLocation): string | null {
  if (!place.expectedDate) return null;

  const window = place.expectedWindow?.replace(/\s*-\s*/, "–");

  return [formatMstsDate(place.expectedDate), window].filter(Boolean).join(", ");
}

// Sender and receiver are sent as one text field each, so the whole block changes together
const PartyRows: FC<{ party: MstsParty; changed: boolean }> = ({ party, changed }) => (
  <>
    <DetailRow label="Ad" changed={changed}>{party.name}</DetailRow>
    <DetailRow label="Telefon" changed={changed}>{party.phone}</DetailRow>
    <DetailRow label="Adres" changed={changed}>{formatAddress(party)}</DetailRow>
    <DetailRow label="Şube">{party.branch}</DetailRow>
  </>
);

export const OrderDetailScreen: FC<OrderDetailScreenProps> = ({
  code,
  phone,
  currentCode,
  ticket,
  onBack,
  onSend,
}) => {
  const [detail, setDetail] = useState<DetailState>({ status: "loading" });
  const [isSending, setIsSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setDetail({ status: "loading" });

      try {
        const response = await getOrderDetail(code, phone, signal);

        setDetail(
          isApiError(response)
            ? { status: "error", message: response.data.error.description }
            : { status: "done", order: response.data }
        );
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setDetail({ status: "error", message: "Sipariş detayı alınamadı." });
      }
    },
    [code, phone]
  );

  useEffect(() => {
    const abortController = new AbortController();
    load(abortController.signal);

    return () => abortController.abort();
  }, [load]);

  const order = detail.status === "done" ? detail.order : null;
  const replaces = order !== null && currentCode !== null && currentCode !== order.code;
  const plan = useMemo(() => (order ? planTicketFields(order) : []), [order]);
  const changes = useMemo(() => changedFieldKeys(plan, ticket), [plan, ticket]);
  const changed = (key: string) => changes.has(key);

  const send = async () => {
    if (!order) return;

    if (replaces && !confirming) {
      setConfirming(true);
      return;
    }

    setIsSending(true);
    setSendError(null);

    const ok = await onSend(plan, order.code);

    if (ok) {
      setConfirming(false);
    } else {
      setSendError("Ticket güncellenemedi. Tekrar deneyin.");
    }

    setIsSending(false);
  };

  return (
    <>
      <div className="px-2 pt-2 pb-2.5 border-b border-line">
        <div className="flex gap-1 items-center">
          <button
            type="button"
            onClick={onBack}
            aria-label="Sipariş listesine dön"
            className="flex justify-center items-center rounded-md size-8 text-subtle hover:bg-slate-100 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ArrowLeftIcon className="size-4" />
          </button>
          <h1 className="text-[13px] font-semibold tabular-nums text-ink">{code}</h1>
        </div>

        <div className="px-1 mt-2">
          {confirming && order ? (
            <div className="p-2 text-xs leading-5 bg-amber-50 rounded-md border border-amber-200 text-amber-900">
              <p>
                Ticket'taki <span className="font-medium tabular-nums">{currentCode}</span>{" "}
                bilgileri bu siparişle değiştirilecek.
              </p>
              <div className="flex gap-2 mt-2">
                <Button
                  size="sm"
                  variant="ghost"
                  className="px-2.5 h-8"
                  onClick={() => setConfirming(false)}
                >
                  Vazgeç
                </Button>
                <Button size="sm" className="flex-1 h-8" disabled={isSending} onClick={send}>
                  {isSending ? "Gönderiliyor…" : "Değiştir"}
                </Button>
              </div>
            </div>
          ) : (
            <Button className="w-full" disabled={!order || isSending} onClick={send}>
              {isSending ? "Gönderiliyor…" : "Grispi'ye gönder"}
            </Button>
          )}
          {sendError && (
            <p role="alert" className="mt-1.5 text-xs leading-5 text-red-700">
              {sendError}
            </p>
          )}
          {order && !sendError && (
            <p className="mt-1.5 text-xs leading-5 text-subtle">
              {changes.size === 0 ? (
                "Ticket'taki bilgiler bu siparişle aynı."
              ) : (
                <>
                  <span className="font-medium text-emerald-700">Yeşil</span> bilgiler ticket'ta
                  güncellenecek.
                </>
              )}
            </p>
          )}
        </div>
      </div>

      <div className="overflow-y-auto flex-1" aria-busy={detail.status === "loading"}>
        {detail.status === "loading" && (
          <div aria-hidden className="px-3 py-3 space-y-3">
            <span className="block w-32 h-4 rounded motion-safe:animate-pulse bg-slate-100" />
            <span className="block w-44 h-3 rounded motion-safe:animate-pulse bg-slate-100" />
            {[0, 1, 2].map((i) => (
              <span key={i} className="block pt-3 space-y-2 border-t border-line">
                <span className="block w-16 h-3 rounded motion-safe:animate-pulse bg-slate-100" />
                <span className="block w-full h-3 rounded motion-safe:animate-pulse bg-slate-100" />
                <span className="block w-3/4 h-3 rounded motion-safe:animate-pulse bg-slate-100" />
              </span>
            ))}
          </div>
        )}

        {detail.status === "error" && (
          <div role="alert" className="px-3 py-4 text-xs leading-5">
            <p className="text-red-700">{detail.message}</p>
            <button
              type="button"
              onClick={() => load()}
              className="mt-1 font-medium rounded-sm text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              Tekrar dene
            </button>
          </div>
        )}

        {order && (
          <div className="divide-y divide-line">
            <section className="px-3 py-3">
              <p
                className={cn(
                  "text-[15px] font-semibold leading-5",
                  changed(FIELDS.status) && order.currentStatus ? "text-emerald-700" : "text-ink"
                )}
              >
                {order.currentStatus ?? order.generalStatus ?? "Statü bilinmiyor"}
              </p>
              {order.currentStatus && order.generalStatus && (
                <p className="mt-0.5 text-xs leading-5 text-subtle">{order.generalStatus}</p>
              )}
              {order.currentBranch && (
                <p className="mt-2 text-xs leading-5 text-subtle">
                  Bulunduğu şube{" "}
                  <span
                    className={cn(
                      "font-medium",
                      changed(FIELDS.currentBranch) ? "text-emerald-700" : "text-ink"
                    )}
                  >
                    {order.currentBranch}
                  </span>
                </p>
              )}
            </section>

            <DetailSection title="Müşteri">
              <DetailRow label="Ad soyad" changed={changed(FIELDS.fullName)}>
                {order.fullName}
              </DetailRow>
              <DetailRow label="Telefon" changed={changed(FIELDS.phone)}>
                {order.phone}
              </DetailRow>
              <DetailRow label="Ödeme">{order.orderStatus}</DetailRow>
            </DetailSection>

            <DetailSection title="Alım">
              <DetailRow label="Adres" changed={changed(FIELDS.pickupAddress)}>
                {formatAddress(order.pickup)}
              </DetailRow>
              <DetailRow label="Şube" changed={changed(FIELDS.pickupBranch)}>
                {order.pickup.branch}
              </DetailRow>
              <DetailRow label="Beklenen" changed={changed(FIELDS.expectedPickup)}>
                {formatExpected(order.pickup)}
              </DetailRow>
            </DetailSection>

            <DetailSection title="Teslimat">
              <DetailRow label="Adres" changed={changed(FIELDS.deliveryAddress)}>
                {formatAddress(order.delivery)}
              </DetailRow>
              <DetailRow label="Şube" changed={changed(FIELDS.deliveryBranch)}>
                {order.delivery.branch}
              </DetailRow>
              <DetailRow label="Beklenen" changed={changed(FIELDS.expectedDelivery)}>
                {formatExpected(order.delivery)}
              </DetailRow>
            </DetailSection>

            <DetailSection title="ATF">
              {order.atfNumbers.length === 0 ? (
                <p className="text-xs leading-5 text-subtle">Bu sipariş için ATF kaydı oluşmamış.</p>
              ) : (
                <>
                  <DetailRow label="ATF no" changed={changed(FIELDS.atfNumber)}>
                    {order.atfNumbers.join(", ")}
                  </DetailRow>
                  <DetailRow label="Paket">
                    {order.packages
                      .map((item) => item.product)
                      .filter(Boolean)
                      .join(", ")}
                  </DetailRow>
                </>
              )}
            </DetailSection>

            {order.sender && (
              <DetailSection title="Gönderici">
                <PartyRows party={order.sender} changed={changed(FIELDS.sender)} />
              </DetailSection>
            )}

            {order.receiver && (
              <DetailSection title="Alıcı">
                <PartyRows party={order.receiver} changed={changed(FIELDS.receiver)} />
              </DetailSection>
            )}
          </div>
        )}
      </div>
    </>
  );
};
