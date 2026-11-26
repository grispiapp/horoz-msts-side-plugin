import { MstsLocation, MstsOrderDetail, MstsParty } from "@/types/msts.type";
import { SetFieldPayload } from "@/types/grispi.type";

export const ORDER_CODE_FIELD = "tu.siparis_kodu";

// Not sent yet:
// - tu.pratix_statu: category field, needs Horoz's category node ids
// - tu.alnmama_sebebi: not in the MSTS response
const FIELDS = {
  atfNumber: "tu.atf_numarasi",
  fullName: "tu.ad_soyad",
  phone: "tu.telefon_numaras",
  pickupAddress: "tu.cks_adresi",
  pickupBranch: "tu.cks_sube",
  deliveryAddress: "tu._vars_adresi",
  deliveryBranch: "tu.vars_sube",
  currentBranch: "tu._bulundugu_sube",
  sender: "tu.gonderici_bilgisi",
  receiver: "tu.alici_bilgisi",
  expectedPickup: "tu.beklenen_alm_tarihi_ve_saati",
  expectedDelivery: "tu.beklenen_teslim_tarihi_ve_saati",
};

export function formatAddress(place: Pick<MstsLocation, "address" | "district" | "city">): string {
  const region = [place.district, place.city].filter(Boolean).join("/");

  return [place.address, region].filter(Boolean).join(", ");
}

function formatParty(party: MstsParty | null): string {
  if (!party) return "";

  return [party.name, party.phone, formatAddress(party)].filter(Boolean).join(", ");
}

/**
 * End of the expected window in Istanbul time as epoch ms ("2026-02-11" + "08:30 - 17:00" -> 17:00).
 */
export function expectedAt(place: MstsLocation): number | null {
  if (!place.expectedDate) return null;

  const end = place.expectedWindow?.match(/(\d{2}):(\d{2})\s*$/);
  const time = end ? `${end[1]}:${end[2]}` : "00:00";

  return Date.parse(`${place.expectedDate}T${time}:00+03:00`);
}

/**
 * Every field is sent, empty ones as "" so values left from a previously sent order are cleared.
 */
export function buildTicketFields(order: MstsOrderDetail): SetFieldPayload[] {
  const values: Record<string, string | number | null> = {
    [ORDER_CODE_FIELD]: order.code,
    [FIELDS.atfNumber]: order.atfNumbers.join(", "),
    [FIELDS.fullName]: order.fullName,
    [FIELDS.phone]: order.phone && /^\d+$/.test(order.phone) ? Number(order.phone) : null,
    [FIELDS.pickupAddress]: formatAddress(order.pickup),
    [FIELDS.pickupBranch]: order.pickup.branch,
    [FIELDS.deliveryAddress]: formatAddress(order.delivery),
    [FIELDS.deliveryBranch]: order.delivery.branch,
    [FIELDS.currentBranch]: order.currentBranch,
    [FIELDS.sender]: formatParty(order.sender),
    [FIELDS.receiver]: formatParty(order.receiver),
    [FIELDS.expectedPickup]: expectedAt(order.pickup),
    [FIELDS.expectedDelivery]: expectedAt(order.delivery),
  };

  return Object.entries(values).map(([key, value]) => ({ key, value: value ?? "" }));
}
