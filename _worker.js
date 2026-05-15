const CORS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/subscribe') {
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
          },
        });
      }

      if (request.method === 'POST') {
        try {
          const body = await request.json();
          const email = (body.email || '').trim().toLowerCase();

          if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return new Response(JSON.stringify({ error: 'invalid_email' }), {
              status: 400,
              headers: CORS,
            });
          }

          const existing = await env.WAITLIST.get(email);
          if (existing) {
            return new Response(JSON.stringify({ ok: true }), { headers: CORS });
          }

          const date = new Date().toISOString();
          const source = body.source || 'direct';

          await env.WAITLIST.put(email, JSON.stringify({
            email,
            date,
            lang: body.lang || 'en',
            source,
          }));

          try {
            const resendRes = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${env.RESEND_API_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                from: 'ChatMigrator <waitlist@chatmigrator.com>',
                to: 'abrosimov.digital@gmail.com',
                subject: `New signup: ${email}`,
                text: `New waitlist signup!\n\nEmail: ${email}\nDate: ${date}\nSource: ${source}`,
              }),
            });
            if (!resendRes.ok) {
              const errBody = await resendRes.text();
              console.error('Resend error:', resendRes.status, errBody);
            }
          } catch (resendErr) {
            console.error('Resend fetch failed:', resendErr.message);
          }

          return new Response(JSON.stringify({ ok: true }), { headers: CORS });
        } catch (e) {
          return new Response(JSON.stringify({ error: 'server_error' }), {
            status: 500,
            headers: CORS,
          });
        }
      }

      return new Response(JSON.stringify({ error: 'method_not_allowed' }), {
        status: 405,
        headers: CORS,
      });
    }

    if (url.pathname === '/count') {
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
          },
        });
      }
      try {
        const list = await env.WAITLIST.list();
        return new Response(JSON.stringify({ count: list.keys.length }), {
          headers: { ...CORS, 'Cache-Control': 'public, max-age=60' },
        });
      } catch (e) {
        return new Response(JSON.stringify({ count: 0 }), { headers: CORS });
      }
    }

    // Serve robots.txt directly to prevent Cloudflare from appending unknown directives
    if (url.pathname === '/robots.txt') {
      return new Response(
        'User-agent: *\nAllow: /\n\nSitemap: https://chatmigrator.com/sitemap.xml\n',
        { headers: { 'Content-Type': 'text/plain' } }
      );
    }

    // All other requests — serve static assets
    return env.ASSETS.fetch(request);
  },
};
