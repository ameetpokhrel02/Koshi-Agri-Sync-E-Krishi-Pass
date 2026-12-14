const DEFAULT_OFFLINE_SECRET =
  process.env.NEXT_PUBLIC_OFFLINE_QR_SECRET ||
  "koshi-ekrishi-hmac-sovereign-key-2083";

export interface KrishiQrPayload {
  chalani_code: string;
  vehicle_no: string;
  total_weight_kg: number;
  municipal_tax_npr: number;
  destination_hub?: string;
  origin_ward?: number;
  sig: string;
}

export function buildCanonicalMessage(
  chalaniCode: string,
  vehicleNo: string,
  totalWeightKg: number,
  municipalTaxNpr: number
): string {
  return `${chalaniCode.trim()}|${vehicleNo.trim()}|${Number(totalWeightKg).toFixed(2)}|${Number(municipalTaxNpr).toFixed(2)}`;
}

async function hmacSha256Hex(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function signKrishiPassOffline(
  chalaniCode: string,
  vehicleNo: string,
  totalWeightKg: number,
  municipalTaxNpr: number,
  secret: string = DEFAULT_OFFLINE_SECRET
): Promise<string> {
  const msg = buildCanonicalMessage(
    chalaniCode,
    vehicleNo,
    totalWeightKg,
    municipalTaxNpr
  );
  return hmacSha256Hex(msg, secret);
}

export async function verifyKrishiPassOffline(
  payload: KrishiQrPayload,
  secret: string = DEFAULT_OFFLINE_SECRET
): Promise<boolean> {
  if (!payload.chalani_code || !payload.vehicle_no || !payload.sig) {
    return false;
  }
  const expected = await signKrishiPassOffline(
    payload.chalani_code,
    payload.vehicle_no,
    payload.total_weight_kg,
    payload.municipal_tax_npr,
    secret
  );
  if (expected.length !== payload.sig.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ payload.sig.charCodeAt(i);
  }
  return diff === 0;
}
