import {afterEach, it, expect, vi} from "vitest";
import {encodePostText,confirmedPostId,resolveLinkedInCompanyContext} from "./linkedinPublisher";
import {JournalSyncController as journal} from "../controllers/JournalSyncController";
import {getLiveCandles} from "./liveOhlcvService";
import {validateHistory} from "../../src/lib/research/history";
import {goldSpot} from "./goldSpot";

afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();vi.unstubAllEnvs()});
it("never invents a receipt, including when a webhook only queued delivery",async()=>{
  expect(await confirmedPostId(new Response("",{status:201}))).toBeUndefined();
  expect(await confirmedPostId(Response.json({id:"urn:li:share:123"},{status:202}))).toBeUndefined();
  expect(await confirmedPostId(Response.json({id:"urn:li:share:123"}))).toBe("urn:li:share:123");
});
it("only discovers the branded organization",async()=>{
  vi.stubEnv("LINKEDIN_AUTHOR_URN","urn:li:person:42");
  vi.stubEnv("LINKEDIN_ORG_URN","");
  vi.stubEnv("LINKEDIN_ACCESS_TOKEN","test");
  for(const vanityName of ["other","ifxtrades"]){
    vi.stubGlobal("fetch",async()=>Response.json({elements:[{id:12345,vanityName}]}));
    expect((await resolveLinkedInCompanyContext({allowRemoteDb:false})).orgUrn).toBe(vanityName==="other"?"":"urn:li:organization:12345");
  }
});
it("loads validated historical gold without treating it as spot",async()=>{
  vi.stubEnv("IFX_DUKASCOPY_HISTORY","false");
  for(const tf of ["15m","1h","4h","1d"] as const){
    const res=await getLiveCandles("XAUUSD",tf,500);
    expect(res.spot).toBeNull();
    expect(validateHistory(res,"XAUUSD",tf,Date.UTC(2026,11,1)).bars).toHaveLength(500);
  }
  vi.stubGlobal("fetch",async()=>Response.json({price:2500,currency:"USD",symbol:"XAG",updatedAt:new Date().toISOString()}));
  expect(await goldSpot()).toBeNull();
});
it.each([true,false])("pairs across regional MT5 pages and requires confirmed storage %s",async persisted=>{
  const entry={symbol:"XAUUSD",id:"1",positionId:"33",entryType:"DEAL_ENTRY_IN",type:"DEAL_TYPE_BUY",volume:1,price:2100,time:"2026-01-01T00:00:00Z"};
  const exit={...entry,id:"2",entryType:"DEAL_ENTRY_OUT",type:"DEAL_TYPE_SELL",price:2101,time:"2026-01-01T00:01:00Z",profit:100};
  const urls:string[]=[];
  vi.stubGlobal("fetch",async(url:string)=>{
    urls.push(url);
    if(url.includes("provisioning"))return Response.json({region:"london",state:"DEPLOYED",connectionStatus:"CONNECTED"});
    if(url.includes("account-information"))return Response.json({currency:"USD",balance:1100});
    return Response.json(url.includes("offset=1000")?[exit]:[...Array(999).fill({type:"DEAL_TYPE_BALANCE"}),entry]);
  });
  vi.spyOn(journal as any,"resolveOrCreateJournalAccount").mockResolvedValue({accountId:"test",dbAvailable:true});
  vi.spyOn(journal as any,"upsertNormalizedTrades").mockResolvedValue({results:[{id:persisted?"row":null}],skipped:0,dbPersistenceAvailable:true});
  const result=await journal.pullMetaApiHistory("test","test","user");
  expect(urls.at(-1)).toContain("mt-client-api-v1.london.agiliumtrade.ai");
  expect(result).toMatchObject({ok:persisted,syncedCount:persisted?1:0,pairedTrades:1,dealsFetched:1001});
});

it("escapes markup across the entire LinkedIn payload and respects size after encoding",()=>{
  expect(encodePostText("Plan #FX a_b")).toBe("Plan \\#FX a\\_b");
  expect(encodePostText("(".repeat(2800))).toHaveLength(2998);
});
