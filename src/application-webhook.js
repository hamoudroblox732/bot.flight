const http = require("http");
const crypto = require("crypto");

const RESULTS_CHANNEL_NAME = process.env.RESULTS_CHANNEL_NAME || "『 RESULTS 』";
const AI_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";

function clean(value) {
  if (Array.isArray(value)) return value.join(" ").trim();
  if (value && typeof value === "object") return JSON.stringify(value);
  return String(value ?? "").trim();
}

function normalize(value) {
  return String(value || "").toLowerCase().replace(/[ً-ْـ]/g, "").replace(/[^a-z0-9\u0600-\u06ff]+/g, "");
}

function getField(responses, tests) {
  const entries = Object.entries(responses || {});
  for (const [key, value] of entries) {
    const normalized = normalize(key);
    if (tests.some(test => normalized.includes(normalize(test)))) return clean(value);
  }
  return "";
}

function parseNumber(value) {
  const match = String(value || "").replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : NaN;
}

function isYes(value) {
  const v = normalize(value);
  return ["yes", "y", "نعم", "اي", "أيوه", "متاح", "اقدر", "استطيع", "available", "understand", "a little", "basic", "قليل", "افهم", "أفهم", "افهم شوي", "أفهم شوي"].some(x => v.includes(normalize(x)));
}

function isNo(value) {
  const v = normalize(value);
  return ["no", "n", "لا", "غير متاح", "ما اقدر", "لا استطيع", "unavailable", "do not understand", "ما افهم", "لا افهم"].some(x => v.includes(normalize(x)));
}

async function evaluateWithAI(responses) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is missing.");

  const system = [
    "You are an assistant evaluating a virtual airline pilot application for a Roblox/PTFS community, not a real-world pilot licence or employment.",
    "Evaluate only the applicant's answers to the five flight operations questions. Ignore age, identity, contact details, playtime, and all other personal data.",
    "Use this answer key:",
    "1. Hold short RWY 27: stop before the runway holding point and wait for further clearance.",
    "2. ATC says stop immediately during takeoff: comply and stop if safe.",
    "3. Not aligned with the centerline on final: correct if safe or go around when necessary.",
    "4. First Officer: assist the Captain and monitor flight operations.",
    "5. Unclear ATC instruction: ask ATC to repeat or clarify.",
    "Accept equivalent wording and reasonable safe answers. Do not require exact wording. Do not infer dishonesty or AI use. If a question cannot be confidently identified, mark it unclear rather than inventing an answer.",
    "Return JSON only with: score (integer 0-10), recommendation ('pass','review','fail'), reasons (array of short strings), question_feedback (array of five short strings).",
    "Use 'pass' for strong and safe understanding, 'review' for mixed/unclear answers, and 'fail' for materially unsafe or incorrect answers. Never treat this as proof of real aviation competence."
  ].join("\n");

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: AI_MODEL,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: JSON.stringify(responses) }
      ]
    })
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message || `OpenAI API error ${response.status}`);
  const raw = body.choices?.[0]?.message?.content;
  if (!raw) throw new Error("OpenAI returned an empty evaluation.");
  const result = JSON.parse(raw);
  result.score = Math.max(0, Math.min(10, Math.round(Number(result.score) || 0)));
  if (!["pass", "review", "fail"].includes(result.recommendation)) result.recommendation = "review";
  if (!Array.isArray(result.reasons)) result.reasons = [];
  if (!Array.isArray(result.question_feedback)) result.question_feedback = [];
  return result;
}

async function sendResult(client, applicantId, content, embed) {
  let dmSent = false;
  if (/^\d{15,22}$/.test(applicantId)) {
    try {
      const user = await client.users.fetch(applicantId);
      await user.send({ content, embeds: embed ? [embed] : [] });
      dmSent = true;
    } catch (error) {
      console.warn("Could not DM applicant:", error.message);
    }
  }

  const guildId = process.env.GUILD_ID;
  const guild = guildId ? await client.guilds.fetch(guildId).catch(() => null) : client.guilds.cache.first();
  const channel = guild
    ? guild.channels.cache.find(item => item.name === RESULTS_CHANNEL_NAME && item.isTextBased())
    : null;

  if (channel) {
    await channel.send({
      content: dmSent ? content : `${content}\nتعذر إرسال رسالة خاصة للمتقدم.`,
      embeds: embed ? [embed] : [],
      allowedMentions: { parse: [] }
    });
  } else {
    console.error(`Results channel "${RESULTS_CHANNEL_NAME}" was not found. Result: ${content}`);
  }
}

module.exports = function startApplicationWebhook(client) {
  const port = Number(process.env.PORT || 3000);
  const expectedSecret = process.env.APPLICATION_WEBHOOK_SECRET;

  if (!expectedSecret) {
    console.warn("APPLICATION_WEBHOOK_SECRET is missing; application webhook is disabled.");
    return;
  }

  const server = http.createServer((req, res) => {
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

        res.writeHead(202, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, received: true }));

        try {
          await processApplication(client, payload);
        } catch (error) {
          console.error("Application processing failed:", error);
        }
      } catch (error) {
        console.error("Application webhook error:", error);
        if (!res.headersSent) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Invalid request" }));
        }
      }
    });
  });

  server.listen(port, "0.0.0.0", () => {
    console.log(`Karen Flight application webhook listening on port ${port}`);
  });
};

