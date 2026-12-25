import {it,expect,vi} from "vitest";
import {createClient} from "@libsql/client";
import {deliverOnce} from "./linkedinDelivery";
import {linkedInStatus,rejectionKind} from "./linkedinStatus";

it("reports the final rejection without reflecting API bodies",()=>{
  expect(linkedInStatus({error:"Company Page REST (400): failed | UGC (403): secret"})).toBe("http_403");
  expect(rejectionKind("Access token expired")).toBe("expired");
});
it("shares one receipt across competing workers and keeps ambiguous claims",async()=>{
  const db=createClient({url:"file::memory:"});
  try {
    const send=vi.fn(async()=>({sent:true,post_id:"urn:li:share:123"}));
    await Promise.all([deliverOnce("a",send,db),deliverOnce("a",send,db)]);
    await deliverOnce("b",async()=>({sent:false,error:"Delivery unconfirmed."}),db);
    await deliverOnce("b",send,db);
    expect(send).toHaveBeenCalledTimes(1);
    await deliverOnce("c",async()=>({sent:false,error:"Company Page API (400)"}),db);
    await deliverOnce("c",send,db);
    expect(send).toHaveBeenCalledTimes(2);
  } finally { db.close(); }
});
