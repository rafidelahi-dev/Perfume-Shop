import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { Bottle, Browser, Button, Captions, Cursor, GOLD, INK, Input, SERIF, Sidebar, Toast, abs, mid, pulse, typed, type Box, type Waypoint } from "./kit";

const B = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });
const fade = (f: number, a: number, b = a + 10) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
const open = (f: number) => fade(f, 0, 14);

// ============ 1. SIGN UP =====================================================
export const SIGNUP_FRAMES = 540;
export const SignUpScene = () => {
  const f = useCurrentFrame();
  const form = f < 255, code = f >= 255 && f < 365, done = f >= 365;
  const card = B(450, 84, 380, 590);
  const phoneTab = B(474, 296, 166, 40), phone = B(474, 352, 332, 46), pass = B(474, 410, 332, 46), send = B(474, 520, 332, 48);
  const codeIn = B(474, 262, 332, 54), verify = B(474, 332, 332, 48);
  const start = B(500, 470, 280, 56);
  const path: Waypoint[] = [
    { f: 0, x: 900, y: 420 }, { f: 55, ...mid(phoneTab), click: true }, { f: 95, ...mid(phone), click: true },
    { f: 170, ...mid(pass), click: true }, { f: 245, ...mid(send), click: true },
    { f: 290, ...mid(codeIn), click: true }, { f: 345, ...mid(verify), click: true },
    { f: 470, ...mid(start), click: true },
  ];
  const pw = typed("••••••••••", 180, f, 14);
  return (
    <Browser url="cloudperfumebd.com/signup" bg="#f3f4f6">
      <div style={{ opacity: open(f) }}>
        {!done && (
          <>
            <div style={abs(card, { background: "#fff", borderRadius: 20, border: "1px solid #eee", overflow: "hidden", boxShadow: "0 10px 40px rgba(0,0,0,.08)" })}>
              <div style={{ background: INK, height: 100, textAlign: "center", paddingTop: 18 }}>
                <div style={{ color: "#fff", fontSize: 26, fontWeight: 700 }}>Create your account</div>
                <div style={{ color: "#9ca3af", fontSize: 16, marginTop: 4 }}>{code ? "Check your messages" : "Join the community in a minute"}</div>
              </div>
            </div>
            {form && (
              <>
                <div style={abs(B(474, 204, 332, 48), { border: "1px solid #d1d5db", borderRadius: 10, display: "grid", placeItems: "center", fontSize: 18 })}>Continue with Google</div>
                <div style={abs(B(474, 262, 332, 24), { textAlign: "center", color: "#9ca3af", fontSize: 14 })}>— or —</div>
                <div style={abs(B(474, 296, 332, 40), { border: "1px solid #e5e7eb", borderRadius: 10, display: "flex", overflow: "hidden", fontSize: 17, fontWeight: 600 })}>
                  <div style={{ flex: 1, display: "grid", placeItems: "center", background: INK, color: "#fff" }}>Phone</div>
                  <div style={{ flex: 1, display: "grid", placeItems: "center", color: "#555" }}>Email</div>
                </div>
                <Input box={phone} value={typed("01712345678", 100, f)} placeholder="Phone number (01XXXXXXXXX)" focused={f >= 95 && f < 165} caret={f >= 95 && f < 165} />
                <Input box={pass} value={pw} placeholder="Create a password" focused={f >= 170 && f < 240} caret={f >= 170 && f < 240} />
                <div style={abs(B(474, 466, 332, 44), { fontSize: 14, color: pw.length >= 8 ? "#15803d" : "#9ca3af", lineHeight: 1.4 })}>{pw.length >= 8 ? "✓" : "○"} 8+ characters · upper &amp; lowercase · a number</div>
                <Button box={send} label="Send code to my phone" pressed={!!pulse(f, 245)} disabled={pw.length < 8} />
              </>
            )}
            {code && (
              <>
                <div style={abs(B(474, 204, 332, 50), { fontSize: 16, color: "#4b5563" })}>Enter the 6-digit code sent to <b>01712345678</b>.</div>
                <Input box={codeIn} value={typed("482915", 300, f, 9)} placeholder="------" center focused={f >= 290 && f < 345} />
                <Button box={verify} label="Verify and create account" pressed={!!pulse(f, 345)} />
                <div style={abs(B(474, 396, 332, 24), { fontSize: 14, color: "#6b7280" })}>Resend code</div>
              </>
            )}
          </>
        )}
        {done && (
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", paddingTop: 56, opacity: fade(f, 365, 385) }}>
            <div style={{ fontSize: 76 }}>🎉</div>
            <div style={{ fontFamily: SERIF, fontSize: 52, marginTop: 8 }}>You&apos;re in!</div>
            <div style={{ fontSize: 22, color: "#555", margin: "10px 0 150px" }}>Your account is ready. Make your first sell post.</div>
            <Button box={start} label="Add my first listing" gold pressed={!!pulse(f, 470)} />
          </AbsoluteFill>
        )}
      </div>
      <Cursor path={path} />
      <Captions steps={[
        { from: 14, to: 165, text: "Choose Phone or Email, then type it in" },
        { from: 165, to: 255, text: "Make a password and tap Send code" },
        { from: 262, to: 365, text: "Type the 6-digit code we send you" },
        { from: 372, to: 540, text: "You're in! Now you can post sell posts" },
      ]} />
    </Browser>
  );
};

