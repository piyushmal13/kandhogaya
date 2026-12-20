import {test} from "node:test";
import assert from "node:assert/strict";
import {parseResearchCsv} from "../../src/lib/research/csv.ts";
import {runBacktest,runHoldoutBacktest} from "../../src/lib/research/backtest.ts";

test("CSV-to-backtest pipeline calculates independently expected fills",()=>{
  const csv = ["time,open,high,low,close", "1700000000,10,10,10,10",
    "1700000060,9,9,9,9","1700000120,10,10,10,10","1700000180,20,20,12,12",
    "1700000240,11,11,11,11","1700000300,15,15,10,10"].join("\n");
  const data = parseResearchCsv(csv);
  const config = {fastPeriod:1,slowPeriod:2,initialCapital:1000,feeBps:0,slippageBps:0};
  const result = runBacktest(data,config);
  assert.equal(result.trades.length,1);
  assert.equal(result.trades[0].quantity,50);
  assert.equal(result.trades[0].entryTime,1700000180);
  assert.equal(result.trades[0].exitTime,1700000300);
  assert.equal(result.metrics.finalEquity,750);
  assert.equal(result.metrics.netReturnPct,-25);
  assert.throws(()=>runHoldoutBacktest(data,config,3),/candles/);
});
