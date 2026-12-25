import { getOffloadClient } from "../../src/lib/db/client";
import { linkedInStatus } from "./linkedinStatus";

// Share the same reservation between Render and the standalone cron.
// A timeout, crash or missing receipt requires review before another attempt.
export async function deliverOnce<T extends {sent:boolean;post_id?:string;error?:string}>(
  key:string, send:()=>Promise<T>, db=getOffloadClient()
):Promise<T | {sent:false;error:string;post_id?:undefined;verified_url?:undefined}> {
  if (!db) return {sent:false,error:"delivery_store_unavailable"};
  await db.execute(`CREATE TABLE IF NOT EXISTS linkedin_delivery (
    slot TEXT PRIMARY KEY, result TEXT NOT NULL, updated_at TEXT NOT NULL)`);
  const claim=await db.execute({
    sql:"INSERT OR IGNORE INTO linkedin_delivery VALUES (?, 'pending', datetime('now'))", args:[key]
  });
  if (claim.rowsAffected!==1) {
    const row=await db.execute({sql:"SELECT result FROM linkedin_delivery WHERE slot=?",args:[key]});
    const done=String(row.rows[0]?.result || "").startsWith("urn:li:");
    return {sent:false,error:done?"already_published_today":"Delivery unconfirmed. Check the company page before retrying."};
  }
  const result=await send();
  const status=linkedInStatus(result);
  if (result.sent && result.post_id) {
    await db.execute({sql:"UPDATE linkedin_delivery SET result=?, updated_at=datetime('now') WHERE slot=?",args:[result.post_id,key]});
  } else if (/^http_(400|401|403|404|426|429)$/.test(status)) {
    await db.execute({sql:"DELETE FROM linkedin_delivery WHERE slot=? AND result='pending'",args:[key]});
  }
  return result;
}
