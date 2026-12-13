export const onRequest: PagesFunction = () => {
  return new Response(JSON.stringify({ error: "Gone", status: 410 }), {
    status: 410,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      "CDN-Cache-Control": "no-store",
    },
  });
};
