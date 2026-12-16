// ============================================================
// DESIGN PROJECT TRACKER — AI INSIGHT CLOUD FUNCTION
// ============================================================
//
// Callable function: generateAiInsight
//
// - Only the Group Leader can trigger this (checked server-side
//   by matching the caller's authenticated email against LEADER_EMAIL
//   below — NOT just hidden in the UI, since a hidden button alone
//   can be bypassed from the browser console).
// - Rate-limited to MAX_GENERATIONS_PER_WINDOW (3) generations in any
//   rolling 7-day window (checked server-side against the timestamps
//   stored in Firestore, so it can't be bypassed by refreshing or
//   calling the function directly). Failed AI calls do not count.
// - Calls Claude Haiku (cheapest current model) with a compact
//   summary of tasks/progress — never raw file contents, just
//   metadata (names, status, progress %, deadlines).
// - Saves the result to Firestore (trackerData/aiInsight) so it
//   syncs to everyone in real time, even though only the leader
//   can generate a new one.
//
// ============================================================

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();

const db = getFirestore();

const anthropicApiKey = defineSecret("ANTHROPIC_API_KEY");

// ------------------------------------------------------------
// PENTING: Tukar email ni supaya sama dengan email leader dalam
// app.js punya `members` array (LEADER_NAME = "Shamiel").
// ------------------------------------------------------------
const LEADER_EMAIL = "2023305361@student.uitm.edu.my";

const MAX_GENERATIONS_PER_WINDOW = 3;

const WINDOW_DAYS = 7;

const WINDOW_MS = WINDOW_DAYS * 24 * 60 * 60 * 1000;


// Convert a Firestore Timestamp / Date / number / string to epoch ms.
function toMillis(value) {

    if (!value) return NaN;

    if (typeof value.toMillis === "function") return value.toMillis();

    if (typeof value.toDate === "function") return value.toDate().getTime();

    return new Date(value).getTime();

}


// Timestamps (ms) of generations still inside the rolling window.
// Older docs only have `generatedAt`, so count that as one generation.
function recentGenerationTimes(data, now) {

    const raw = Array.isArray(data.recentGenerations)
        ? data.recentGenerations
        : (data.generatedAt ? [data.generatedAt] : []);

    return raw
        .map(toMillis)
        .filter(ms => Number.isFinite(ms) && now - ms < WINDOW_MS)
        .sort((a, b) => a - b);

}

const CLAUDE_MODEL = "claude-haiku-4-5-20251001";