// ============ 2. FIND A SELL POST ============================================
export const FIND_FRAMES = 600;
const POSTS = [
  { b: "Creed", n: "Aventus", t: "Full bottle • 100 ml", p: "৳32,000", by: "Nabil" },
  { b: "Armaf", n: "Club de Nuit Intense", t: "Partial • 70 ml left", p: "৳6,500", by: "Tania" },
  { b: "Dior", n: "Sauvage EDP", t: "Decant • Various sizes", p: "from ৳900", by: "Rafi" },
];
const SAUV = [
  { b: "Dior", n: "Sauvage EDP", t: "Decant • Various sizes", p: "from ৳900", by: "Rafi" },
  { b: "Dior", n: "Sauvage EDT", t: "Partial • 80 ml left", p: "৳7,800", by: "Mim" },
  { b: "Dior", n: "Sauvage EDP", t: "Full bottle • 100 ml", p: "৳12,500", by: "Sakib" },
];
export const FindPostScene = () => {
  const f = useCurrentFrame();
  const q = typed("Sauvage", 40, f, 9);
  const results = q.length >= 7 && f > 100;
  const decantOnly = f >= 260;
  const list = (results ? SAUV : POSTS).filter((_, i) => !(decantOnly && i > 0));
  const search = B(230, 84, 820, 54);
  const chip = (x: number, w: number) => B(x, 156, w, 40);
  const chips = [["All", chip(230, 70)], ["New today", chip(312, 130)], ["Decants", chip(454, 120)], ["Partials", chip(586, 120)], ["Full bottle", chip(718, 130)]] as const;
  const card0 = B(230, 220, 380, 340);
  const detail = f >= 330;
  const wa = B(700, 500, 250, 54);
  const path: Waypoint[] = [
    { f: 0, x: 1000, y: 400 }, { f: 32, ...mid(search), click: true }, { f: 255, ...mid(chips[2][1]), click: true },
    { f: 300, x: 420, y: 330 }, { f: 325, x: 420, y: 330, click: true }, { f: 450, ...mid(wa), click: true },
  ];
  return (
    <Browser url="cloudperfumebd.com/perfumes">
      <div style={{ opacity: open(f) }}>
        <div style={abs(B(230, 60, 820, 24), { fontSize: 16, color: "#8a6512", fontWeight: 600, letterSpacing: 2 })}>SELL POSTS</div>
        <Input box={search} value={q} placeholder="Search perfumes by name, brand, or sub-brand..." focused={f >= 32 && f < 120} caret={f >= 32 && f < 120} />
        {chips.map(([l, b]) => {
          const on = (l === "Decants" && decantOnly) || (l === "All" && !decantOnly);
          return <div key={l} style={abs(b, { borderRadius: 999, border: "1px solid #d1d5db", background: on ? INK : "#fff", color: on ? "#fff" : "#444", display: "grid", placeItems: "center", fontSize: 17, fontWeight: 500 })}>{l}</div>;
        })}
        {list.map((p, i) => (
          <div key={p.b + p.n + p.t} style={abs(B(230 + i * 396, 220, 380, 340), { background: "#fff", borderRadius: 18, border: "1px solid #eee", boxShadow: "0 6px 22px rgba(0,0,0,.06)", overflow: "hidden", transform: i === 0 && f >= 320 && f < 335 ? "scale(.98)" : "none" })}>
            <div style={{ height: 170, background: "linear-gradient(135deg,#f6efd7,#efe6c4)", display: "grid", placeItems: "center" }}><Bottle size={130} /></div>
            <div style={{ padding: "14px 18px" }}>
              <div style={{ fontSize: 14, color: "#8a6512", fontWeight: 600 }}>{p.t}</div>
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>{p.b} {p.n}</div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, fontSize: 19 }}><b>{p.p}</b><span style={{ color: "#777" }}>by {p.by}</span></div>
            </div>
          </div>
        ))}
        {detail && (
          <>
            <div style={abs(B(0, 56, 1280, 664), { background: "rgba(20,17,12,.55)", opacity: fade(f, 330, 345) })} />
            <div style={abs(B(300, 110, 680, 470), { background: "#fff", borderRadius: 22, boxShadow: "0 24px 70px rgba(0,0,0,.35)", opacity: fade(f, 335, 350), padding: 32 })}>
              <div style={{ display: "flex", gap: 28 }}>
                <div style={{ width: 200, height: 220, borderRadius: 16, background: "linear-gradient(135deg,#f6efd7,#efe6c4)", display: "grid", placeItems: "center" }}><Bottle size={150} /></div>
                <div>
                  <div style={{ fontSize: 15, color: "#8a6512", fontWeight: 600 }}>DECANT • VARIOUS SIZES</div>
                  <div style={{ fontFamily: SERIF, fontSize: 36, marginTop: 6 }}>Dior Sauvage EDP</div>
                  <div style={{ marginTop: 10, fontSize: 18, color: "#666" }}>Sold by <b>Rafi</b> · Phone verified ✓</div>
                  <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
                    {["5 ml  ৳900", "10 ml  ৳1,700"].map((s) => <span key={s} style={{ border: "1px solid #d4af37", borderRadius: 10, padding: "8px 14px", fontSize: 18 }}>{s}</span>)}
                  </div>
                </div>
              </div>
              <div style={{ marginTop: 26, fontSize: 18, color: "#555" }}>Message the seller to arrange payment and delivery. No middleman, no hidden fees.</div>
            </div>
            <div style={abs(B(330, 500, 340, 54), { background: "#fff", border: "2px solid #d1d5db", borderRadius: 12, display: "grid", placeItems: "center", fontSize: 19, fontWeight: 600, opacity: fade(f, 340, 355) })}>Messenger</div>
            <Button box={wa} label="WhatsApp" gold pressed={!!pulse(f, 450)} />
          </>
        )}
      </div>
      <Cursor path={path} />
      <Captions steps={[
        { from: 14, to: 125, text: "Search by brand or perfume name" },
        { from: 125, to: 250, text: "Compare real prices from different sellers" },
        { from: 250, to: 330, text: "Filter by Decants, Partials or Full bottle" },
        { from: 335, to: 600, text: "Open a post, then message the seller directly" },
      ]} />
    </Browser>
  );
};