async function processApplication(client, payload) {
  const responses = payload.responses;
  const applicantId = getField(responses, ["Discord User ID", "Discord ID", "User ID"]);
  const ageText = getField(responses, ["Age", "Your age", "العمر"]);
  const playtimeText = getField(responses, ["PTFS playtime", "Playtime", "minutes played", "وقت اللعب"]);
  const voiceText = getField(responses, ["voice call", "voice chat", "voice availability", "المكالمات الصوتية"]);
  const activityText = getField(responses, ["How active are you in PTFS and Discord", "activity", "availability rating", "التفاعل"]);
  const arabicText = getField(responses, ["Are you aware that Karen Flight is an Arabic and English-speaking server", "understand Arabic", "اللغة العربية"]);
  const aviationAnswers = {
    holdShortRunway27: getField(responses, ["You are instructed by ATC to hold short of Runway 27"]),
    stopDuringTakeoff: getField(responses, ["During takeoff, ATC instructs you to stop immediately"]),
    runwayCenterlineFinal: getField(responses, ["You notice that your aircraft is not aligned with the runway centerline during final approach"]),
    firstOfficerResponsibility: getField(responses, ["What is the main responsibility of a First Officer during a flight"]),
    unclearATCInstruction: getField(responses, ["ATC gives you an instruction that you did not understand"])
  };

  const age = parseNumber(ageText);
  const minutes = parseNumber(playtimeText);
  const activity = parseNumber(activityText);
  const blacklist = (process.env.BLACKLIST_IDS || "").split(",").map(x => x.trim()).filter(Boolean);

  if (applicantId && blacklist.includes(applicantId)) {
    console.log("Blacklisted application ignored.");
    return;
  }

  const failures = [];
  if (!Number.isFinite(age)) failures.push("تعذر التحقق من العمر من إجابة النموذج.");
  else if (age < 12) failures.push("العمر أقل من 12 سنة.");
  if (!Number.isFinite(minutes)) failures.push("تعذر التحقق من دقائق لعب PTFS.");
  else if (minutes < 500) failures.push("وقت لعب PTFS أقل من 500 دقيقة.");
  if (!Number.isFinite(activity)) failures.push("تعذر التحقق من تقييم النشاط.");
  else if (activity < 8 || activity > 10) failures.push("تقييم النشاط أقل من 8/10.");
  if (!voiceText || isNo(voiceText) || !isYes(voiceText)) failures.push("شرط المشاركة في المكالمات الصوتية غير مستوفى أو غير واضح.");
  if (!arabicText || isNo(arabicText) || !isYes(arabicText)) failures.push("فهم اللغة العربية غير مثبت في الإجابة.");

  const missingAviationAnswers = Object.values(aviationAnswers).some(value => !value);
  if (!missingAviationAnswers && !failures.length) {
    // Only the five flight-knowledge answers are sent to the AI service.
  } else if (missingAviationAnswers) {
    failures.push("تعذر العثور على إجابة واحدة أو أكثر من أسئلة الطيران الخمسة؛ يلزم مراجعة النموذج.");
  }

  let ai = null;
  if (!failures.length) {
    try {
      ai = await evaluateWithAI(aviationAnswers);
    } catch (error) {
      console.error("AI evaluation unavailable:", error);
      await sendResult(
        client,
        applicantId,
        "تم استلام طلبك، لكن تعذر تقييم إجابات الطيران آليًا حاليًا. سيحتاج الطلب إلى مراجعة الإدارة.",
        null
      );
      return;
    }
  }

  if (ai && ai.recommendation !== "pass") {
    failures.push(...(ai.reasons.length ? ai.reasons : ["تحتاج إجابات الطيران إلى مراجعة إضافية."]));
  }

  const accepted = failures.length === 0 && ai && ai.score >= 7;
  const decision = accepted ? "مقبول مبدئيًا" : "مرفوض";
  const details = accepted
    ? [`تقييم إجابات الطيران بواسطة AI: ${ai.score}/10`, "تم اجتياز الشروط الأساسية."]
    : failures.length ? failures : ["لم يصل تقييم إجابات الطيران إلى الحد المطلوب (7/10)."];

  const summary = [
    `**نتيجة تقديم Karen Flight: ${decision}**`,
    applicantId ? `المتقدم: <@${applicantId}>` : "تعذر تحديد Discord User ID.",
    ...details.map(item => `• ${String(item).slice(0, 400)}`),
    "هذا تقييم مبدئي لتقديم مجتمع PTFS، وليس اعتمادًا أو تأهيلًا للطيران الحقيقي."
  ].join("\n");

  const embed = {
    color: accepted ? 0x58A58C : 0xB84A4A,
    title: `Karen Flight | ${decision}`,
    description: summary.slice(0, 4000),
    timestamp: new Date().toISOString()
  };

  await sendResult(client, applicantId, applicantId ? `<@${applicantId}>` : "طلب تقديم جديد", embed);
  console.log("Application evaluated:", JSON.stringify({
    applicantId: applicantId || null,
    accepted,
    score: ai?.score ?? null
  }));
}
