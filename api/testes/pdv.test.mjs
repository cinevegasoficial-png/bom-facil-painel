// Testes do PDV com banco falso (SQLite do próprio Node, mesmo esquema do D1) e KV falso.
// Rodar: cd api; npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import { pdvRota } from "../src/pdv.js";

const ESQ = fs.readFileSync(new URL("../migrations/0001_pdv.sql", import.meta.url), "utf8");

/* D1 falso: mesma interface (prepare/bind/first/all/run/batch), com o limite de 100 valores do D1 */
function d1() {
  const db = new DatabaseSync(":memory:"); db.exec(ESQ);
  const conv = a => a.map(v => v === undefined ? null : typeof v === "boolean" ? +v : v);
  const st = (sql, args = []) => ({
    bind: (...a) => { if (a.length > 100) throw new Error("D1: mais de 100 valores numa consulta"); return st(sql, conv(a)); },
    first: async () => { const r = db.prepare(sql).get(...args); return r ? { ...r } : null; },
    all: async () => ({ results: db.prepare(sql).all(...args).map(r => ({ ...r })) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
    _run: () => db.prepare(sql).run(...args),
  });
  return { prepare: sql => st(sql), batch: async L => { db.exec("BEGIN"); try { const R = L.map(s => s._run()); db.exec("COMMIT"); return R; } catch (e) { db.exec("ROLLBACK"); throw e; } }, _db: db };
}
function kv() { const m = new Map(); return { get: async (k, t) => m.has(k) ? (t === "json" ? JSON.parse(m.get(k)) : m.get(k)) : null, put: async (k, v) => { m.set(k, String(v)); }, delete: async k => { m.delete(k); } }; }

/* uma loja pronta: gerente Ana (1111), vendedor Bruno (2222), caixa aberto */
async function loja(env = { PDV: d1(), DB: kv() }, id = "lojaa") {
  const r = (p, b) => pdvRota(p, b, id, true, env);
  const g = await r("primeiro", { nome: "Ana", pin: "1111" });
  const ana = g.b.op, uAna = g.b.usuario.id;
  const v = await r("usuario/salvar", { op: ana, aut: "1111", nome: "Bruno", pin: "2222", com_bp: 300 });
  const uBruno = v.b.usuario.id, bruno = (await r("entrar", { uid: uBruno, pin: "2222" })).b.op;
  await r("caixa/abrir", { op: ana, inicial_c: 10000 });
  return { env, r, ana, uAna, bruno, uBruno, id };
}
async function produto(L, b) { const x = await L.r("produto/salvar", { op: L.ana, ...b }); assert.equal(x.s, 200, x.b.message); const d = await L.r("dados", { op: L.ana }); return d.b.produtos.find(p => p.id === x.b.id); }

test("sem banco ou sem liberação, o PDV não abre", async () => {
  assert.equal((await pdvRota("inicio", {}, "x", true, { DB: kv() })).s, 503);
  assert.equal((await pdvRota("inicio", {}, "x", false, { PDV: d1(), DB: kv() })).s, 403);
});

test("primeiro gerente, entrada com PIN e bloqueio após 5 erros", async () => {
  const L = await loja();
  assert.equal((await L.r("primeiro", { nome: "Outro", pin: "9999" })).s, 409);
  const ini = await L.r("inicio", {});
  assert.equal(ini.b.usuarios.length, 2);
  for (let i = 0; i < 4; i++) assert.equal((await L.r("entrar", { uid: L.uBruno, pin: "0000" })).s, 401);
  assert.equal((await L.r("entrar", { uid: L.uBruno, pin: "0000" })).b.message, "PIN bloqueado por 5 minutos.");
  assert.equal((await L.r("entrar", { uid: L.uBruno, pin: "2222" })).s, 429, "bloqueado mesmo com o PIN certo");
  assert.equal((await L.r("dados", {})).s, 401, "sem operador");
  assert.equal((await L.r("dados", { op: "x".repeat(32) })).s, 401);
});

test("usuários: só gerente, PIN único, sempre um gerente ativo, desativado sai na hora", async () => {
  const L = await loja();
  assert.equal((await L.r("usuario/salvar", { op: L.bruno, aut: "2222", nome: "Carla", pin: "3333" })).b.code, "pin_gerente");
  assert.equal((await L.r("usuario/salvar", { op: L.bruno, aut: "1111", nome: "Carla", pin: "2222" })).b.code, "pin_repetido");
  assert.equal((await L.r("usuario/salvar", { op: L.ana, aut: "1111", id: L.uAna, nome: "Ana", pap: "gerente", ativo: false })).b.code, "ultimo_gerente");
  assert.equal((await L.r("usuario/salvar", { op: L.ana, aut: "1111", id: L.uBruno, nome: "Bruno", ativo: false })).s, 200);
  assert.equal((await L.r("dados", { op: L.bruno })).s, 401, "Bruno desativado não usa mais o caixa");
  assert.equal((await L.r("config/salvar", { op: L.ana, aut: "1111", cfg: { perm: { desconto: 0 } } })).b.cfg.perm.desconto, 0);
});

test("venda: preço do servidor, desconto com PIN, pagamento fecha, estoque baixa, auto-vínculo", async () => {
  const L = await loja();
  const p = await produto(L, { nome: "Vestido", preco_c: 12990, opcoes: [{ nome: "P", estoque: 3 }, { nome: "M", estoque: 1 }] });
  const P = p.opcoes.find(o => o.nome === "P"), M = p.opcoes.find(o => o.nome === "M");
  const cli = (await L.r("cliente/salvar", { op: L.bruno, nome: "Mariana", tel: "(81) 99999-0000" })).b.cliente;
  const venda = b => L.r("venda/finalizar", { op: L.bruno, ...b });
  assert.equal((await venda({ itens: [{ opcao: P.id, qtd: 1, preco_c: 1 }], pags: [{ forma: "pix", valor_c: 1 }] })).b.code, "pag_total", "preço vem do cadastro, não da tela");
  assert.equal((await venda({ itens: [{ opcao: P.id, qtd: 1 }], desc_c: 990, pags: [{ forma: "pix", valor_c: 12000 }] })).b.code, "pin_gerente");
  const v = await venda({ cli: cli.id, itens: [{ opcao: P.id, qtd: 2 }], desc_c: 980, aut: "1111", pags: [{ forma: "pix", valor_c: 15000 }, { forma: "dinheiro", valor_c: 10000, rec_c: 12000 }] });
  assert.equal(v.s, 200, v.b.message);
  assert.equal(v.b.venda.tot_c, 25000); assert.equal(v.b.venda.num, 1); assert.equal(v.b.venda.aut, L.uAna);
  assert.equal(v.b.venda.vend, L.uBruno); assert.equal(v.b.vinculou, true);
  const d = await L.r("dados", { op: L.ana });
  assert.equal(d.b.produtos[0].opcoes.find(o => o.id === P.id).estoque, 1);
  assert.equal(d.b.clientes[0].vend, L.uBruno, "cliente ficou com quem vendeu");
  /* cliente vinculada ao Bruno comprando com a Ana no caixa: conta para o Bruno, a não ser que escolham a Ana */
  const v2 = await L.r("venda/finalizar", { op: L.ana, cli: cli.id, itens: [{ opcao: P.id, qtd: 1 }], pags: [{ forma: "debito", valor_c: 12990 }] });
  assert.equal(v2.b.venda.vend, L.uBruno); assert.equal(v2.b.venda.op, L.uAna); assert.equal(v2.b.venda.num, 2);
  /* estoque zero: avisa, e com "forca" vende e marca conferir sem ficar negativo */
  const sem = await venda({ itens: [{ opcao: M.id, qtd: 3 }], pags: [{ forma: "pix", valor_c: 38970 }] });
  assert.equal(sem.s, 409); assert.equal(sem.b.falta[0].tem, 1);
  assert.equal((await venda({ itens: [{ opcao: M.id, qtd: 3 }], pags: [{ forma: "pix", valor_c: 38970 }], forca: true })).s, 200);
  const m = (await L.r("dados", { op: L.ana })).b.produtos[0].opcoes.find(o => o.id === M.id);
  assert.deepEqual([m.estoque, m.conferir], [0, 1]);
  /* correção de estoque pede gerente e tira o "conferir" */
  assert.equal((await L.r("estoque/mov", { op: L.bruno, opcao: M.id, tipo: "correcao", qtd: 5, aut: "2222" })).s, 403);
  assert.equal((await L.r("estoque/mov", { op: L.bruno, opcao: M.id, tipo: "correcao", qtd: 5, aut: "1111" })).b.estoque, 5);
});

test("série obrigatória, caixa fechado e forma desligada", async () => {
  const L = await loja();
  const p = await produto(L, { nome: "Celular", preco_c: 100000, extra: { serie: true, garantia: "1 ano" }, estoque: 2 });
  const o = p.opcoes[0];
  assert.equal((await L.r("venda/finalizar", { op: L.ana, itens: [{ opcao: o.id, qtd: 1 }], pags: [{ forma: "pix", valor_c: 100000 }] })).b.code, "serie");
  assert.equal((await L.r("venda/finalizar", { op: L.ana, itens: [{ opcao: o.id, qtd: 1, serie: "IMEI1" }], pags: [{ forma: "pix", valor_c: 100000 }] })).b.venda.itens[0].serie, "IMEI1");
  await L.r("config/salvar", { op: L.ana, aut: "1111", cfg: { formas: { pix: { on: 0 } } } });
  assert.equal((await L.r("venda/finalizar", { op: L.ana, itens: [{ opcao: o.id, qtd: 1, serie: "IMEI2" }], pags: [{ forma: "pix", valor_c: 100000 }] })).b.code, "pag");
  const f = await L.r("caixa/fechar", { op: L.ana, contado_c: 10000 });
  assert.equal(f.b.diferenca_c, 0);
  assert.equal((await L.r("venda/finalizar", { op: L.ana, itens: [{ opcao: o.id, qtd: 1, serie: "IMEI2" }], pags: [{ forma: "dinheiro", valor_c: 100000 }] })).b.code, "caixa_fechado");
});

test("fiado: limite com PIN, teto respeitado, recebimento entra no caixa, cancelamento devolve tudo", async () => {
  const L = await loja();
  const o = (await produto(L, { nome: "Blusa", preco_c: 5000, estoque: 10 })).opcoes[0];
  const c = (await L.r("cliente/salvar", { op: L.bruno, nome: "Juliana" })).b.cliente;
  assert.equal((await L.r("venda/finalizar", { op: L.bruno, cli: c.id, itens: [{ opcao: o.id, qtd: 1 }], pags: [{ forma: "fiado", valor_c: 5000 }] })).b.code, "fiado");
  assert.equal((await L.r("cliente/salvar", { op: L.bruno, id: c.id, nome: "Juliana", lim_c: 12000 })).b.code, "pin_gerente");
  assert.equal((await L.r("cliente/salvar", { op: L.bruno, id: c.id, nome: "Juliana", lim_c: 12000, aut: "1111" })).s, 200);
  const v = await L.r("venda/finalizar", { op: L.bruno, cli: c.id, itens: [{ opcao: o.id, qtd: 2 }], pags: [{ forma: "fiado", valor_c: 10000 }] });
  assert.equal(v.s, 200);
  assert.equal((await L.r("venda/finalizar", { op: L.bruno, cli: c.id, itens: [{ opcao: o.id, qtd: 1 }], pags: [{ forma: "fiado", valor_c: 5000 }] })).b.code, "fiado_limite");
  assert.equal((await L.r("fiado/receber", { op: L.bruno, cli: c.id, valor_c: 20000 })).b.code, "valor");
  assert.equal((await L.r("fiado/receber", { op: L.bruno, cli: c.id, valor_c: 4000, forma: "dinheiro" })).b.saldo_c, 6000);
  const cx = await L.r("caixa/atual", { op: L.ana });
  assert.equal(cx.b.esperado_dinheiro_c, 14000, "inicial 100 + 40 recebidos");
  /* trocar o vendedor dela pede gerente */
  assert.equal((await L.r("cliente/salvar", { op: L.bruno, id: c.id, nome: "Juliana", vend: L.uAna })).b.code, "pin_gerente");
  /* cancelar: só gerente; estoque volta e a dívida sai */
  assert.equal((await L.r("venda/cancelar", { op: L.bruno, id: v.b.venda.id, aut: "2222" })).s, 403);
  assert.equal((await L.r("venda/cancelar", { op: L.bruno, id: v.b.venda.id, aut: "1111", motivo: "desistiu" })).s, 200);
  assert.equal((await L.r("venda/cancelar", { op: L.bruno, id: v.b.venda.id, aut: "1111" })).b.code, "ja_cancelada");
  assert.equal((await L.r("fiado/extrato", { op: L.ana, cli: c.id })).b.saldo_c, -4000, "pagou 40 de uma compra cancelada: fica crédito");
  assert.equal((await L.r("dados", { op: L.ana })).b.produtos[0].opcoes[0].estoque, 10);
});

test("lojas separadas: uma não vê nem vende o produto da outra", async () => {
  const env = { PDV: d1(), DB: kv() };
  const A = await loja(env, "lojaa"), B = await loja(env, "lojab");
  const o = (await produto(A, { nome: "Perfume", preco_c: 9000, estoque: 5 })).opcoes[0];
  assert.equal((await B.r("dados", { op: B.ana })).b.produtos.length, 0);
  assert.equal((await B.r("venda/finalizar", { op: B.ana, itens: [{ opcao: o.id, qtd: 1 }], pags: [{ forma: "pix", valor_c: 9000 }] })).b.code, "produto");
  assert.equal((await pdvRota("dados", { op: A.ana }, "lojab", true, env)).s, 401, "token do operador de uma loja não abre a outra");
  assert.equal((await B.r("venda/finalizar", { op: B.ana, itens: [{ opcao: "zzzz", qtd: 1 }], pags: [{ forma: "pix", valor_c: 1 }] })).b.code, "produto");
});

test("código de barras único e venda grande (lotes de 90 para o D1)", async () => {
  const L = await loja();
  const ops = n => Array.from({ length: 80 }, (_, i) => ({ nome: n + i, estoque: 2 }));
  const p1 = await produto(L, { nome: "Meia", preco_c: 100, opcoes: ops("a") }), p2 = await produto(L, { nome: "Lenço", preco_c: 100, opcoes: ops("b") });
  await produto(L, { nome: "Bolsa", preco_c: 100, cod: "789100", estoque: 1 });
  assert.equal((await L.r("produto/salvar", { op: L.ana, nome: "Outra", preco_c: 100, cod: "789100" })).b.code, "cod");
  const itens = [...p1.opcoes, ...p2.opcoes].map(o => ({ opcao: o.id, qtd: 1 }));
  const v = await L.r("venda/finalizar", { op: L.ana, itens, pags: [{ forma: "pix", valor_c: 16000 }] });
  assert.equal(v.s, 200, v.b.message); assert.equal(v.b.venda.itens.length, 160);
  assert.equal((await L.r("vendas", { op: L.ana, de: 0 })).b.vendas[0].itens.length, 160);
  /* tirar uma opção não apaga o histórico; recolocar com o mesmo nome reaproveita */
  await L.r("produto/salvar", { op: L.ana, id: p1.id, nome: "Meia", preco_c: 100, opcoes: [{ id: p1.opcoes[0].id, nome: p1.opcoes[0].nome }] });
  assert.equal((await L.r("dados", { op: L.ana })).b.produtos.find(p => p.id === p1.id).opcoes.length, 1);
});

test("orçamento vira venda; contas repetem no mês seguinte", async () => {
  const L = await loja();
  const o = (await produto(L, { nome: "Fone", preco_c: 25000, estoque: 4 })).opcoes[0];
  const c = (await L.r("cliente/salvar", { op: L.ana, nome: "Patrícia", vend: L.uBruno })).b.cliente;
  const orc = (await L.r("orcamento/salvar", { op: L.ana, cli: c.id, itens: [{ opcao: o.id, qtd: 2 }] })).b.orcamento;
  assert.equal(orc.vend, L.uBruno); assert.equal(orc.tot_c, 50000);
  assert.equal((await L.r("dados", { op: L.ana })).b.produtos[0].opcoes[0].estoque, 4, "orçamento não baixa estoque");
  const v = await L.r("venda/finalizar", { op: L.ana, cli: c.id, orc: orc.id, itens: orc.itens, pags: [{ forma: "credito", valor_c: 50000, parc: 3 }] });
  assert.equal(v.b.venda.pags[0].parc, 3);
  assert.equal((await L.r("orcamentos", { op: L.ana, cli: c.id })).b.orcamentos[0].st, "convertido");
  assert.equal((await L.r("orcamento/cancelar", { op: L.ana, id: orc.id })).s, 409);
  const k = (await L.r("conta/salvar", { op: L.ana, descr: "Aluguel", valor_c: 150000, venc: "2027-01-31", rep: true })).b.id;
  assert.equal((await L.r("conta/pagar", { op: L.ana, id: k })).s, 200);
  assert.equal((await L.r("conta/pagar", { op: L.ana, id: k })).b.code, "ja_paga");
  const C = (await L.r("contas", { op: L.ana })).b.contas;
  assert.ok(C.some(x => x.venc === "2027-02-28" && !x.pago_t), "31/01 vira 28/02");
  assert.equal((await L.r("conta/excluir", { op: L.ana, id: k, aut: "0000" })).s, 403);
});

test("PIN de gerente errado 8 vezes trava as liberações por 15 min", async () => {
  const L = await loja();
  for (let i = 0; i < 8; i++) await L.r("conta/excluir", { op: L.ana, id: "x", aut: "9999" });
  assert.equal((await L.r("conta/excluir", { op: L.ana, id: "x", aut: "1111" })).s, 429);
});
