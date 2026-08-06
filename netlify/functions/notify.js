// netlify/functions/notify.js
// Sends a Telegram message to a student when they get coins / a payment is registered.
// The bot token lives ONLY here (server-side), never in the app the students load.
//
// Set BOT_TOKEN in Netlify → Site settings → Environment variables.

export async function handler(event) {
  // basic CORS so the app can call it from the browser
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  if (event.httpMethod === "OPTIONS") return { statusCode: 200, headers, body: "" };
  if (event.httpMethod !== "POST") return { statusCode: 405, headers, body: "Method not allowed" };

  const token = process.env.BOT_TOKEN;
  if (!token) return { statusCode: 500, headers, body: JSON.stringify({ error: "BOT_TOKEN not set" }) };

  let payload;
  try { payload = JSON.parse(event.body || "{}"); }
  catch { return { statusCode: 400, headers, body: JSON.stringify({ error: "bad json" }) }; }

  const { tg_id, text } = payload;
  // no tg_id = student never opened the app in Telegram; nothing to send, not an error
  if (!tg_id) return { statusCode: 200, headers, body: JSON.stringify({ skipped: "no tg_id" }) };
  if (!text) return { statusCode: 400, headers, body: JSON.stringify({ error: "no text" }) };

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: tg_id, text, parse_mode: "HTML" }),
    });
    const data = await res.json();
    if (!data.ok) return { statusCode: 200, headers, body: JSON.stringify({ ok: false, telegram: data }) };
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
  } catch (e) {
    return { statusCode: 200, headers, body: JSON.stringify({ ok: false, error: String(e) }) };
  }
}
