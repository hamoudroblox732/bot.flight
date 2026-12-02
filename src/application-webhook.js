const http = require("http");
const crypto = require("crypto");

const RESULTS_CHANNEL_ID = "1577290240765333515";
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
  const normalized = String(value || "")
    .replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٬،,]/g, "")
    .trim();
  const match = normalized.match(/\d+(?:\.\d+)?/);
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

async function evaluateWithAI(applicationData) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is missing.");
  const system = [
    "You are reviewing an application for a Roblox/PTFS virtual airline community, not a real-world pilot licence.",
    "The application form and all test questions are in English. Applicants may answer in English or Arabic. NEVER penalize, reject, lower the score, or request review because an answer is written in English, Arabic, mixed language, or has grammar/spelling mistakes. Judge only the meaning and correctness of the answer.",
    "Evaluate the five flight-operation answers using this answer key, accepting equivalent wording and safe reasonable answers:",
    "1. Hold short RWY 27: stop before the runway holding point and wait for further clearance.",
    "2. ATC says stop immediately during takeoff: comply and stop when safe.",
    "3. Not aligned with runway centerline on final: correct if safe or go around when needed.",
    "4. First Officer: assist the Captain and monitor flight operations.",
    "5. Unclear ATC instruction: ask ATC to repeat or clarify.",
    "Also review remaining answers for effort, consistency, experience, weekly availability, motivation, and agreement responses. Do not fail someone merely for grammar, short valid wording, lack of previous airline experience, or writing style.",
    "Hard eligibility rules are handled separately. Do not invent requirements or infer dishonesty, AI use, or real-world skill.",
    "Use pass when flight answers are substantially correct and remaining answers are reasonable; review when information is unclear, incomplete, or contradictory; fail only for clearly materially unsafe or incorrect flight answers.",
    "Return JSON only: score (integer 0-10 for flight answers), recommendation ('pass','review','fail'), reasons (short array), question_feedback (array of five short strings), other_answers_summary (short array)."
  ].join("\n");
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: AI_MODEL,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: JSON.stringify(applicationData) }
      ]
    })
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((body.error && body.error.message) || ("OpenAI API error " + response.status));
  const raw = body.choices && body.choices[0] && body.choices[0].message && body.choices[0].message.content;
  if (!raw) throw new Error("OpenAI returned an empty evaluation.");
  const result = JSON.parse(raw);
  result.score = Math.max(0, Math.min(10, Math.round(Number(result.score) || 0)));
  if (!["pass", "review", "fail"].includes(result.recommendation)) result.recommendation = "review";
  if (!Array.isArray(result.reasons)) result.reasons = [];
  if (!Array.isArray(result.question_feedback)) result.question_feedback = [];
  if (!Array.isArray(result.other_answers_summary)) result.other_answers_summary = [];
  return result;
}

async function sendSubmissionDM(client, applicantId) {
  if (!/^\d{15,22}$/.test(applicantId || "")) return;
  try {
    const user = await client.users.fetch(applicantId);
    await user.send({
      embeds: [{
        color: 0xA3A785,
        title: "Karen Flight | Application Submitted",
        description: "Your Pilot Application has been successfully submitted. The management team will review it and contact you when a decision has been made.",
        timestamp: new Date().toISOString()
      }]
    });
    return true;
  } catch (error) {
    console.warn("Could not send application confirmation DM:", error.message);
    return false;
  }
}

async function sendDecisionDM(client, applicantId, resultEmbed) {
  if (!/^\d{15,22}$/.test(applicantId || "")) return;
  try {
    const user = await client.users.fetch(applicantId);
    await user.send({ embeds: [resultEmbed] });
  } catch (error) {
    console.warn("Could not send application decision DM:", error.message);
  }
}

async function assignAcceptedPilotRoles(client, applicantId) {
  const guildId = process.env.GUILD_ID;
  const guild = guildId
    ? await client.guilds.fetch(guildId).catch(() => null)
    : client.guilds.cache.first();

  if (!guild) throw new Error("Application guild could not be found.");
  if (!/^\\d{15,22}$/.test(applicantId || "")) {
    throw new Error("Applicant Discord ID is missing or invalid.");
  }

  await guild.roles.fetch();
  const pilotTraineeRole = guild.roles.cache.find(role => role.name === "Pilot Trainee");
  const stageOneRole = guild.roles.cache.find(role => role.name === "Stage 1 Trainee");

  if (!pilotTraineeRole || !stageOneRole) {
    throw new Error("Required roles are missing: Pilot Trainee and/or Stage 1 Trainee.");
  }

  const member = await guild.members.fetch(applicantId);
  await member.roles.add(
    [pilotTraineeRole.id, stageOneRole.id],
    "Karen Flight pilot application accepted"
  );

  return ["Pilot Trainee", "Stage 1 Trainee"];
}

async function sendResultsChannel(client, applicantId, resultEmbed) {
  const guildId = process.env.GUILD_ID;
  const guild = guildId ? await client.guilds.fetch(guildId).catch(() => null) : client.guilds.cache.first();
  const channel = guild
    ? await guild.channels.fetch(RESULTS_CHANNEL_ID).catch(() => null)
    : null;
  if (channel && channel.isTextBased()) {
    await channel.send({ embeds: [resultEmbed], allowedMentions: { parse: [] } });
  } else {
    console.error("Results channel not found or is not text-based: " + RESULTS_CHANNEL_ID);
  }
}