// ============ 3. ADD A PERFUME ===============================================
export const ADD_FRAMES = 690;
export const AddPerfumeScene = () => {
  const f = useCurrentFrame();
  const formOpen = f >= 60 && f < 600;
  const posted = f >= 600;
  const addBtn = B(1010, 84, 190, 46);
  const photo = B(280, 190, 340, 110);
  const brand = B(280, 336, 340, 42), name = B(280, 412, 340, 42), ver = B(280, 488, 340, 42);
  const tiles = [B(680, 190, 164, 60), B(856, 190, 164, 60), B(1032, 190, 164, 60)];
  const sizes = [3, 5, 10, 15, 30].map((ml, i) => ({ ml, box: B(680 + i * 82, 296, 72, 38) }));
  const price5 = B(780, 350, 200, 44), price10 = B(780, 402, 200, 44);
  const wa = B(680, 494, 300, 44), post = B(680, 552, 516, 50);
  const hasPhoto = f >= 120;
  const type = f >= 250 ? "decant" : "intact";
  const s5 = f >= 300, s10 = f >= 330;
  const path: Waypoint[] = [
    { f: 0, x: 700, y: 300 }, { f: 45, ...mid(addBtn), click: true }, { f: 105, ...mid(photo), click: true },
    { f: 150, ...mid(brand), click: true }, { f: 205, ...mid(name), click: true },
    { f: 245, ...mid(tiles[2]), click: true }, { f: 295, ...mid(sizes[1].box), click: true }, { f: 325, ...mid(sizes[2].box), click: true },
    { f: 370, ...mid(price5), click: true }, { f: 420, ...mid(price10), click: true },
    { f: 470, ...mid(wa), click: true }, { f: 560, ...mid(post), click: true },
  ];
  return (
    <Browser url="cloudperfumebd.com/dashboard/listings">
      <Sidebar active="My Listings" />
      <div style={{ opacity: open(f) }}>
        <div style={abs(B(260, 84, 600, 46), { fontSize: 32, fontFamily: SERIF })}>My listings</div>
        <Button box={addBtn} label={formOpen ? "Close form" : "+ Add listing"} pressed={!!pulse(f, 45)} />
        {formOpen && (
          <div style={abs(B(250, 150, 980, 480), { background: "#fff", borderRadius: 20, border: "1px solid #eee", boxShadow: "0 10px 40px rgba(0,0,0,.08)", opacity: fade(f, 60, 74) })}>
            <div style={abs(B(30, 40, 340, 110), { border: "2px dashed #d4af37", borderRadius: 14, display: "grid", placeItems: "center", color: "#8a6512", fontSize: 19, background: hasPhoto ? "#faf6e8" : "#fff" })}>
              {hasPhoto ? <Bottle size={88} /> : "＋ Add photos"}
            </div>
            {["Brand", "Perfume name", "Version (optional)"].map((l, i) => (
              <div key={l} style={abs(B(30, 156 + i * 76, 340, 22), { fontSize: 15, fontWeight: 600 })}>{l}</div>
            ))}
          </div>
        )}
        {formOpen && (
          <>
            <Input box={brand} value={typed("Dior", 130, f, 8)} placeholder="Dior" focused={f >= 150 && f < 200} caret={f >= 150 && f < 200} />
            <Input box={name} value={typed("Sauvage", 185, f, 9)} placeholder="Sauvage" focused={f >= 205 && f < 245} caret={f >= 205 && f < 245} />
            <Input box={ver} value={f >= 235 ? "EDP" : ""} placeholder="EDP, Intense, Parfum…" />
            <div style={abs(B(680, 160, 400, 24), { fontSize: 15, fontWeight: 600 })}>Listing type</div>
            {(["Full bottle", "Partial", "Decants"] as const).map((l, i) => {
              const on = (type === "decant" && i === 2) || (type === "intact" && i === 0);
              return <div key={l} style={abs(tiles[i], { border: `2px solid ${on ? GOLD : "#e5e7eb"}`, background: on ? "#fbf5df" : "#fff", borderRadius: 12, display: "grid", placeItems: "center", fontWeight: 600, fontSize: 18 })}>{l}</div>;
            })}
            {type === "decant" && (
              <>
                <div style={abs(B(680, 268, 400, 24), { fontSize: 15, fontWeight: 600 })}>Tap the sizes you sell</div>
                {sizes.map(({ ml, box }) => {
                  const on = (ml === 5 && s5) || (ml === 10 && s10);
                  return <div key={ml} style={abs(box, { borderRadius: 999, border: `2px solid ${on ? INK : "#d1d5db"}`, background: on ? INK : "#fff", color: on ? "#fff" : "#444", display: "grid", placeItems: "center", fontSize: 16, fontWeight: 600 })}>{ml} ml</div>;
                })}
                {s5 && <><div style={abs(B(680, 358, 90, 30), { fontSize: 18, fontWeight: 600 })}>5 ml</div><Input box={price5} value={typed("900", 350, f, 8)} placeholder="Price ৳" focused={f >= 370 && f < 415} caret={f >= 370 && f < 415} /></>}
                {s10 && <><div style={abs(B(680, 410, 90, 30), { fontSize: 18, fontWeight: 600 })}>10 ml</div><Input box={price10} value={typed("1700", 400, f, 8)} placeholder="Price ৳" focused={f >= 420 && f < 465} caret={f >= 420 && f < 465} /></>}
              </>
            )}
            <div style={abs(B(680, 464, 400, 24), { fontSize: 15, fontWeight: 600 })}>Where should buyers message you?</div>
            <Input box={wa} value={typed("01712345678", 450, f, 12)} placeholder="01712345678" focused={f >= 470 && f < 555} caret={f >= 470 && f < 555} />
            <Button box={post} label="Post listing" gold pressed={!!pulse(f, 560)} />
          </>
        )}
        {posted && (
          <div style={abs(B(260, 160, 380, 340), { background: "#fff", borderRadius: 18, border: "1px solid #eee", boxShadow: "0 6px 22px rgba(0,0,0,.08)", overflow: "hidden", opacity: fade(f, 600, 615) })}>
            <div style={{ height: 170, background: "linear-gradient(135deg,#f6efd7,#efe6c4)", display: "grid", placeItems: "center" }}><Bottle size={130} /></div>
            <div style={{ padding: "14px 18px" }}>
              <div style={{ fontSize: 14, color: "#8a6512", fontWeight: 600 }}>Decant • 5 ml, 10 ml</div>
              <div style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>Dior Sauvage EDP</div>
              <div style={{ marginTop: 10, fontSize: 19 }}><b>from ৳900</b> <span style={{ color: "#15803d", marginLeft: 10 }}>● Live</span></div>
            </div>
          </div>
        )}
        <Toast show={f >= 575 && f < 660} text="Listing posted" />
      </div>
      <Cursor path={path} />
      <Captions steps={[
        { from: 14, to: 100, text: "Open My Listings and tap + Add listing" },
        { from: 100, to: 245, text: "Add a photo, the brand and the perfume name" },
        { from: 245, to: 465, text: "Pick Decants and tap the sizes you sell, then set prices" },
        { from: 465, to: 690, text: "Add your WhatsApp number and tap Post listing" },
      ]} />
    </Browser>
  );
};

