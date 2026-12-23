import { expect, it } from "vitest";
import { loadHtml } from "../../../shared/articleHtml";

it("extracts editorial text and metadata with no duplicated matches or script content", () => {
  const $ = loadHtml('<meta property="og:image" content="/gold"><nav><p>Skip</p></nav><main><article><h1>Gold</h1><p>FX &amp; <b>gold</b><script>skip</script></p><p>Two</p></article></main>');
  $("script, nav").remove();
  expect($('meta[property="og:image"]').attr("content")).toBe("/gold");
  expect($("h1").first().text()).toBe("Gold");
  const articles = $("article p, main p, p");
  expect(articles.length).toBe(2);
  const lines: string[] = [];
  articles.each((_, el) => { lines.push($(el).text()); return false; });
  expect(lines).toEqual(["FX & gold"]);
  expect($.root().text()).toBe("GoldFX & goldTwo");
});
