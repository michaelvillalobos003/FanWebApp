export default async function handler(): Promise<Response> {
  return new Response(
    JSON.stringify({
      ok: true,
      model: 'gemini-4-hydrogen',
      configured: Boolean(process.env.GEMINI_API_KEY),
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
    }
  );
}