// ============ 4. BULK IMPORT =================================================
export const BULK_FRAMES = 660;
const LINES = ["Dior Sauvage EDP 100ml sealed 12500tk", "Armaf Club de Nuit Intense partial 70ml 6500", "Creed Aventus decant 5ml 900 10ml 1700"];
export const BulkImportScene = () => {
  const f = useCurrentFrame();
  const text = typed(LINES.join("\n"), 40, f, 38);
  const reviewing = f >= 215;
  const area = B(270, 238, 940, 150), convert = B(270, 404, 330, 50);
  const rows = [B(270, 210, 940, 78), B(270, 302, 940, 78), B(270, 394, 940, 78)];
  const photoBtn = B(1090, 412, 100, 42);
  const publish = B(870, 500, 340, 54);
  const fixed = f >= 400;
  const path: Waypoint[] = [
    { f: 0, x: 900, y: 450 }, { f: 30, ...mid(area), click: true }, { f: 175, ...mid(convert), click: true },
    { f: 330, ...mid(photoBtn), click: true }, { f: 430, ...mid(publish), click: true },
  ];
  const data = [["Dior", "Sauvage EDP", "Full bottle · 100 ml", "৳12,500", true], ["Armaf", "Club de Nuit Intense", "Partial · 70 ml left", "৳6,500", true], ["Creed", "Aventus", "Decants · 5 ml ৳900, 10 ml ৳1,700", "", false]] as const;
  return (
    <Browser url="cloudperfumebd.com/dashboard/listings/import">
      <Sidebar active="My Listings" />
      <div style={{ opacity: open(f) }}>
        <div style={abs(B(270, 78, 940, 40), { fontFamily: SERIF, fontSize: 32 })}>Add many perfumes at once</div>
        <div style={abs(B(270, 126, 940, 60), { fontSize: 17, color: "#555", lineHeight: 1.45 })}>Paste your list and we turn it into listings. You check everything first. <b>Nothing goes public until you press Publish.</b></div>
        {!reviewing ? (
          <>
            <div style={abs(B(270, 196, 400, 30), { fontWeight: 700, fontSize: 20 })}>Paste your list</div>
            <div style={{ ...abs(area, { border: `2px solid ${f >= 30 && f < 170 ? INK : "#d1d5db"}`, borderRadius: 12, background: "#fff", padding: "12px 16px", fontSize: 18, lineHeight: 1.5, whiteSpace: "pre-wrap", color: INK }) }}>{text}</div>
            <Button box={convert} label="Turn my list into listings" pressed={!!pulse(f, 175)} />
          </>
        ) : (
          <div style={{ opacity: fade(f, 215, 232) }}>
            {rows.map((r, i) => {
              const [b, n, t, p, ok0] = data[i];
              const ok = ok0 || (i === 2 && fixed);
              return (
                <div key={n} style={{ ...abs(r, { background: "#fff", borderRadius: 14, border: `2.5px solid ${ok ? "#16a34a" : "#f59e0b"}`, display: "flex", alignItems: "center", padding: "0 20px", gap: 18 }), top: r.y + 0 }}>
                  <div style={{ width: 60, height: 52, borderRadius: 10, border: "2px dashed #d4af37", display: "grid", placeItems: "center", background: ok ? "#faf6e8" : "#fff", color: "#8a6512", fontSize: 14, whiteSpace: "nowrap" }}>{ok ? <Bottle size={44} /> : "＋ photo"}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 21, fontWeight: 700 }}>{b} {n}</div>
                    <div style={{ fontSize: 16, color: "#666" }}>{t}{p ? " · " + p : ""}</div>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 600, color: ok ? "#15803d" : "#b45309" }}>{ok ? "✓ Ready" : "Add a photo"}</div>
                </div>
              );
            })}
            <Button box={publish} label={`Publish ${fixed ? 3 : 2} listings`} gold pressed={!!pulse(f, 430)} />
          </div>
        )}
        <Toast show={f >= 445 && f < 560} text="3 perfumes published" />
      </div>
      <Cursor path={path} />
      <Captions steps={[
        { from: 14, to: 170, text: "Paste your list: one perfume per line" },
        { from: 170, to: 225, text: "Press Turn my list into listings" },
        { from: 225, to: 400, text: "Check each card. Yellow means something is missing" },
        { from: 400, to: 660, text: "Add the photos, then press Publish" },
      ]} />
    </Browser>
  );
};
