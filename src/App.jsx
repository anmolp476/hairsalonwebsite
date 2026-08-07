import React, { useState, useMemo, useEffect } from "react";
import {
  Scissors,
  ShoppingBag,
  X,
  Plus,
  Minus,
  MapPin,
  Phone,
  Clock,
  Check,
  Menu as MenuIcon,
} from "lucide-react";

/* ---------------------------------------------------------
   DATA — replace with the real Brampton store's details
--------------------------------------------------------- */

const SERVICES = [
  { id: "s1", ticket: "001", name: "Men's Haircut", duration: "30 min", price: 24.99 },
  { id: "s2", ticket: "002", name: "Women's Haircut", duration: "45 min", price: 34.99 },
  { id: "s3", ticket: "003", name: "Kids Cut (12 & under)", duration: "20 min", price: 18.99 },
  { id: "s4", ticket: "004", name: "Senior Cut (65+)", duration: "25 min", price: 19.99 },
  { id: "s5", ticket: "005", name: "Beard Trim", duration: "15 min", price: 12.99 },
  { id: "s6", ticket: "006", name: "Buzz Cut", duration: "15 min", price: 16.99 },
  { id: "s7", ticket: "007", name: "Shampoo + Style", duration: "30 min", price: 22.99 },
  { id: "s8", ticket: "008", name: "Wash, Cut & Blow-dry", duration: "50 min", price: 39.99 },
];

const STYLISTS = ["Any available stylist", "Priya", "Marco", "Deanna", "Jas"];

const TIME_SLOTS = [
  "9:00 AM", "9:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
  "1:00 PM", "1:30 PM", "2:00 PM", "2:30 PM", "3:00 PM", "3:30 PM",
  "4:00 PM", "4:30 PM", "5:00 PM", "5:30 PM", "6:00 PM", "6:30 PM",
];

const GIFT_CARDS = [
  { id: "g25", name: "Gift Card", amount: 25 },
  { id: "g50", name: "Gift Card", amount: 50 },
  { id: "g100", name: "Gift Card", amount: 100 },
  { id: "g150", name: "Gift Card", amount: 150 },
];

const PRODUCTS = [
  { id: "p1", name: "Matte Pomade", price: 18.99, blurb: "Firm hold, no shine" },
  { id: "p2", name: "Daily Shampoo", price: 14.99, blurb: "Sulfate-free, 350ml" },
  { id: "p3", name: "Beard Oil", price: 16.99, blurb: "Sandalwood, 30ml" },
  { id: "p4", name: "Texturizing Spray", price: 19.99, blurb: "Sea-salt finish" },
];

const HOURS = [
  ["Mon – Fri", "9:00 AM – 8:00 PM"],
  ["Saturday", "9:00 AM – 6:00 PM"],
  ["Sunday", "10:00 AM – 5:00 PM"],
];

/* --------------------------------------------------------- */

const fontStyle = `
@import url('https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@500;700;900&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap');
.fch-display { font-family: 'Big Shoulders Display', sans-serif; }
.fch-body { font-family: 'Inter', sans-serif; }
.fch-mono { font-family: 'IBM Plex Mono', monospace; }
.ticket-notch::before, .ticket-notch::after {
  content: "";
  position: absolute;
  width: 16px;
  height: 16px;
  background: #F7F3EC;
  border-radius: 50%;
  top: 50%;
  transform: translateY(-50%);
}
.ticket-notch::before { left: -8px; }
.ticket-notch::after { right: -8px; }
`;

function currency(n) {
  return `$${n.toFixed(2)}`;
}

