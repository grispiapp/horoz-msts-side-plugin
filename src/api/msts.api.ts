import { grispiAPI } from "@/grispi/client/api";
import { ApiResult } from "@/types/api.type";
import { MstsOrder, MstsOrderDetail } from "@/types/msts.type";

const API_BASE_URL =
  process.env.REACT_APP_PROXY_URL || "http://localhost:8080";

async function post<T>(
  path: string,
  body: Record<string, unknown>,
  signal?: AbortSignal
): Promise<ApiResult<T>> {
  const authorization = grispiAPI.authentication.getHeader("Authorization");

  if (!authorization) {
    return {
      statusCode: 401,
      data: { error: { description: "Oturum doğrulanamadı.", type: "UNAUTHORIZED" } },
    };
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: authorization,
      },
      body: JSON.stringify(body),
      signal,
    });

    const json = await response.json();

    // Errors thrown by the proxy middleware come as { statusCode, error } instead of { statusCode, data: { error } }
    if (json.error && !json.data) {
      return { statusCode: json.statusCode ?? response.status, data: { error: json.error } };
    }

    return json;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw error;
    }

    return {
      statusCode: 500,
      data: {
        error: {
          description: "Horoz sistemine ulaşılamadı.",
          type: "UNKNOWN_ERROR",
        },
      },
    };
  }
}

/**
 * Lists the orders of a phone number, newest first.
 */
export function searchOrders(phone: string, signal?: AbortSignal) {
  return post<MstsOrder[]>("/orders/search", { phone }, signal);
}

/**
 * Detail of one order. When phone is given, MSTS only returns the order if it belongs to that phone.
 */
export function getOrderDetail(orderCode: string, phone: string | null, signal?: AbortSignal) {
  return post<MstsOrderDetail>("/orders/detail", { orderCode, phone }, signal);
}
