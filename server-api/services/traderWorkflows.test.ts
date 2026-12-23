import {it, expect} from "vitest";
import {linkedInStatus} from "./linkedinStatus";
import {highImpactCalendar} from "./highImpactCalendar";
import {stopsInsideLimit} from "../../src/components/calculators/CalculatorVisuals";

it("counts stops strictly above the floor",()=>{
  expect(stopsInsideLimit(5,1)).toBe(4);
  expect(stopsInsideLimit(4.5,1)).toBe(4);
  expect(stopsInsideLimit(1,2)).toBe(0);
});
it("does not count Telegram as LinkedIn or log raw errors",()=>{
  expect(linkedInStatus({telegram_sent:true})).toBe("delivery_unconfirmed");
  expect(linkedInStatus({reason:"Company Page REST (403): private"})).toBe("http_403");
  expect(linkedInStatus({sent:true})).toBe("sent");
});
it("exports unique high and extreme releases as UTC and escapes unsafe text",()=>{
  const ev={impact:"high",currency:"USD",title:"CPI, growth\r\nEND:VEVENT"+"€".repeat(60),scheduled_at:"2026-12-24T06:00:00+05:30"};
  const events=[ev,ev,{...ev,impact:"low",title:"low"},{...ev,impact:"extreme",title:"GDP"}];
  const feed=highImpactCalendar(events,0);
  expect(feed.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  expect(feed).toContain("DTSTART:20261224T003000Z");
  expect(feed).toContain("DTEND:20261224T010000Z");
  expect(feed).not.toContain("low");
  expect(feed.split("\r\n").every(l=>Buffer.byteLength(l)<=75)).toBe(true);
  expect(feed.match(/UID:.*/g)).toEqual(highImpactCalendar(events,1e6).match(/UID:.*/g));
});