export default function App() {
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [shopTab, setShopTab] = useState("cards");
  const [booking, setBooking] = useState({
    service: null,
    stylist: STYLISTS[0],
    date: "",
    time: "",
    name: "",
    phone: "",
  });
  const [confirmedTicket, setConfirmedTicket] = useState(null);
  const [checkoutDone, setCheckoutDone] = useState(false);
  const [takenTimes, setTakenTimes] = useState([]);
  const [bookingError, setBookingError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Pull already-booked times whenever date or stylist changes, so the grid
  // can grey them out before the customer even tries to submit.
  useEffect(() => {
    if (!booking.date) {
      setTakenTimes([]);
      return;
    }
    const params = new URLSearchParams({ date: booking.date, stylist: booking.stylist });
    fetch(`/.netlify/functions/availability?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => setTakenTimes(data.taken || []))
      .catch(() => setTakenTimes([])); // fails quietly on localhost / before first deploy
  }, [booking.date, booking.stylist]);

  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);
  const cartTotal = useMemo(
    () => cart.reduce((sum, i) => sum + i.qty * i.price, 0),
    [cart]
  );

  function addToCart(item) {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) => (i.id === item.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { ...item, qty: 1 }];
    });
    setCartOpen(true);
  }

  function changeQty(id, delta) {
    setCart((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  }

  function removeItem(id) {
    setCart((prev) => prev.filter((i) => i.id !== id));
  }

  function encodeForm(data) {
    return Object.keys(data)
      .map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(data[k]))
      .join("&");
  }

  async function handleReserve(e) {
    e.preventDefault();
    if (!booking.service || !booking.date || !booking.time || !booking.name || !booking.phone) return;
    setBookingError("");
    setSubmitting(true);

    try {
      // Source of truth for conflict-checking: Netlify Function + Blobs.
      const res = await fetch("/.netlify/functions/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service: booking.service.name,
          stylist: booking.stylist,
          date: booking.date,
          time: booking.time,
          name: booking.name,
          phone: booking.phone,
        }),
      });

      if (res.status === 409) {
        setBookingError("That slot just got taken — pick another time below.");
        setBooking((b) => ({ ...b, time: "" }));
        const params = new URLSearchParams({ date: booking.date, stylist: booking.stylist });
        fetch(`/.netlify/functions/availability?${params.toString()}`)
          .then((r) => r.json())
          .then((data) => setTakenTimes(data.taken || []))
          .catch(() => {});
        setSubmitting(false);
        return;
      }

      if (!res.ok) throw new Error("booking failed");
      const data = await res.json();

      // Also send to Netlify Forms so the client gets an email notification —
      // the Function above is the conflict lock, this is the notification channel.
      fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: encodeForm({
          "form-name": "booking",
          service: booking.service.name,
          stylist: booking.stylist,
          date: booking.date,
          time: booking.time,
          name: booking.name,
          phone: booking.phone,
        }),
      }).catch(() => {});

      setConfirmedTicket({ ...booking, ticketNum: data.ticketNum });
    } catch (err) {
      // Expected on localhost / before the site is deployed on Netlify, since
      // Functions only run once actually hosted there.
      console.warn("Booking failed (expected on localhost):", err);
      setBookingError("Couldn't reach the booking system. This only works once deployed on Netlify.");
    } finally {
      setSubmitting(false);
    }
  }

  function mailtoConfirmation(ticket) {
    const subject = `Your First Choice Haircutters booking — #${ticket.ticketNum}`;
    const body =
      `Booking confirmed:\n\n` +
      `Service: ${ticket.service?.name}\n` +
      `Date: ${ticket.date}\n` +
      `Time: ${ticket.time}\n` +
      `Stylist: ${ticket.stylist}\n` +
      `Name: ${ticket.name}\n` +
      `Phone: ${ticket.phone}\n\n` +
      `Ticket #${ticket.ticketNum}`;
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function handleCheckout() {
    setCheckoutDone(true);
  }

  function closeCheckout() {
    setCheckoutDone(false);
    setCart([]);
    setCartOpen(false);
  }

  const scrollTo = (id) => {
    setNavOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="fch-body min-h-screen" style={{ background: "#F7F3EC", color: "#1B1B1D" }}>
      <style>{fontStyle}</style>

      {/* ---------------- HEADER ---------------- */}
      <header
        className="sticky top-0 z-40 border-b"
        style={{ background: "#1B1B1D", borderColor: "#3a3a3d" }}
      >
        <div className="max-w-6xl mx-auto px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scissors size={22} color="#C08A2E" />
            <div className="leading-none">
              <div className="fch-display text-white text-xl tracking-wide" style={{ fontWeight: 900 }}>
                FIRST CHOICE HAIRCUTTERS
              </div>
              <div className="fch-mono text-[11px] tracking-widest" style={{ color: "#C08A2E" }}>
                BRAMPTON &middot; WALK-INS WELCOME
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 fch-body text-sm" style={{ color: "#E9E5DC" }}>
            <button onClick={() => scrollTo("menu")} className="hover:text-white transition">Services</button>
            <button onClick={() => scrollTo("book")} className="hover:text-white transition">Book</button>
            <button onClick={() => scrollTo("shop")} className="hover:text-white transition">Shop</button>
            <button onClick={() => scrollTo("visit")} className="hover:text-white transition">Visit Us</button>
          </nav>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setCartOpen(true)}
              className="relative flex items-center gap-2 px-3 py-2 rounded-sm"
              style={{ background: "#7A1F2B" }}
            >
              <ShoppingBag size={16} color="#fff" />
              <span className="fch-mono text-xs text-white">{currency(cartTotal)}</span>
              {cartCount > 0 && (
                <span
                  className="fch-mono absolute -top-2 -right-2 text-[10px] w-5 h-5 rounded-full flex items-center justify-center text-white"
                  style={{ background: "#C08A2E" }}
                >
                  {cartCount}
                </span>
              )}
            </button>
            <button className="md:hidden text-white" onClick={() => setNavOpen((v) => !v)}>
              <MenuIcon size={22} />
            </button>
          </div>
        </div>
        {navOpen && (
          <div className="md:hidden flex flex-col px-5 pb-4 gap-3 fch-body text-sm" style={{ color: "#E9E5DC" }}>
            <button onClick={() => scrollTo("menu")} className="text-left">Services</button>
            <button onClick={() => scrollTo("book")} className="text-left">Book</button>
            <button onClick={() => scrollTo("shop")} className="text-left">Shop</button>
            <button onClick={() => scrollTo("visit")} className="text-left">Visit Us</button>
          </div>
        )}
      </header>

      {/* ---------------- HERO ---------------- */}
      <section className="max-w-6xl mx-auto px-5 pt-14 pb-16 grid md:grid-cols-5 gap-8 items-end">
        <div className="md:col-span-3">
          <div className="fch-mono text-xs tracking-widest mb-3" style={{ color: "#7A1F2B" }}>
            TAKE A NUMBER, TAKE YOUR SEAT
          </div>
          <h1
            className="fch-display leading-[0.9]"
            style={{ fontWeight: 900, fontSize: "clamp(2.6rem, 7vw, 5.2rem)" }}
          >
            BRAMPTON'S
            <br />
            EVERYDAY
            <br />
            <span style={{ color: "#7A1F2B" }}>BARBERSHOP.</span>
          </h1>
          <p className="mt-5 max-w-md text-[15px]" style={{ color: "#4A4A52" }}>
            No appointment required — but you can skip the wait and book your chair online.
            Fresh cuts, fair prices, five minutes from wherever you are in Brampton.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              onClick={() => scrollTo("book")}
              className="fch-body text-sm font-semibold px-6 py-3 text-white"
              style={{ background: "#7A1F2B" }}
            >
              Book My Chair
            </button>
            <button
              onClick={() => scrollTo("shop")}
              className="fch-body text-sm font-semibold px-6 py-3 border"
              style={{ borderColor: "#1B1B1D" }}
            >
              Shop Gift Cards
            </button>
          </div>
        </div>
        <div className="md:col-span-2 relative">
          <div
            className="relative p-5 fch-mono text-sm"
            style={{ background: "#1B1B1D", color: "#F7F3EC", clipPath: "polygon(0 0,100% 0,100% 92%,92% 100%,0 100%)" }}
          >
            <div className="flex justify-between border-b pb-2 mb-2" style={{ borderColor: "#4A4A52" }}>
              <span>NOW SERVING</span>
              <span style={{ color: "#C08A2E" }}>#047</span>
            </div>
            <div className="flex justify-between text-xs" style={{ color: "#a9a49a" }}>
              <span>YOUR NUMBER (WALK-IN)</span>
              <span>~15 MIN WAIT</span>
            </div>
            <div className="fch-display mt-1" style={{ fontSize: "3rem", fontWeight: 900 }}>
              #052
            </div>
            <div className="text-xs mt-2" style={{ color: "#a9a49a" }}>
              Prefer certainty? Book a time slot below and skip the ticket entirely.
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- SERVICES / MENU ---------------- */}
      <section id="menu" className="max-w-6xl mx-auto px-5 py-14">
        <SectionHeading eyebrow="THE MENU" title="Services & Pricing" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-2 gap-5 mt-8">
          {SERVICES.map((s) => (
            <div
              key={s.id}
              className="ticket-notch relative flex items-center justify-between px-5 py-4"
              style={{ background: "#fff", border: "1px dashed #b8b2a4" }}
            >
              <div className="flex items-center gap-4">
                <span className="fch-mono text-xs" style={{ color: "#C08A2E" }}>NO.{s.ticket}</span>
                <div>
                  <div className="fch-display text-lg" style={{ fontWeight: 700 }}>{s.name}</div>
                  <div className="fch-mono text-xs" style={{ color: "#4A4A52" }}>{s.duration}</div>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="fch-mono text-base font-semibold">{currency(s.price)}</span>
                <button
                  onClick={() => {
                    setBooking((b) => ({ ...b, service: s }));
                    scrollTo("book");
                  }}
                  className="fch-body text-xs font-semibold px-3 py-2 text-white"
                  style={{ background: "#1B1B1D" }}
                >
                  Book
                </button>
              </div>
            </div>
          ))}
        </div>
        <p className="fch-mono text-[11px] mt-4" style={{ color: "#8a8578" }}>
          Prices shown are placeholders — swap in your store's actual current pricing.
        </p>
      </section>

      {/* ---------------- BOOKING ---------------- */}
      <section id="book" className="py-16" style={{ background: "#1B1B1D" }}>
        <div className="max-w-6xl mx-auto px-5">
          <SectionHeading eyebrow="RESERVE A SEAT" title="Book Your Chair" light />
          <div className="grid md:grid-cols-5 gap-8 mt-8">
            <form onSubmit={handleReserve} className="md:col-span-3 grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="fch-mono text-xs" style={{ color: "#C08A2E" }}>SERVICE</label>
                <select
                  required
                  value={booking.service?.id || ""}
                  onChange={(e) =>
                    setBooking((b) => ({ ...b, service: SERVICES.find((s) => s.id === e.target.value) || null }))
                  }
                  className="w-full mt-1 px-3 py-3 fch-body text-sm"
                  style={{ background: "#F7F3EC" }}
                >
                  <option value="">Select a service…</option>
                  {SERVICES.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} — {currency(s.price)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="fch-mono text-xs" style={{ color: "#C08A2E" }}>STYLIST</label>
                <select
                  value={booking.stylist}
                  onChange={(e) => setBooking((b) => ({ ...b, stylist: e.target.value }))}
                  className="w-full mt-1 px-3 py-3 fch-body text-sm"
                  style={{ background: "#F7F3EC" }}
                >
                  {STYLISTS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>

              <div>
                <label className="fch-mono text-xs" style={{ color: "#C08A2E" }}>DATE</label>
                <input
                  required
                  type="date"
                  value={booking.date}
                  onChange={(e) => setBooking((b) => ({ ...b, date: e.target.value }))}
                  className="w-full mt-1 px-3 py-3 fch-body text-sm"
                  style={{ background: "#F7F3EC" }}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="fch-mono text-xs" style={{ color: "#C08A2E" }}>TIME</label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-2">
                  {TIME_SLOTS.map((t) => {
                    const isTaken = takenTimes.includes(t);
                    return (
                      <button
                        type="button"
                        key={t}
                        disabled={isTaken}
                        onClick={() => setBooking((b) => ({ ...b, time: t }))}
                        className="fch-mono text-[11px] py-2 border disabled:cursor-not-allowed disabled:opacity-40 disabled:line-through"
                        style={{
                          background: booking.time === t ? "#7A1F2B" : "transparent",
                          color: booking.time === t ? "#fff" : "#F7F3EC",
                          borderColor: booking.time === t ? "#7A1F2B" : "#4A4A52",
                        }}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
                {booking.date && (
                  <p className="fch-mono text-[10px] mt-1" style={{ color: "#8a8578" }}>
                    Greyed-out times are already booked for this date/stylist.
                  </p>
                )}
              </div>

              <div>
                <label className="fch-mono text-xs" style={{ color: "#C08A2E" }}>NAME</label>
                <input
                  required
                  value={booking.name}
                  onChange={(e) => setBooking((b) => ({ ...b, name: e.target.value }))}
                  className="w-full mt-1 px-3 py-3 fch-body text-sm"
                  style={{ background: "#F7F3EC" }}
                  placeholder="Your name"
                />
              </div>
              <div>
                <label className="fch-mono text-xs" style={{ color: "#C08A2E" }}>PHONE</label>
                <input
                  required
                  value={booking.phone}
                  onChange={(e) => setBooking((b) => ({ ...b, phone: e.target.value }))}
                  className="w-full mt-1 px-3 py-3 fch-body text-sm"
                  style={{ background: "#F7F3EC" }}
                  placeholder="(xxx) xxx-xxxx"
                />
              </div>

              {bookingError && (
                <div className="sm:col-span-2 fch-body text-sm px-3 py-2" style={{ background: "#7A1F2B", color: "#fff" }}>
                  {bookingError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="sm:col-span-2 fch-body font-semibold text-sm py-3 mt-2 text-white disabled:opacity-50"
                style={{ background: "#C08A2E" }}
              >
                {submitting ? "Checking availability…" : "Reserve My Chair"}
              </button>
            </form>

            <div className="md:col-span-2">
              {confirmedTicket ? (
                <div className="p-6 fch-mono text-sm" style={{ background: "#F7F3EC", color: "#1B1B1D" }}>
                  <div className="flex items-center gap-2 mb-3" style={{ color: "#7A1F2B" }}>
                    <Check size={18} /> <span className="font-semibold">CHAIR RESERVED</span>
                  </div>
                  <div className="fch-display" style={{ fontSize: "2.5rem", fontWeight: 900 }}>
                    #{confirmedTicket.ticketNum}
                  </div>
                  <div className="mt-3 space-y-1 text-xs" style={{ color: "#4A4A52" }}>
                    <div>{confirmedTicket.service?.name}</div>
                    <div>{confirmedTicket.date} at {confirmedTicket.time}</div>
                    <div>Stylist: {confirmedTicket.stylist}</div>
                    <div>{confirmedTicket.name} · {confirmedTicket.phone}</div>
                  </div>
                  <a
                    href={mailtoConfirmation(confirmedTicket)}
                    className="mt-4 inline-block fch-body text-xs font-semibold px-4 py-2 text-white"
                    style={{ background: "#1B1B1D" }}
                  >
                    Email me this confirmation
                  </a>
                  <div className="text-[11px] mt-3" style={{ color: "#8a8578" }}>
                    This slot is now locked for everyone else, and your client gets an email notification too.
                  </div>
                </div>
              ) : (
                <div className="p-6 border h-full flex items-center" style={{ borderColor: "#4A4A52" }}>
                  <p className="fch-body text-sm" style={{ color: "#a9a49a" }}>
                    Fill out the form and your ticket number shows up here — no app, no account, no fuss.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- SHOP ---------------- */}
      <section id="shop" className="max-w-6xl mx-auto px-5 py-16">
        <SectionHeading eyebrow="GIFT CARDS & PRODUCTS" title="Shop" />
        <div className="flex gap-2 mt-6 mb-8">
          <button
            onClick={() => setShopTab("cards")}
            className="fch-mono text-xs px-4 py-2"
            style={{
              background: shopTab === "cards" ? "#1B1B1D" : "transparent",
              color: shopTab === "cards" ? "#fff" : "#1B1B1D",
              border: "1px solid #1B1B1D",
            }}
          >
            GIFT CARDS
          </button>
          <button
            onClick={() => setShopTab("products")}
            className="fch-mono text-xs px-4 py-2"
            style={{
              background: shopTab === "products" ? "#1B1B1D" : "transparent",
              color: shopTab === "products" ? "#fff" : "#1B1B1D",
              border: "1px solid #1B1B1D",
            }}
          >
            PRODUCTS
          </button>
        </div>

        {shopTab === "cards" ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {GIFT_CARDS.map((g) => (
              <div key={g.id} className="p-5 flex flex-col justify-between" style={{ background: "#7A1F2B", color: "#fff" }}>
                <div>
                  <Scissors size={18} color="#C08A2E" />
                  <div className="fch-display mt-3" style={{ fontSize: "2rem", fontWeight: 900 }}>
                    ${g.amount}
                  </div>
                  <div className="fch-mono text-xs" style={{ color: "#e6c9a8" }}>GIFT CARD</div>
                </div>
                <button
                  onClick={() => addToCart({ id: g.id, name: `$${g.amount} Gift Card`, price: g.amount })}
                  className="fch-body text-xs font-semibold mt-5 py-2"
                  style={{ background: "#C08A2E", color: "#1B1B1D" }}
                >
                  Add to Cart
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {PRODUCTS.map((p) => (
              <div key={p.id} className="p-5 flex flex-col justify-between border" style={{ borderColor: "#1B1B1D" }}>
                <div>
                  <div className="fch-display text-lg" style={{ fontWeight: 700 }}>{p.name}</div>
                  <div className="fch-body text-xs mt-1" style={{ color: "#4A4A52" }}>{p.blurb}</div>
                  <div className="fch-mono text-sm mt-3 font-semibold">{currency(p.price)}</div>
                </div>
                <button
                  onClick={() => addToCart({ id: p.id, name: p.name, price: p.price })}
                  className="fch-body text-xs font-semibold mt-5 py-2 text-white"
                  style={{ background: "#1B1B1D" }}
                >
                  Add to Cart
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ---------------- VISIT / LOCATION ---------------- */}
      <section id="visit" className="py-16" style={{ background: "#EFE9DC" }}>
        <div className="max-w-6xl mx-auto px-5 grid md:grid-cols-2 gap-10">
          <div>
            <SectionHeading eyebrow="FIND US" title="Visit the Brampton Store" />
            <div className="mt-6 space-y-4 fch-body text-sm">
              <div className="flex items-start gap-3">
                <MapPin size={18} style={{ color: "#7A1F2B" }} className="mt-0.5" />
                <span>[Store address] — Brampton, ON&nbsp;[Postal Code]</span>
              </div>
              <div className="flex items-start gap-3">
                <Phone size={18} style={{ color: "#7A1F2B" }} className="mt-0.5" />
                <span>[Store phone number]</span>
              </div>
              <div className="flex items-start gap-3">
                <Clock size={18} style={{ color: "#7A1F2B" }} className="mt-0.5" />
                <div className="fch-mono text-xs space-y-1">
                  {HOURS.map(([d, h]) => (
                    <div key={d} className="flex gap-4">
                      <span style={{ width: "90px" }}>{d}</span>
                      <span>{h}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <p className="fch-mono text-[11px] mt-6" style={{ color: "#8a8578" }}>
              Placeholders above — drop in the real address, phone number, and hours for the Brampton location.
            </p>
          </div>
          <div
            className="h-64 md:h-full min-h-[220px] flex items-center justify-center fch-mono text-xs"
            style={{ background: "#1B1B1D", color: "#a9a49a" }}
          >
            MAP EMBED GOES HERE
          </div>
        </div>
      </section>

      {/* ---------------- FOOTER ---------------- */}
      <footer className="py-8" style={{ background: "#1B1B1D" }}>
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row justify-between items-center gap-3">
          <div className="fch-display text-white text-sm" style={{ fontWeight: 700 }}>
            FIRST CHOICE HAIRCUTTERS — BRAMPTON
          </div>
          <div className="fch-mono text-[11px]" style={{ color: "#8a8578" }}>
            Demo site — not affiliated with the official First Choice Haircutters brand site.
          </div>
        </div>
      </footer>

      {/* ---------------- CART DRAWER ---------------- */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setCartOpen(false)} />
          <div className="relative w-full max-w-sm h-full flex flex-col" style={{ background: "#F7F3EC" }}>
            <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#d8d2c4" }}>
              <span className="fch-display text-lg" style={{ fontWeight: 700 }}>Your Cart</span>
              <button onClick={() => setCartOpen(false)}><X size={20} /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {cart.length === 0 && (
                <p className="fch-body text-sm" style={{ color: "#8a8578" }}>Nothing in here yet.</p>
              )}
              {cart.map((item) => (
                <div key={item.id} className="flex items-center justify-between">
                  <div>
                    <div className="fch-body text-sm font-medium">{item.name}</div>
                    <div className="fch-mono text-xs" style={{ color: "#8a8578" }}>{currency(item.price)} each</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => changeQty(item.id, -1)} className="p-1 border" style={{ borderColor: "#1B1B1D" }}>
                      <Minus size={12} />
                    </button>
                    <span className="fch-mono text-sm w-4 text-center">{item.qty}</span>
                    <button onClick={() => changeQty(item.id, 1)} className="p-1 border" style={{ borderColor: "#1B1B1D" }}>
                      <Plus size={12} />
                    </button>
                    <button onClick={() => removeItem(item.id)} className="ml-1" style={{ color: "#7A1F2B" }}>
                      <X size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-5 py-4 border-t" style={{ borderColor: "#d8d2c4" }}>
              <div className="flex justify-between fch-mono text-sm mb-3">
                <span>SUBTOTAL</span>
                <span className="font-semibold">{currency(cartTotal)}</span>
              </div>
              <button
                disabled={cart.length === 0}
                onClick={handleCheckout}
                className="w-full fch-body font-semibold text-sm py-3 text-white disabled:opacity-40"
                style={{ background: "#7A1F2B" }}
              >
                Checkout
              </button>
              <p className="fch-mono text-[10px] mt-2" style={{ color: "#8a8578" }}>
                Demo checkout — connect a real payment processor (e.g. Stripe) to accept live payments.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- CHECKOUT CONFIRMATION ---------------- */}
      {checkoutDone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-5">
          <div className="absolute inset-0 bg-black/50" onClick={closeCheckout} />
          <div className="relative max-w-sm w-full p-6" style={{ background: "#F7F3EC" }}>
            <div className="flex items-center gap-2 mb-3" style={{ color: "#7A1F2B" }}>
              <Check size={20} /> <span className="fch-body font-semibold">Order placed (demo)</span>
            </div>
            <p className="fch-body text-sm" style={{ color: "#4A4A52" }}>
              Total charged: <span className="fch-mono font-semibold">{currency(cartTotal)}</span>. No real payment
              was processed — this confirms the cart flow works end to end.
            </p>
            <button
              onClick={closeCheckout}
              className="mt-5 w-full fch-body font-semibold text-sm py-3 text-white"
              style={{ background: "#1B1B1D" }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SectionHeading({ eyebrow, title, light }) {
  return (
    <div>
      <div className="fch-mono text-xs tracking-widest" style={{ color: "#C08A2E" }}>{eyebrow}</div>
      <h2
        className="fch-display mt-1"
        style={{ fontWeight: 900, fontSize: "clamp(1.8rem, 4vw, 2.6rem)", color: light ? "#fff" : "#1B1B1D" }}
      >
        {title}
      </h2>
    </div>
  );
}
