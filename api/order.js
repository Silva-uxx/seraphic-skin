module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const { customer, channel, items, total } = req.body || {};
    if (!customer?.name || !customer?.phone || !customer?.address || !Array.isArray(items) || !items.length || !["WhatsApp", "Email"].includes(channel)) {
      return res.status(400).json({ error: "Missing order details" });
    }
    const clean = value => String(value || "").slice(0, 500);
    const sum = items.reduce((n, item) => n + Math.max(0, Number(item.unitPrice) || 0) * Math.max(1, Number(item.quantity) || 1), 0);
    if (sum !== Number(total)) return res.status(400).json({ error: "Order total mismatch" });
    if (!process.env.RESEND_API_KEY) return res.status(503).json({ error: "Store email notification is not configured" });
    const lines = items.map(item => `${clean(item.name)} x ${item.quantity} — ₦${Number(item.lineTotal).toLocaleString("en-NG")}`).join("\n");
    const body = [
      "New order on Seraphic Skin",
      `Channel: ${channel}`,
      `Customer: ${clean(customer.name)}`,
      `Phone: ${clean(customer.phone)}`,
      `Address: ${clean(customer.address)}`,
      "",
      "Items:",
      lines,
      "",
      `Total: ₦${sum.toLocaleString("en-NG")}`
    ].join("\n");
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: process.env.FROM_EMAIL || "Seraphic Skin <onboarding@resend.dev>",
        to: ["skinseraphic011@gmail.com"],
        subject: `New Seraphic Skin order (${channel})`,
        text: body
      })
    });
    if (!response.ok) return res.status(502).json({ error: "Email notification could not be sent" });
    return res.status(200).json({ ok: true });
  } catch (error) {
    return res.status(500).json({ error: "Unable to process order" });
  }
};