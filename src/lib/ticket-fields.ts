import { CategoryNode } from "@/grispi/client/fields";
import { SetFieldPayload, Ticket } from "@/types/grispi.type";
import { MstsLocation, MstsOrderDetail, MstsParty } from "@/types/msts.type";

export const ORDER_CODE_FIELD = "tu.siparis_kodu";

// Not sent yet: tu.alnmama_sebebi (not in the MSTS response)
export const FIELDS = {
  orderCode: ORDER_CODE_FIELD,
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

export interface PlannedField {
  key: string;
  /** Name shown to the agent when the field can't be sent */
  name: string;
  /** "" clears the field */
  value: string | number;
  /** CATEGORY fields: the label to find among the field's category nodes when value is unknown */
  categoryLabel?: string;
}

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

// Category nodes of tu.pratix_statu ("Pratix Anlık Statü") in Horoz's tenant, matched to ANLIKSTATU.
// Statuses missing here are looked up by label when sending.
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

const category = (key: string, name: string, label: string | null, id?: number | null): PlannedField => ({
  key,
  name,
  value: id?.toString() ?? "",
  categoryLabel: label ?? "",
});

/**
 * Every field is planned, empty ones as "" so values left from a previously sent order are cleared.
 */
export function planTicketFields(order: MstsOrderDetail): PlannedField[] {
  const value = (key: string, name: string, v: string | number | null): PlannedField => ({
    key,
    name,
    value: v ?? "",
  });

  return [
    value(FIELDS.orderCode, "Sipariş numarası", order.code),
    category(FIELDS.status, "Statü", order.currentStatus, statusCategoryId(order.currentStatus)),
    value(FIELDS.atfNumber, "ATF numarası", order.atfNumbers.join(", ")),
    value(FIELDS.fullName, "Ad soyad", order.fullName),
    value(FIELDS.phone, "Telefon", order.phone && /^\d+$/.test(order.phone) ? Number(order.phone) : null),
    value(FIELDS.pickupAddress, "Çıkış adresi", formatAddress(order.pickup)),
    category(FIELDS.pickupBranch, "Çıkış şube", order.pickup.branch),
    value(FIELDS.deliveryAddress, "Varış adresi", formatAddress(order.delivery)),
    category(FIELDS.deliveryBranch, "Varış şube", order.delivery.branch),
    value(FIELDS.currentBranch, "Bulunduğu şube", order.currentBranch),
    value(FIELDS.sender, "Gönderici", formatParty(order.sender)),
    value(FIELDS.receiver, "Alıcı", formatParty(order.receiver)),
    value(FIELDS.expectedPickup, "Beklenen alım", expectedAt(order.pickup)),
    value(FIELDS.expectedDelivery, "Beklenen teslim", expectedAt(order.delivery)),
  ];
}

/**
 * Keys whose ticket value would change if the plan was sent.
 */
export function changedFieldKeys(plan: PlannedField[], ticket: Ticket | null): Set<string> {
  const changed = new Set<string>();

  for (const field of plan) {
    const current = ticket?.fieldMap?.[field.key];
    const isChanged =
      field.categoryLabel !== undefined && field.value === ""
        ? normalizeLabel(current?.userFriendlyValue ?? "") !== normalizeLabel(field.categoryLabel)
        : (current?.serializedValue ?? "") !== String(field.value);

    if (isChanged) changed.add(field.key);
  }

  return changed;
}

export interface SkippedField {
  field: PlannedField;
  /** missing: no category with that label; unavailable: the categories couldn't be loaded */
  reason: "missing" | "unavailable";
}

/**
 * Describes skipped fields for the agent, e.g. "Varış şube (MANİSA) Grispi'de seçenek olarak yok."
 */
export function describeSkipped(skipped: SkippedField[]): string | null {
  const missing = skipped.filter((item) => item.reason === "missing");
  const unavailable = skipped.filter((item) => item.reason === "unavailable");

  return (
    [
      missing.length > 0 &&
        `${missing.map(({ field }) => `${field.name} (${field.categoryLabel})`).join(", ")} Grispi'de seçenek olarak yok, gönderilmedi.`,
      unavailable.length > 0 &&
        `${unavailable.map(({ field }) => field.name).join(", ")} için Grispi seçenekleri alınamadı, gönderilmedi.`,
    ]
      .filter(Boolean)
      .join(" ") || null
  );
}

/**
 * Turns the plan into PATCH fields. Category labels are matched to the field's nodes by name; fields whose
 * label isn't found (or whose nodes can't be loaded) are left out instead of failing the whole update.
 */
export async function resolveTicketFields(
  plan: PlannedField[],
  getCategories: (fieldKey: string) => Promise<CategoryNode[]>
): Promise<{ fields: SetFieldPayload[]; skipped: SkippedField[] }> {
  const fields: SetFieldPayload[] = [];
  const skipped: SkippedField[] = [];

  for (const field of plan) {
    if (field.categoryLabel === undefined || field.value !== "" || field.categoryLabel === "") {
      fields.push({ key: field.key, value: field.value });
      continue;
    }

    try {
      const label = normalizeLabel(field.categoryLabel);
      const node = (await getCategories(field.key)).find(
        (item) => item.active !== false && normalizeLabel(item.label) === label
      );

      if (node) {
        fields.push({ key: field.key, value: node.fullIdPath ?? String(node.id) });
      } else {
        skipped.push({ field, reason: "missing" });
      }
    } catch {
      skipped.push({ field, reason: "unavailable" });
    }
  }

  return { fields, skipped };
}
