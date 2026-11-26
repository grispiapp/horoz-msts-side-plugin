import { MstsLocation, MstsOrderDetail, MstsParty } from "@/types/msts.type";
import { SetFieldPayload } from "@/types/grispi.type";

export const ORDER_CODE_FIELD = "tu.siparis_kodu";

// Not sent yet: tu.alnmama_sebebi (not in the MSTS response)
const FIELDS = {
  status: "tu.pratix_statu",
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

/**
 * "Alım Yapıldı" -> "alim yapildi", so MSTS values match Grispi labels regardless of case and Turkish letters.
 */
const normalizeLabel = (label: string) =>
  label
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i")
    .replace(/\s+/g, " ")
    .trim();

// Category nodes of tu.pratix_statu ("Pratix Anlık Statü") in Horoz's tenant, matched to ANLIKSTATU
const STATUS_CATEGORY_IDS: Record<string, number> = Object.fromEntries(
  Object.entries({
    "Alım Yapıldı": 1910,
    "Alım Yapılıyor": 1904,
    "Çıkış Şubede": 1903,
    "Dağıtımda": 1917,
    "Ek Ödeme Bekleniyor": 1916, // Grispi label: "Ek Ödeme Bekleniyo"
    "İade": 1915,
    "Sipariş İptal Edildi": 1920,
    "Sipariş Oluştu": 1886,
    "Sipariş Onaylandı": 1907,
    "Sipariş Reddedildi": 1919,
    "Tekrar Sevk": 1908,
    "Teslimat Sorun": 1914,
    "Teslimat Sorun Onay": 1906,
    "Teslim Edildi": 1909,
    "Transfer Merkezinde": 1912,
    "Transfer Sürecinde": 1905,
    "Varış Merkezi Hatası": 1918,
    "Varış Şubede": 1911,
    "Varış Şubeye Sevk Edildi": 1913,
  }).map(([label, id]) => [normalizeLabel(label), id])
);

export function statusCategoryId(status: string | null): number | null {
  return status ? (STATUS_CATEGORY_IDS[normalizeLabel(status)] ?? null) : null;
}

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
    [FIELDS.status]: statusCategoryId(order.currentStatus)?.toString() ?? null,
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