exports.generateAiInsight = onCall(
    {
        secrets: [anthropicApiKey],
        region: "us-central1"
    },
    async (request) => {

        // ------------------------------------------------------------
        // 1. AUTH CHECK — must be signed in AND must be the leader.
        // ------------------------------------------------------------

        if (!request.auth || !request.auth.token || !request.auth.token.email) {

            throw new HttpsError(
                "unauthenticated",
                "You must be signed in to use this feature."
            );

        }

        const callerEmail = String(request.auth.token.email).toLowerCase();

        if (callerEmail !== LEADER_EMAIL.toLowerCase()) {

            throw new HttpsError(
                "permission-denied",
                "Only the Group Leader can generate the AI Insight."
            );

        }

        // ------------------------------------------------------------
        // 2. RATE LIMIT CHECK — max 3 per rolling 7 days, server-side.
        // ------------------------------------------------------------

        const insightRef = db.collection("trackerData").doc("aiInsight");

        const existingDoc = await insightRef.get();

        const recentTimes = existingDoc.exists
            ? recentGenerationTimes(existingDoc.data(), Date.now())
            : [];

        if (recentTimes.length >= MAX_GENERATIONS_PER_WINDOW) {

            // The oldest generation in the window frees the next slot.
            const msLeft = recentTimes[0] + WINDOW_MS - Date.now();

            const hoursLeft = Math.max(1, Math.ceil(msLeft / (1000 * 60 * 60)));

            const waitText = hoursLeft >= 24
                ? `${Math.ceil(hoursLeft / 24)} day(s)`
                : `${hoursLeft} hour(s)`;

            throw new HttpsError(
                "resource-exhausted",
                `AI Insight can only be generated ${MAX_GENERATIONS_PER_WINDOW} times in 7 days. Please try again in ${waitText}.`
            );

        }

        // ------------------------------------------------------------
        // 3. VALIDATE INCOMING SNAPSHOT (basic shape check only —
        //    this is metadata the app already shows everyone, not
        //    sensitive data).
        // ------------------------------------------------------------

        const snapshot = request.data && request.data.snapshot;

        if (!snapshot || !Array.isArray(snapshot.tasks)) {

            throw new HttpsError(
                "invalid-argument",
                "Missing or invalid project snapshot."
            );

        }

        // ------------------------------------------------------------
        // 4. BUILD THE PROMPT
        // ------------------------------------------------------------

        const taskLines = snapshot.tasks.map(task => {

            return `- "${task.name}" | PIC: ${task.mainPIC || "-"} | Status: ${task.status} | Progress: ${task.progress}% | Deadline: ${task.deadline || "none"}`;

        }).join("\n");

        const memberLines = (snapshot.memberWorkload || []).map(member => {

            return `- ${member.name}: ${member.taskCount} active task(s), avg progress ${member.avgProgress}%`;

        }).join("\n");

        const trendLine =
            snapshot.previousOverall !== null && snapshot.previousOverall !== undefined
                ? `Overall progress last week: ${snapshot.previousOverall}%. Overall progress now: ${snapshot.currentOverall}%.`
                : `Overall progress now: ${snapshot.currentOverall}%. (No prior week data yet.)`;

        const prompt = `
You are analyzing a university group project tracker for a team called "Design Project II". Write a short team health report in a warm, encouraging but honest tone, mixing Bahasa Melayu and English naturally the way Malaysian university students talk to each other. Use the exact task names and member names given below — do not invent any.

PROJECT DATA:
${trendLine}
Overdue tasks: ${snapshot.overdueCount}

TASKS:
${taskLines || "(no tasks yet)"}

MEMBER WORKLOAD:
${memberLines || "(no data yet)"}

Respond in the following exact structure, in plain text (no markdown headers, use the emoji shown):

TITLE: <one short punchy title with an emoji, e.g. "📊 On Track, Tapi Ada Risiko">
SUMMARY: <1-2 sentences overall verdict, referencing the trend if available>
RISK: <the single highest risk right now — must reference a real task/chapter name and deadline. Prefix with 🔴>
WORKLOAD: <call out if any one member is significantly more loaded than the team average, referencing their real name. Prefix with 🟡. If workload looks balanced, say so positively instead, prefixed with ✅>
PRAISE: <one genuine positive observation, referencing a real member name if possible. Prefix with ✅>
ACTION: <the single most important next step the team should take right now, referencing a real task name>

Keep each line to 1-2 sentences. Do not add any extra commentary outside this structure.
`.trim();

        // ------------------------------------------------------------
        // 5. CALL CLAUDE API
        // ------------------------------------------------------------

        let aiText;

        try {

            const response = await fetch("https://api.anthropic.com/v1/messages", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    "x-api-key": anthropicApiKey.value(),
                    "anthropic-version": "2023-06-01"
                },

                body: JSON.stringify({
                    model: CLAUDE_MODEL,
                    max_tokens: 500,
                    messages: [
                        { role: "user", content: prompt }
                    ]
                })

            });

            if (!response.ok) {

                const errorBody = await response.text();

                console.error("Anthropic API error:", response.status, errorBody);

                throw new HttpsError(
                    "internal",
                    "AI Insight service is temporarily unavailable. Please try again later."
                );

            }

            const data = await response.json();

            const textBlock = (data.content || []).find(block => block.type === "text");

            aiText = textBlock ? textBlock.text : "";

            if (!aiText) {

                throw new Error("Empty response from Claude API.");

            }

        }

        catch (error) {

            console.error("AI Insight generation failed:", error);

            throw new HttpsError(
                "internal",
                "AI Insight generation failed. Please try again later."
            );

        }

        // ------------------------------------------------------------
        // 6. PARSE THE STRUCTURED RESPONSE
        // ------------------------------------------------------------

        function extractField(label) {

            const regex = new RegExp(label + ":\\s*(.+?)(?=\\n[A-Z]+:|$)", "s");

            const match = aiText.match(regex);

            return match ? match[1].trim() : "";

        }

        const parsed = {

            title: extractField("TITLE") || "📊 Team Health Report",

            summary: extractField("SUMMARY"),

            risk: extractField("RISK"),

            workload: extractField("WORKLOAD"),

            praise: extractField("PRAISE"),

            action: extractField("ACTION")

        };

        // ------------------------------------------------------------
        // 7. SAVE TO FIRESTORE (syncs to everyone in real time)
        // ------------------------------------------------------------

        const now = new Date();

        const insightData = {

            ...parsed,

            rawText: aiText,

            generatedBy: request.data.generatedByName || "Group Leader",

            generatedAt: FieldValue.serverTimestamp(),

            // Rolling-window history used by the rate limit (and shown in the UI).
            recentGenerations: [
                ...recentTimes.map(ms => new Date(ms)),
                now
            ].slice(-MAX_GENERATIONS_PER_WINDOW)

        };

        await insightRef.set(insightData);

        return { success: true, insight: parsed };

    }
);