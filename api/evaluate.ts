/**
 * Vercel Serverless Function — Level-2 Semantic Grammar Evaluator (stub ready for GEMINI_API_KEY or OPENAI_API_KEY).
 * Keeps API keys strictly server-side; never expose keys in Vite frontend bundles.
 */
interface EvalRequestBody {
  lang: 'en' | 'pt-BR' | 'arz';
  promptEs: string;
  targetAnswer: string;
  userAnswer: string;
  ruleId: string;
}

export default async function handler(
  req: { method?: string; body?: EvalRequestBody },
  res: { status: (code: number) => { json: (data: unknown) => void } }
): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const body = req.body;
  if (!body?.userAnswer || !body?.targetAnswer || !body?.lang) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    res.status(503).json({
      error: 'Level-2 evaluator not configured yet (set GEMINI_API_KEY in Vercel Environment Variables).',
    });
    return;
  }

  const sysPrompt = `You are a concise grammar evaluator for a Spanish speaker learning ${body.lang}.
Evaluate userAnswer against targetAnswer for prompt "${body.promptEs}" (rule: ${body.ruleId}).
Return strict JSON only: {"status":"correct"|"partial"|"incorrect","score":0-100,"error_tags":[string],"is_natural_alternative":boolean,"corrected":string,"explanation_es":string (max 2 sentences),"suggested_rating":1|2|3|4}.`;

  try {
    const model = process.env.EVAL_MODEL || 'gemini-2.5-flash';
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${sysPrompt}\nTarget: ${body.targetAnswer}\nUser: ${body.userAnswer}` }],
            },
          ],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );
    const json = (await r.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    res.status(200).json(JSON.parse(rawText));
  } catch (err) {
    res.status(500).json({ error: 'Evaluator request failed', detail: String(err) });
  }
}
