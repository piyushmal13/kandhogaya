import { parseDocument } from "htmlparser2";
import { selectAll } from "css-select";
import { removeElement, textContent } from "domutils";
type Child = ReturnType<typeof parseDocument>["children"][number];
type Element = Extract<Child, { attribs: unknown }>;

// Small read-only article extraction surface, plus deletion of boilerplate nodes.
function selection(nodes: Element[]) {
  return {
    length: nodes.length,
    first: () => selection(nodes.slice(0, 1)),
    attr: (key: string) => nodes[0]?.attribs[key],
    text: () => nodes.map(node => textContent(node)).join(""),
    remove: () => nodes.forEach(node => removeElement(node)),
    each(visit: (index: number, node: Element) => unknown) {
      for (const [index, node] of nodes.entries()) {
        if (visit(index, node) === false) break;
      }
    },
  };
}

export function loadHtml(html: string) {
  const document = parseDocument(html);
  const query = (selector: string | Element) => selection(
    typeof selector === "string" ? selectAll<Child, Element>(selector, document.children) : [selector]
  );
  return Object.assign(query, {root: () => ({text: () => textContent(document)})});
}
