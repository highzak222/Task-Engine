import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function generateEmbedding(text: string): Promise<number[]> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${process.env.GEMINI_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'models/text-embedding-004',
        content: { parts: [{ text }] },
      }),
    }
  );
  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Embedding API error: ${err}`);
  }
  const data = await response.json();
  return data.embedding.values as number[];
}

export interface RelatedIdea {
  id: string;
  content: string;
  feature_tag: string | null;
  similarity: number;
}

export interface ContradictionResult {
  idea_id: string;
  explanation: string;
}

export interface AnalysisResult {
  feature_tag: string;
  contradictions: ContradictionResult[];
}

export async function analyzeIdea(
  content: string,
  relatedIdeas: RelatedIdea[]
): Promise<AnalysisResult> {
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash',
    generationConfig: { responseMimeType: 'application/json' },
  });

  const relatedText = relatedIdeas.length
    ? relatedIdeas
        .map((m, i) => `${i + 1}. [${m.feature_tag || 'untagged'}] (id: ${m.id}) ${m.content}`)
        .join('\n')
    : 'None';

  const result = await model.generateContent(`You are analyzing a new product idea for the BELONG app.

New idea: "${content}"

Existing related ideas:
${relatedText}

Return JSON only:
{
  "feature_tag": "snake_case_tag_name",
  "contradictions": [
    {
      "idea_id": "uuid",
      "explanation": "one sentence explaining the conflict"
    }
  ]
}`);

  const text = result.response.text();
  const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return JSON.parse(cleaned) as AnalysisResult;
}

export async function generateFeatureSummary(
  tag: string,
  ideas: { content: string }[]
): Promise<string> {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
  const ideaList = ideas.map((i, n) => `${n + 1}. ${i.content}`).join('\n');

  const result = await model.generateContent(`You are summarizing the current product direction for the "${tag}" feature of the BELONG app.

Here are all logged ideas for this feature:
${ideaList}

Write a 2-3 sentence summary of what direction these ideas point to. Be direct and specific. No filler phrases.`);

  return result.response.text().trim();
}

export function getChatModel() {
  return genAI.getGenerativeModel({ model: 'gemini-1.5-pro' });
}
