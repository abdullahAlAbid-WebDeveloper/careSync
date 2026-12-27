import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";

const SANDBOX_BASE = "https://sandbox.sslcommerz.com";
const LIVE_BASE = "https://securepay.sslcommerz.com";

interface SslSessionInput {
  paymentId: string;
  transactionId: string;
  amount: number;
  currency: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  productName: string;
}

interface SslSessionResponse {
  status?: string;
  sessionkey?: string;
  GatewayPageURL?: string;
  redirectGatewayURL?: string;
  failedreason?: string;
}

export interface SslValidationResponse {
  status?: string;
  tran_id?: string;
  val_id?: string;
  amount?: string | number;
  currency?: string;
  bank_tran_id?: string;
  card_type?: string;
  store_id?: string;
}

export interface SslSessionResult {
  sessionKey: string;
  gatewayUrl: string;
}

function getBaseUrl(): string {
  return env.SSL_IS_LIVE ? LIVE_BASE : SANDBOX_BASE;
}

function getCredentials(): { storeId: string; storePassword: string } {
  const storeId = env.SSL_STORE_ID?.trim();
  const storePassword = env.SSL_STORE_PASSWORD?.trim();

  if (!storeId || !storePassword) {
    throw new AppError(
      "Payment gateway is not configured. Please contact support.",
      503,
    );
  }

  return { storeId, storePassword };
}

export function getApiBaseUrl(): string {
  return (env.API_URL ?? `http://localhost:${env.PORT}`).replace(/\/$/, "");
}

export async function createSslSession(
  input: SslSessionInput,
): Promise<SslSessionResult> {
  const { storeId, storePassword } = getCredentials();
  const apiBase = getApiBaseUrl();

  const body = new URLSearchParams({
    store_id: storeId,
    store_passwd: storePassword,
    total_amount: input.amount.toFixed(2),
    currency: input.currency,
    tran_id: input.transactionId,
    success_url: `${apiBase}/api/payments/success`,
    fail_url: `${apiBase}/api/payments/fail`,
    cancel_url: `${apiBase}/api/payments/cancel`,
    ipn_url: `${apiBase}/api/payments/ipn`,
    product_name: input.productName,
    product_category: "Healthcare",
    product_profile: "general",
    cus_name: input.customerName,
    cus_email: input.customerEmail,
    cus_add1: "Dhaka",
    cus_city: "Dhaka",
    cus_state: "Dhaka",
    cus_postcode: "1200",
    cus_country: "Bangladesh",
    shipping_method: "NO",
    num_of_item: "1",
    value_a: input.paymentId,
  });

  if (input.customerPhone?.trim()) {
    body.set("cus_phone", input.customerPhone.trim());
  }

  let response: Response;
  try {
    response = await fetch(`${getBaseUrl()}/gwprocess/v4/api.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error("SSLCommerz session request failed:", error);
    throw new AppError("Payment gateway is currently unavailable", 502);
  }

  const payload = (await response.json().catch(() => null)) as
    | SslSessionResponse
    | null;

  const gatewayUrl =
    payload?.GatewayPageURL ?? payload?.redirectGatewayURL ?? "";
  const sessionKey = payload?.sessionkey ?? "";

  if (
    !response.ok ||
    payload?.status !== "SUCCESS" ||
    !sessionKey ||
    !gatewayUrl ||
    !/^https?:\/\//i.test(gatewayUrl)
  ) {
    console.error(
      "SSLCommerz session creation failed:",
      response.status,
      payload?.failedreason ?? "Unknown error",
    );
    throw new AppError(
      "Could not start the payment session. Please try again.",
      502,
    );
  }

  return { sessionKey, gatewayUrl };
}

export async function validateSslTransaction(
  valId: string,
): Promise<SslValidationResponse> {
  const { storeId, storePassword } = getCredentials();
  const query = new URLSearchParams({
    val_id: valId,
    store_id: storeId,
    store_passwd: storePassword,
    format: "json",
  });

  let response: Response;
  try {
    response = await fetch(
      `${getBaseUrl()}/validator/api/validationserverAPI.php?${query.toString()}`,
      {
        method: "GET",
        signal: AbortSignal.timeout(15_000),
      },
    );
  } catch (error) {
    console.error("SSLCommerz validation request failed:", error);
    throw new AppError("Payment gateway is currently unavailable", 502);
  }

  const payload = (await response.json().catch(() => null)) as
    | SslValidationResponse
    | null;

  if (!response.ok || !payload) {
    console.error(
      "SSLCommerz validation failed:",
      response.status,
      "empty or invalid response",
    );
    throw new AppError("Could not validate the payment", 502);
  }

  return payload;
}