function wait(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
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
  const responses = payload.responses || {};
  const applicantId = getField(responses, ["Discord User ID", "Discord ID", "User ID"]);
  const ageText = getField(responses, ["Age", "Your age", "العمر"]);
  const playtimeText = getField(responses, ["How many minutes of playtime do you have in PTFS", "PTFS playtime", "Playtime", "minutes played", "وقت اللعب"]);
  const voiceText = getField(responses, ["Are you able to join voice calls during flights and training sessions", "voice call", "voice chat", "voice availability"]);
  const activityText = getField(responses, ["How active are you in PTFS and Discord", "activity", "التفاعل"]);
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

  const hardFailures = [];
  const reviewNotes = [];
  if (!Number.isFinite(age)) reviewNotes.push("العمر غير واضح ويحتاج تحقق الإدارة.");
  else if (age < 12) hardFailures.push("العمر أقل من الحد الأدنى (12 سنة).");
  if (!Number.isFinite(minutes)) reviewNotes.push("دقائق لعب PTFS غير واضحة وتحتاج تحقق الإدارة.");
  else if (minutes < 500) hardFailures.push("وقت لعب PTFS أقل من 500 دقيقة.");
  if (!Number.isFinite(activity)) reviewNotes.push("تقييم النشاط غير واضح.");
  else if (activity < 8) hardFailures.push("تقييم النشاط أقل من 8/10.");
  if (!voiceText) reviewNotes.push("لم يتم العثور على إجابة توفر المكالمات الصوتية.");
  else if (isNo(voiceText)) hardFailures.push("المتقدم ذكر أنه لا يستطيع الانضمام للمكالمات الصوتية.");
  else if (!isYes(voiceText)) reviewNotes.push("إجابة المكالمات الصوتية غير واضحة.");
  // Arabic-language awareness is informational only and must never reject or delay an application.
  // Applicants are evaluated on the aviation answers and the other published eligibility requirements.

  if (Object.values(aviationAnswers).some(value => !value)) {
    reviewNotes.push("بعض إجابات أسئلة الطيران غير موجودة أو لم يتم التعرف على عناوينها.");
  }

  const additionalAnswers = {};
  for (const [key, value] of Object.entries(responses)) {
    if (/email/i.test(String(key))) continue;
    additionalAnswers[String(key)] = clean(value).slice(0, 1200);
  }

  const aiAnswers = Object.fromEntries(Object.entries(additionalAnswers).filter(([key]) => !/(email|roblox username|discord username|discord user id|discord id|timezone|country|age)/i.test(key)));

  let ai = null;
  try {
    ai = await evaluateWithAI({ aviationAnswers, additionalAnswers: aiAnswers });
  } catch (error) {
    console.error("AI evaluation unavailable:", error);
    reviewNotes.push("تعذر تقييم الإجابات آليًا؛ يلزم تقييم الإدارة.");
  }

  if (ai && ai.recommendation === "fail") reviewNotes.push("تقييم أسئلة الطيران يشير إلى إجابات غير آمنة أو غير صحيحة؛ راجع التفاصيل.");
  else if (ai && ai.recommendation === "review") reviewNotes.push("بعض الإجابات تحتاج مراجعة بشرية.");

  const rejected = hardFailures.length > 0;
  const needsReview = !rejected && (reviewNotes.length > 0 || !ai || ai.recommendation !== "pass" || ai.score < 7);
  const decision = rejected ? "مرفوض - شرط أساسي" : needsReview ? "مراجعة إدارية" : "مقبول مبدئيًا";
  const mainReason = hardFailures[0]
    || (reviewNotes.length ? reviewNotes[0] : "")
    || (ai && ai.reasons.length ? String(ai.reasons[0]) : "")
    || "All basic requirements and application answers met the review criteria.";
  const status = rejected ? "Application Denied" : needsReview ? "Application Under Review" : "Application Accepted";
  const resultEmbed = {
    color: rejected ? 0xB84A4A : needsReview ? 0xD6A84B : 0x58A58C,
    title: "Karen Flight | " + status,
    fields: [
      { name: "Application Type", value: "Pilot Application", inline: true },
      { name: "Applicant", value: applicantId ? "<@" + applicantId + ">" : "Unknown", inline: true },
      ...(rejected || needsReview
        ? [{ name: "Reason", value: String(mainReason).slice(0, 900) }]
        : [{ name: "Next Step", value: "Pilot Training" }])
    ],
    timestamp: new Date().toISOString()
  };
  await sendSubmissionDM(client, applicantId);
  await wait(180000);

  let finalDecision = decision;
  if (status === "Application Accepted") {
    try {
      const assignedRoles = await assignAcceptedPilotRoles(client, applicantId);
      resultEmbed.fields = resultEmbed.fields.filter(field => field.name !== "Next Step");
      resultEmbed.fields.push({
        name: "Assigned Roles",
        value: assignedRoles.join("\n")
      });
    } catch (error) {
      console.error("Could not assign accepted pilot roles:", error);
      finalDecision = "مراجعة إدارية - تعذر منح الرتب";
      resultEmbed.color = 0xD6A84B;
      resultEmbed.title = "Karen Flight | Application Under Review";
      resultEmbed.fields = resultEmbed.fields.filter(field => field.name !== "Next Step");
      resultEmbed.fields.push({
        name: "Reason",
        value: "Your application was approved, but the required Discord roles could not be assigned automatically. Management needs to review your roles."
      });
    }
  }

  await sendResultsChannel(client, applicantId, resultEmbed);
  console.log("Application evaluated:", JSON.stringify({ applicantId: applicantId || null, decision: finalDecision, score: ai ? ai.score : null }));
}
