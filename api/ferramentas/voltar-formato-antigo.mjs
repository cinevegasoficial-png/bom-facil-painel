/* BOM FÁCIL · plano de volta da separação por cliente
   Junta os dados dos registros novos (cli:<id>, cfg, peds) de volta no registro antigo "db"
   e, se pedido, volta o servidor para a versão anterior.

   Uso (dentro da pasta api):
     node ferramentas/voltar-formato-antigo.mjs                     → só mostra o que faria (não grava nada)
     node ferramentas/voltar-formato-antigo.mjs --gravar            → grava o "db" no formato antigo
     node ferramentas/voltar-formato-antigo.mjs --gravar --versao <id da versão>   → grava e volta o servidor

   Uma cópia dos dados juntados fica na pasta temporária do Windows (nunca no projeto, que é público). */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const API = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2), gravar = args.includes("--gravar"), vi = args.indexOf("--versao"), versao = vi >= 0 ? args[vi + 1] : "";
const wr = a => execFileSync("npx", ["wrangler", ...a], { cwd: API, encoding: "utf8", shell: true, maxBuffer: 1 << 30, stdio: ["ignore", "pipe", "pipe"] });
const pega = k => { try { const t = wr(["kv", "key", "get", k, "--binding", "DB", "--remote", "--text"]).trim(); return t && t !== "Value not found" ? JSON.parse(t) : null; } catch (e) { return null; } };

const ids = pega("clis");
if (!Array.isArray(ids)) { console.log("Os dados ainda estão no formato antigo (não existe a lista \"clis\"). Nada a fazer."); process.exit(0); }
console.log(`Lendo ${ids.length} cliente(s)…`);
const clientes = [];
for (const id of ids) { const c = pega("cli:" + id); if (c) clientes.push(c); else console.log("  aviso: cliente " + id + " sem registro"); }
const db = { clientes, pedidos: pega("peds") || [], config: pega("cfg") || {} };
const arq = join(tmpdir(), `bom-facil-db-${Date.now()}.json`);
writeFileSync(arq, JSON.stringify(db));
console.log(`Juntado: ${clientes.length} cliente(s), ${db.pedidos.length} pedido(s). Cópia em: ${arq}`);
clientes.forEach(c => console.log(`  - ${c.nome} (${(c.encartes || []).length} encarte(s))`));

if (!gravar) { console.log("\nNada foi gravado (rode com --gravar para gravar)."); process.exit(0); }
wr(["kv", "key", "put", "db", "--path", JSON.stringify(arq), "--binding", "DB", "--remote"]);
console.log("Registro antigo \"db\" atualizado com os dados de agora ✓");
wr(["kv", "key", "delete", "clis", "--binding", "DB", "--remote"]);
console.log("Lista \"clis\" apagada (se a versão nova voltar a ser publicada, ela migra de novo a partir do \"db\") ✓");
if (versao) { console.log(wr(["rollback", versao, "-m", JSON.stringify("Volta para antes da separacao por cliente"), "-y"])); console.log("Servidor voltou para a versão " + versao + " ✓"); }
