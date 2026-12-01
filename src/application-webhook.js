const http = require("http");
const crypto = require("crypto");

module.exports = function startApplicationWebhook(client) {
  const port = Number(process.env.PORT || 3000);
  const expectedSecret = process.env.APPLICATION_WEBHOOK_SECRET;

  if (!expectedSecret) {
    console.warn("APPLICATION_WEBHOOK_SECRET is missing; application webhook is disabled.");
    return;
  }

  const server = http.createServer(async (req, res) => {
    if (req.method !== "POST" || req.url !== "/application-webhook") {
      res.writeHead(404, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Not found" }));
    }

    let raw = "";
    req.setEncoding("utf8");
    req.on("data", chunk => {
      raw += chunk;
      if (raw.length > 1024 * 1024) req.destroy();
    });

    req.on("end", async () => {
      try {
        const payload = JSON.parse(raw || "{}");
        const supplied = String(payload.secret || "");
        const a = Buffer.from(supplied);
        const b = Buffer.from(expectedSecret);

        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
          res.writeHead(401, { "Content-Type": "application/json" });
          return res.end(JSON.stringify({ error: "Unauthorized" }));
        }

        if (!payload.responses || typeof payload.responses !== "object") {
          res.writeHead(400, { "Content-Type": "application/json" });
          return res.end(JSON.stringify({ error: "Missing responses" }));
        }

        console.log("Karen Flight application received:", JSON.stringify({
          submittedAt: payload.submittedAt || null,
          responseFields: Object.keys(payload.responses)
        }));

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, received: true }));
      } catch (error) {
        console.error("Application webhook error:", error);
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Invalid request" }));
      }
    });
  });

  server.listen(port, "0.0.0.0", () => {
    console.log(`Karen Flight application webhook listening on port ${port}`);
  });
};
