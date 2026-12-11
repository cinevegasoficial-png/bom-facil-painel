// Cria uma loja de teste SÓ no servidor local (wrangler dev --env local), com o PDV liberado.
// Uso: cd api; node ferramentas/semente-pdv-local.mjs
// A senha é sorteada a cada vez e fica em api/.dev-teste.txt (fora do git). Nada vai para a Cloudflare.
import { execFileSync } from "node:child_process";
import { webcrypto as crypto } from "node:crypto";
import fs from "node:fs";

const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, "0")).join("");
const id = "pdvteste", usuario = "lojateste";
const senha = [...crypto.getRandomValues(new Uint8Array(9))].map(b => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
const cli = { id, nome: "Loja Teste PDV", usuario, senhaHash: await sha("bf-cli|" + id + "|" + senha), tel: "", plano: "pro", valor: 0, dia: 10, inicio: "2026-12", criado: Date.now(), encartes: [], pagamentos: {}, pdv: true };

const kv = (k, v) => execFileSync("npx", ["wrangler", "kv", "key", "put", k, v, "--binding", "DB", "--env", "local", "--local"], { stdio: "inherit", shell: process.platform === "win32" });
const atual = (() => { try { return JSON.parse(execFileSync("npx", ["wrangler", "kv", "key", "get", "clis", "--binding", "DB", "--env", "local", "--local"], { shell: process.platform === "win32" }).toString()); } catch { return []; } })();
kv("cli:" + id, JSON.stringify(cli));
kv("clis", JSON.stringify([...new Set([...(Array.isArray(atual) ? atual : []), id])]));
fs.writeFileSync(new URL("../.dev-teste.txt", import.meta.url), `Loja de teste do servidor LOCAL (não existe na Cloudflare)\nusuário: ${usuario}\nsenha: ${senha}\n`);
console.log("Loja de teste criada. Usuário e senha em api/.dev-teste.txt");
