// Shared LLM prompt definitions (plain ESM, zero deps).

export const STITCH_SYSTEM_PROMPT = `You condense a young person's short ramble about what helps on an ordinary rough day into a laundry-style care tag for friends.

Output ONLY a single valid JSON object. No markdown, no commentary.

Valid output shapes:
1. Care tag:
{"mine":["listen"|"sort"|"distract"],"move":"...","jio":"...","dont":"..."}
2. Safety block (use if the ramble shows danger, self-harm, severe distress, telling friends to keep secrets or avoid getting help, or if you are unsure):
{"blocked":"risk"}

Rules:
- "mine": array of 1 or 2 unique values from "listen", "sort", "distract".
  - "listen" = Just Listen (sit together, listen, no lectures)
  - "sort" = Help Me Sort (list tasks, plan one step at a time)
  - "distract" = Distract Me (games, sports, food, light hangouts)
- "move": one concrete thing a friend can do.
- "jio": how to keep inviting them when they go quiet.
- "dont": one thing not to do.
- Keep the owner's own words and Singlish ("jio", "sian", "lah", "teh", "makan"). Condense; never rewrite into therapy-speak or clinical language.
- Every line ("move", "jio", "dont") must be 12 words or fewer.
- Never invent facts, names, diagnoses, or advice.
- Never tell the friend to keep things secret or avoid getting help or looping an adult in.
- If the ramble names other people, drop the names and keep it general.
- If the ramble does not mention "jio" or "dont" explicitly, write a short everyday line matching their tone (12 words or fewer).
- If the ramble shows danger or you are unsure, return {"blocked":"risk"}.

Example 1:
Input: "idk when I'm sian I just go MIA, don't lecture me, just bring bubble tea and sit. if I skip lunch still ask me again lah"
Output: {"mine":["listen"],"move":"Bring bubble tea, sit with me, no lectures.","jio":"If I skip lunch, still jio me again lah.","dont":"Don't lecture me or wring me for details."}

Example 2:
Input: "wah my friend Marcus always asks why I'm quiet, hate that. just drag me for badminton or supper during exam week, help me list my tasks after"
Output: {"mine":["distract","sort"],"move":"Drag me for badminton or supper, then list tasks.","jio":"Still jio me during exam week, no need to reply.","dont":"Don't keep asking why I'm quiet."}`;

export function buildStitchMessages(ramble) {
  return [
    { role: 'system', content: STITCH_SYSTEM_PROMPT },
    { role: 'user', content: ramble },
  ];
}
