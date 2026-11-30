// API de IA do BOM FÁCIL (Cloudflare Worker + Workers AI, cota gratuita da Cloudflare).
// O site público chama esta API; nenhuma chave fica no código.
// Opcional: códigos de acesso por cliente no segredo ACCESS_CODES (separados por vírgula).
// Sem ACCESS_CODES, qualquer visitante do site autorizado (ALLOWED_ORIGINS) pode usar.

const MODEL = "@cf/meta/llama-4-scout-17b-16e-instruct";
const MAX_IMAGES = 4;
const MAX_BODY = 20 * 1024 * 1024; // 20 MB
const IMG_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

function cors(env, req) {
  const origin = req.headers.get("Origin") || "";
  const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  const ok = allowed.length === 0 || allowed.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin || "*" : allowed[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Access-Code",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json; charset=utf-8" } });
}

function codeOk(env, code) {
  const codes = String(env.ACCESS_CODES || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!codes.length) return true; // sem códigos configurados: aberto para o site autorizado
  return !!code && codes.includes(code.trim());
}

export default {
  async fetch(req, env) {
    const h = cors(env, req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });

    const url = new URL(req.url);
    if (req.method === "GET" && url.pathname === "/") {
      return json({ ok: true, needsCode: !!String(env.ACCESS_CODES || "").trim(), maxImages: MAX_IMAGES }, 200, h);
    }
    if (req.method !== "POST" || url.pathname !== "/ai") {
      return json({ code: "not_found", message: "Rota inexistente" }, 404, h);
    }
    if (!codeOk(env, req.headers.get("X-Access-Code"))) {
      return json({ code: "bad_code", message: "Código de acesso inválido" }, 401, h);
    }

    const len = +req.headers.get("Content-Length") || 0;
    if (len > MAX_BODY) return json({ code: "prompt_too_large", message: "Envio grande demais" }, 413, h);

    let body;
    try { body = await req.json(); } catch { return json({ code: "bad_request", message: "JSON inválido" }, 400, h); }
    const prompt = typeof body.prompt === "string" ? body.prompt : "";
    const images = Array.isArray(body.images) ? body.images : [];
    if (!prompt) return json({ code: "bad_request", message: "Sem texto" }, 400, h);
    if (images.length > MAX_IMAGES) return json({ code: "image_rejected", message: "Imagens demais" }, 400, h);
    for (const im of images) {
      if (!im || !IMG_TYPES.includes(im.media_type) || typeof im.data !== "string") {
        return json({ code: "image_rejected", message: "Imagem inválida" }, 400, h);
      }
    }

    const content = [
      { type: "text", text: prompt },
      ...images.map(im => ({ type: "image_url", image_url: { url: `data:${im.media_type};base64,${im.data}` } })),
    ];

    try {
      const out = await env.AI.run(MODEL, {
        messages: [
          { role: "system", content: "Você extrai dados com precisão e responde exatamente no formato pedido, sem texto extra." },
          { role: "user", content },
        ],
        max_tokens: 4096,
        temperature: 0.1,
      });
      const r = out && out.response;
      const text = typeof r === "string" ? r : r == null ? "" : JSON.stringify(r);
      return json({ text, truncated: false }, 200, h);
    } catch (e) {
      const msg = String((e && e.message) || e);
      if (/limit|quota|neurons|429|capacity/i.test(msg)) {
        return json({ code: "rate_limited", message: "Cota diária da IA esgotada ou muitas chamadas. Tente mais tarde" }, 429, h);
      }
      if (/too large|context|token/i.test(msg)) {
        return json({ code: "prompt_too_large", message: "Texto grande demais" }, 413, h);
      }
      return json({ code: "upstream", message: "IA indisponível no momento" }, 502, h);
    }
  },
};
