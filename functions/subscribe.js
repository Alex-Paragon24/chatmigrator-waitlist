const CORS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
};

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const email = (body.email || '').trim().toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(JSON.stringify({ error: 'invalid_email' }), {
        status: 400,
        headers: CORS,
      });
    }

    // Duplicate check — return ok silently so user sees success
    const existing = await env.WAITLIST.get(email);
    if (existing) {
      return new Response(JSON.stringify({ ok: true }), { headers: CORS });
    }

    await env.WAITLIST.put(email, JSON.stringify({
      email,
      date: new Date().toISOString(),
      lang: body.lang || 'en',
      source: body.source || 'direct',
    }));

    return new Response(JSON.stringify({ ok: true }), { headers: CORS });
  } catch (e) {
    return new Response(JSON.stringify({ error: 'server_error' }), {
      status: 500,
      headers: CORS,
    });
  }
}
