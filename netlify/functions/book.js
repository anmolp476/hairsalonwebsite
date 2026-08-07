import { getStore } from "@netlify/blobs";

// Key format keeps date/time/stylist opaque-but-splittable via a rare separator.
function makeKey(date, time, stylist) {
  return [date, encodeURIComponent(time), encodeURIComponent(stylist)].join("___");
}

export default async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid request body" }), { status: 400 });
  }

  const { service, stylist, date, time, name, phone } = body || {};
  if (!service || !stylist || !date || !time || !name || !phone) {
    return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400 });
  }

  const store = getStore("bookings");
  const key = makeKey(date, time, stylist);

  // Best-effort conflict check. Two people submitting the exact same millisecond
  // could still both slip through — for a single-chair-per-stylist salon that's
  // an acceptable edge case, not something worth a full locking protocol for.
  const existing = await store.get(key);
  if (existing) {
    return new Response(JSON.stringify({ error: "conflict" }), {
      status: 409,
      headers: { "Content-Type": "application/json" },
    });
  }

  const ticketNum = Math.floor(100 + Math.random() * 900);
  const record = {
    service,
    stylist,
    date,
    time,
    name,
    phone,
    ticketNum,
    createdAt: new Date().toISOString(),
  };

  await store.set(key, JSON.stringify(record));

  return new Response(JSON.stringify({ ok: true, ticketNum }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};
