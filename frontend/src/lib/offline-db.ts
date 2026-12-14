import Dexie, { type Table } from "dexie";

export interface OfflineFarmer {
  id?: number;
  client_uuid: string;
  full_name_en: string;
  full_name_ne: string;
  citizenship_no: string;
  pan_no?: string;
  phone: string;
  ward_no: number;
  kyc_verified: boolean;
  ocr_confidence: number;
  id_doc_hash?: string;
  synced: number; // 0 = pending, 1 = synced
}

export interface OfflineHarvestEntry {
  id?: number;
  client_uuid: string;
  farmer_id?: string;
  farmer_citizenship_no?: string;
  farmer_name_display: string;
  ward_no: number;
  crop_type: "CARDAMOM" | "GINGER" | "AKABARE" | "CABBAGE" | "POTATO" | "OTHER";
  grade: "A" | "B" | "C";
  net_weight_kg: number;
  rate_per_kg: number;
  total_value_npr: number;
  transit_pass_client_uuid?: string;
  recorded_at_bs: string;
  recorded_at: string;
  synced: number;
}

export interface OfflineTransitPass {
  id?: number;
  client_uuid: string;
  chalani_code: string;
  origin_ward: number;
  vehicle_no: string;
  driver_name: string;
  driver_phone: string;
  destination_hub: string;
  total_weight_kg: number;
  municipal_tax_npr: number;
  tax_paid: boolean;
  hmac_signature: string;
  issued_at: string;
  synced: number;
}

export interface OfflineCheckpostLog {
  id?: number;
  client_uuid: string;
  chalani_code?: string;
  gate_name: string;
  scan_result: "VERIFIED" | "UNREGISTERED_FLAG" | "WEIGHT_MISMATCH" | "INVALID_QR";
  spot_tax_collected_npr: number;
  notes?: string;
  latitude?: number;
  longitude?: number;
  scanned_at: string;
  synced: number;
}

class KoshiOfflineDB extends Dexie {
  farmers!: Table<OfflineFarmer>;
  harvestEntries!: Table<OfflineHarvestEntry>;
  transitPasses!: Table<OfflineTransitPass>;
  checkpostLogs!: Table<OfflineCheckpostLog>;

  constructor() {
    super("koshi_agrisync_offline");
    this.version(1).stores({
      farmers: "++id, client_uuid, citizenship_no, synced",
      harvestEntries: "++id, client_uuid, transit_pass_client_uuid, synced",
      transitPasses: "++id, client_uuid, chalani_code, synced",
      checkpostLogs: "++id, client_uuid, chalani_code, synced",
    });
  }
}

export const offlineDb = new KoshiOfflineDB();

export async function countPendingSyncItems(): Promise<number> {
  const [f, h, p, c] = await Promise.all([
    offlineDb.farmers.where("synced").equals(0).count(),
    offlineDb.harvestEntries.where("synced").equals(0).count(),
    offlineDb.transitPasses.where("synced").equals(0).count(),
    offlineDb.checkpostLogs.where("synced").equals(0).count(),
  ]);
  return f + h + p + c;
}
