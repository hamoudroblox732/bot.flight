const http = require("http");
const crypto = require("crypto");

const RESULTS_CHANNEL_ID = "1577290240765333515";
const MANAGEMENT_ANSWERS_CHANNEL_ID = "1576725169852907681";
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
  const normalizedTests = tests.map(test => normalize(test)).filter(Boolean);

  // Prefer exact question-title matches so short labels like "Age"
  // cannot accidentally match words such as "language".
  for (const [key, value] of entries) {
    const normalizedKey = normalize(key);
    if (normalizedTests.includes(normalizedKey)) return clean(value);
  }

  // Only allow partial matching for longer, distinctive question labels.
  for (const [key, value] of entries) {
    const normalizedKey = normalize(key);
    if (normalizedTests.some(test => test.length >= 8 && normalizedKey.includes(test))) {
      return clean(value);
    }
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
  if (!/^\d{15,22}$/.test(applicantId || "")) {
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

async function getApplicationChannel(client, channelId, label) {
  const guildId = process.env.GUILD_ID;
  const guild = guildId ? await client.guilds.fetch(guildId).catch(() => null) : client.guilds.cache.first();
  const channel = guild ? await guild.channels.fetch(channelId).catch(() => null) : null;
  if (!channel || !channel.isTextBased()) {
    console.error(label + " channel not found or is not text-based: " + channelId);
    return null;
  }
  return channel;
}

async function sendAcceptanceAnnouncement(client, applicantId, embed) {
  const channel = await getApplicationChannel(client, RESULTS_CHANNEL_ID, "Results");
  if (!channel) return;
  await channel.send({
    content: applicantId ? "<@" + applicantId + ">" : "",
    allowedMentions: applicantId ? { users: [applicantId] } : { parse: [] },
    embeds: [embed]
  });
}

async function sendManagementAnswers(client, applicantId, responses) {
  const channel = await getApplicationChannel(client, MANAGEMENT_ANSWERS_CHANNEL_ID, "Management answers");
  if (!channel) return;

  const answerFields = Object.entries(responses).map(([question, answer]) => ({
    name: String(question).slice(0, 256) || "Answer",
    value: (clean(answer) || "—").slice(0, 1024),
    inline: false
  }));

  const chunks = [];
  for (let i = 0; i < answerFields.length; i += 23) {
    chunks.push(answerFields.slice(i, i + 23));
  }
  if (!chunks.length) chunks.push([]);

  for (let i = 0; i < chunks.length; i++) {
    await channel.send({
      embeds: [{
        color: 0xA3A785,
        title: "Karen Flight | Pilot Application Answers" + (chunks.length > 1 ? " (" + (i + 1) + "/" + chunks.length + ")" : ""),
        description: "Applicant: " + (applicantId ? "<@" + applicantId + ">" : "Unknown"),
        fields: chunks[i],
        timestamp: new Date().toISOString()
      }]
    });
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

  const age = parseNumber(ageText);
  const minutes = parseNumber(playtimeText);
  const activity = parseNumber(activityText);
  const blacklist = (process.env.BLACKLIST_IDS || "").split(",").map(x => x.trim()).filter(Boolean);
  if (applicantId && blacklist.includes(applicantId)) {
    console.log("Blacklisted application ignored.");
    return;
  }

  const failures = [];
  const reviewNotes = [];

  if (!Number.isFinite(age)) reviewNotes.push("العمر غير واضح ويحتاج مراجعة الإدارة.");
  else if (age < 12) failures.push("العمر أقل من 12 سنة.");

  if (!Number.isFinite(minutes)) reviewNotes.push("دقائق لعب PTFS غير واضحة وتحتاج مراجعة الإدارة.");
  else if (minutes < 500) failures.push("وقت لعب PTFS أقل من 500 دقيقة.");

  if (!Number.isFinite(activity)) reviewNotes.push("تقييم النشاط غير واضح ويحتاج مراجعة الإدارة.");
  else if (activity < 8) failures.push("تقييم النشاط أقل من 8/10.");

  if (!voiceText) reviewNotes.push("لم يتم العثور على إجابة توفر المكالمات الصوتية.");
  else if (isNo(voiceText)) failures.push("المتقدم لا يستطيع الانضمام للمكالمات الصوتية.");
  else if (!isYes(voiceText)) reviewNotes.push("إجابة توفر المكالمات الصوتية غير واضحة.");

  // Arabic-language awareness and free-text ATC answers are not automatically graded.

  console.log("Application evaluation details:", JSON.stringify({
    applicantId: applicantId || null,
    matchedAnswers: {
      age: ageText || null,
      playtime: playtimeText || null,
      activity: activityText || null,
      voice: voiceText || null
    },
    parsedValues: {
      age: Number.isFinite(age) ? age : null,
      playtimeMinutes: Number.isFinite(minutes) ? minutes : null,
      activity: Number.isFinite(activity) ? activity : null
    },
    failures,
    reviewNotes,
    receivedQuestionNames: Object.keys(responses)
  }));

  const rejected = failures.length > 0;
  const needsReview = !rejected && reviewNotes.length > 0;
  const decision = rejected ? "مرفوض - شرط أساسي" : needsReview ? "مراجعة إدارية" : "مقبول مبدئيًا";
  const mainReason = failures[0] || reviewNotes[0] || "تم استيفاء شروط التقديم الأساسية.";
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

  // All decisions go to the public results channel; only accepted applicants are reported to management.
  await sendAcceptanceAnnouncement(client, applicantId, resultEmbed);
  if (finalDecision === "مقبول مبدئيًا") {
    await sendManagementAnswers(client, applicantId, responses);
  }

  console.log("Application evaluated:", JSON.stringify({ applicantId: applicantId || null, decision: finalDecision }));
}
