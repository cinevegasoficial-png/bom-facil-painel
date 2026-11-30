// API de IA do BOM FÁCIL (Cloudflare Worker).
// O site público chama esta API; a chave da Anthropic fica guardada como
// segredo na Cloudflare (ANTHROPIC_API_KEY) e nunca aparece no GitHub.
// Cada cliente usa um código de acesso (lista em ACCESS_CODES, separada por vírgula).
import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-opus-5-5";
const MAX_IMAGES = 10;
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

function validCode(env, code) {
  const codes = String(env.ACCESS_CODES || "").split(",").map(s => s.trim()).filter(Boolean);
  return !!code && codes.includes(code.trim());
}

export default {
  async fetch(req, env) {
    const h = cors(env, req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });

    const url = new URL(req.url);
    if (req.method !== "POST" || !["/ai", "/check"].includes(url.pathname)) {
      return json({ code: "not_found", message: "Rota inexistente" }, 404, h);
    }
    if (!validCode(env, req.headers.get("X-Access-Code"))) {
      return json({ code: "bad_code", message: "Código de acesso inválido" }, 401, h);
    }
    if (url.pathname === "/check") return json({ ok: true }, 200, h);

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

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    const content = [
      ...images.map(im => ({ type: "image", source: { type: "base64", media_type: im.media_type, data: im.data } })),
      { type: "text", text: prompt },
    ];

    try {
      const response = await client.beta.messages.create({
        model: MODEL,
        max_tokens: 16000,
        output_config: { effort: "low" },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        messages: [{ role: "user", content }],
      });
      if (response.stop_reason === "refusal") {
        return json({ code: "refused", message: "A IA recusou este pedido" }, 422, h);
      }
      const text = response.content.filter(b => b.type === "text").map(b => b.text).join("");
      return json({ text, truncated: response.stop_reason === "max_tokens" }, 200, h);
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) return json({ code: "rate_limited", message: "Muitas chamadas, aguarde" }, 429, h);
      if (e instanceof Anthropic.AuthenticationError) return json({ code: "server_key", message: "Chave da API inválida no servidor" }, 500, h);
      if (e instanceof Anthropic.BadRequestError) return json({ code: "bad_request", message: e.message }, 400, h);
      if (e instanceof Anthropic.APIError) return json({ code: "upstream", message: "IA indisponível no momento" }, 502, h);
      return json({ code: "upstream", message: "Erro inesperado" }, 500, h);
    }
  },
};
