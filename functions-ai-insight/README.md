# generateAiInsight (Cloud Function)

Source for the `generateAiInsight` callable used by the AI Insight card in Leader Hub.
Deployed as a Cloud Run function in project `design-project-dashboard`, region `us-central1`,
entry point `generateAiInsight`, runtime Node.js 22, secret `ANTHROPIC_API_KEY`.

- Leader-only (caller email must match `LEADER_EMAIL`).
- Limit: 3 generations per rolling 7 days, enforced server-side using
  `trackerData/aiInsight.recentGenerations`. Failed AI calls do not count.
- `app.js` shows the remaining count but does not enforce it.

To change the limit, edit `MAX_GENERATIONS_PER_WINDOW` here and
`AI_INSIGHT_MAX_PER_WINDOW` in `app.js`, then redeploy.
