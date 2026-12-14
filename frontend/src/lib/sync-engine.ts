import { apiFetch } from "@/lib/api-client";
import { countPendingSyncItems, offlineDb } from "@/lib/offline-db";
import { useAppStore } from "@/store/useAppStore";

export async function refreshQueuedCount(): Promise<number> {
  const count = await countPendingSyncItems();
  useAppStore.getState().setQueuedCount(count);
  return count;
}

export async function runOfflineBatchSync(): Promise<{
  synced: boolean;
  count: number;
}> {
  const store = useAppStore.getState();
  if (!navigator.onLine || !store.accessToken || store.isSyncing) {
    return { synced: false, count: await refreshQueuedCount() };
  }

  const [farmers, passes, harvests, logs] = await Promise.all([
    offlineDb.farmers.where("synced").equals(0).toArray(),
    offlineDb.transitPasses.where("synced").equals(0).toArray(),
    offlineDb.harvestEntries.where("synced").equals(0).toArray(),
    offlineDb.checkpostLogs.where("synced").equals(0).toArray(),
  ]);

  if (
    farmers.length === 0 &&
    passes.length === 0 &&
    harvests.length === 0 &&
    logs.length === 0
  ) {
    await refreshQueuedCount();
    return { synced: true, count: 0 };
  }

  store.setIsSyncing(true);
  try {
    await apiFetch("/sync/batch", {
      method: "POST",
      body: JSON.stringify({
        farmers: farmers.map((f) => ({
          full_name_en: f.full_name_en,
          full_name_ne: f.full_name_ne,
          citizenship_no: f.citizenship_no,
          pan_no: f.pan_no,
          phone: f.phone,
          ward_no: f.ward_no,
          kyc_verified: f.kyc_verified,
          ocr_confidence: f.ocr_confidence,
          id_doc_hash: f.id_doc_hash,
        })),
        transit_passes: passes.map((p) => ({
          client_uuid: p.client_uuid,
          chalani_code: p.chalani_code,
          origin_ward: p.origin_ward,
          vehicle_no: p.vehicle_no,
          driver_name: p.driver_name,
          driver_phone: p.driver_phone,
          destination_hub: p.destination_hub,
          total_weight_kg: p.total_weight_kg,
          municipal_tax_npr: p.municipal_tax_npr,
          tax_paid: p.tax_paid,
          hmac_signature: p.hmac_signature,
          issued_at: p.issued_at,
        })),
        harvest_entries: harvests.map((h) => ({
          client_uuid: h.client_uuid,
          farmer_id: h.farmer_id || undefined,
          farmer_citizenship_no: h.farmer_citizenship_no,
          ward_no: h.ward_no,
          crop_type: h.crop_type,
          grade: h.grade,
          net_weight_kg: h.net_weight_kg,
          rate_per_kg: h.rate_per_kg,
          total_value_npr: h.total_value_npr,
          transit_pass_client_uuid: h.transit_pass_client_uuid,
          recorded_at_bs: h.recorded_at_bs,
          recorded_at: h.recorded_at,
        })),
        checkpost_logs: logs.map((l) => ({
          client_uuid: l.client_uuid,
          chalani_code: l.chalani_code,
          gate_name: l.gate_name,
          scan_result: l.scan_result,
          spot_tax_collected_npr: l.spot_tax_collected_npr,
          notes: l.notes,
          latitude: l.latitude,
          longitude: l.longitude,
          scanned_at: l.scanned_at,
        })),
      }),
    });

    await Promise.all([
      ...farmers.map((f) => f.id && offlineDb.farmers.update(f.id, { synced: 1 })),
      ...passes.map((p) => p.id && offlineDb.transitPasses.update(p.id, { synced: 1 })),
      ...harvests.map((h) => h.id && offlineDb.harvestEntries.update(h.id, { synced: 1 })),
      ...logs.map((l) => l.id && offlineDb.checkpostLogs.update(l.id, { synced: 1 })),
    ]);

    const remaining = await refreshQueuedCount();
    return { synced: true, count: remaining };
  } catch {
    return { synced: false, count: await refreshQueuedCount() };
  } finally {
    useAppStore.getState().setIsSyncing(false);
  }
}
