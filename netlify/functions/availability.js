import { getStore } from "@netlify/blobs";

export default async (req) => {
  const url = new URL(req.url);
  const date = url.searchParams.get("date");
  const stylist = url.searchParams.get("stylist") || "";

  if (!date) {
    return new Response(JSON.stringify({ taken: [] }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  const store = getStore("bookings");
  const { blobs } = await store.list({ prefix: `${date}___` });

  const taken = [];
  for (const b of blobs) {
    const parts = b.key.split("___");
    if (parts.length !== 3) continue;
    const time = decodeURIComponent(parts[1]);
    const keyStylist = decodeURIComponent(parts[2]);
    // Only block the slot if it's the exact same stylist, or either side is
    // "any available stylist" (a specific-stylist pick doesn't need to block
    // someone else picking a different named stylist at the same time).
    const isAny = (s) => s.toLowerCase().includes("any");
    if (keyStylist === stylist || isAny(keyStylist) || isAny(stylist)) {
      taken.push(time);
    }
  }

  return new Response(JSON.stringify({ taken }), {
    headers: { "Content-Type": "application/json" },
  });
};
