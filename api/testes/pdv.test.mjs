// Testes do PDV com banco falso (SQLite do próprio Node, mesmo esquema do D1) e KV falso.
// Rodar: cd api; npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import { pdvRota, sincronizaLoja, estoquePublico, aplicaEstoque, cadastroSite, docOk, pedidoCatalogo, pedidosCliente, etapaPedido, novoPedido } from "../src/pdv.js";

const MIG = new URL("../migrations/", import.meta.url);
const ESQ = fs.readdirSync(MIG).filter(f => f.endsWith(".sql")).sort().map(f => fs.readFileSync(new URL(f, MIG), "utf8")).join("\n");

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

test("Minha loja: catálogo vira cadastro do PDV, estoque esgota a loja pública", async () => {
  const L = await loja();
  const dados = { categorias: [
    { nome: "Vestidos", produtos: [{ id: "v1", nome: "Vestido Floral", preco: 129.9, tams: "P, M", cores: "Preta, Branca" }, { id: "v2", nome: "Vestido Liso", preco: 99 }] },
    { nome: "Pizzas", tipo: "pizza", produtos: [{ id: "z1", nome: "Calabresa", preco: 40 }] }] };
  const cat = { em: 1, dados };
  let d = (await pdvRota("dados", { op: L.ana }, L.id, true, L.env, cat)).b;
  assert.equal(d.produtos.length, 2, "pizza fica de fora");
  const fl = d.produtos.find(p => p.origem === "v1");
  assert.deepEqual(fl.opcoes.map(o => o.nome).sort(), ["M · Branca", "M · Preta", "P · Branca", "P · Preta"]);
  assert.ok(fl.opcoes.every(o => o.estoque === null), "começa sem controle");
  /* sem controle: a loja pública fica igual */
  assert.deepEqual(aplicaEstoque(dados, await estoquePublico(L.env, L.id)), dados);
  /* conta o estoque: só P Preta tem; M some, Branca some */
  const op = n => fl.opcoes.find(o => o.nome === n).id;
  for (const n of ["P · Branca", "M · Preta", "M · Branca"]) await L.r("estoque/mov", { op: L.ana, opcao: op(n), tipo: "correcao", qtd: 0, aut: "1111" });
  await L.r("estoque/mov", { op: L.ana, opcao: op("P · Preta"), tipo: "correcao", qtd: 1, aut: "1111" });
  let pub = aplicaEstoque(dados, await estoquePublico(L.env, L.id)).categorias[0].produtos[0];
  assert.deepEqual([pub.tams, pub.cores, !!pub.esg], ["P", "Preta", false]);
  /* vendeu a última: esgota */
  await L.r("venda/finalizar", { op: L.ana, itens: [{ opcao: op("P · Preta"), qtd: 1 }], pags: [{ forma: "pix", valor_c: 12990 }] });
  pub = aplicaEstoque(dados, await estoquePublico(L.env, L.id)).categorias[0].produtos[0];
  assert.equal(pub.esg, true);
  /* no PDV, produto do catálogo só muda código/NCM; preço continua o da Minha loja */
  await L.r("produto/salvar", { op: L.ana, id: fl.id, nome: "Outro nome", preco_c: 1, ncm: "61041300", opcoes: fl.opcoes.map(o => ({ id: o.id, nome: o.nome, cod: o.nome === "P · Preta" ? "7891" : "" })) });
  assert.equal((await L.r("produto/excluir", { op: L.ana, id: fl.id })).b.code, "catalogo");
  d = (await L.r("dados", { op: L.ana })).b; const f2 = d.produtos.find(p => p.id === fl.id);
  assert.deepEqual([f2.nome, f2.preco_c, f2.ncm, f2.opcoes.find(o => o.nome === "P · Preta").cod], ["Vestido Floral", 12990, "61041300", "7891"]);
  /* catálogo muda: preço novo, tamanho G entra, Liso sai; estoque contado continua */
  dados.categorias[0].produtos = [{ id: "v1", nome: "Vestido Floral", preco: 139.9, tams: "P, M, G", cores: "Preta, Branca" }];
  d = (await pdvRota("dados", { op: L.ana }, L.id, true, L.env, { em: 2, dados })).b;
  assert.equal(d.produtos.length, 1);
  const f3 = d.produtos[0];
  assert.equal(f3.preco_c, 13990); assert.equal(f3.opcoes.length, 6);
  assert.equal(f3.opcoes.find(o => o.nome === "M · Preta").estoque, 0);
  assert.equal(f3.opcoes.find(o => o.nome === "G · Preta").estoque, null);
  /* nada mudou: não grava nada */
  assert.equal((await sincronizaLoja(L.env, L.id, dados)).mudou, 0);
});

test("pedido do site: reserva estoque, bloqueia balcão, vira venda do catálogo, recusa devolve", async () => {
  const L = await loja();
  const dados = { categorias: [{ nome: "Vestidos", produtos: [{ id: "v1", nome: "Vestido", preco: 100, tams: "P, M" }] }] };
  let d = (await pdvRota("dados", { op: L.ana }, L.id, true, L.env, { em: 1, dados })).b;
  const op = n => d.produtos[0].opcoes.find(o => o.nome === n).id;
  await L.r("estoque/mov", { op: L.ana, opcao: op("P"), tipo: "correcao", qtd: 2, aut: "1111" });
  const { novoPedido } = await import("../src/pdv.js");
  /* sem controle não reserva; P reserva 2 */
  const r1 = await novoPedido(L.env, L.id, { itens: [{ id: "v1", tam: "P", n: 2 }, { id: "v1", tam: "M", n: 1 }, { id: "zz", n: 1 }], nome: "Maria", tel: "(11) 98888-7777", end: "Rua A" });
  assert.equal(r1.b.num, 1);
  let ps = (await L.r("pedidos", { op: L.ana })).b.pedidos;
  assert.equal(ps[0].itens.length, 2); assert.equal(ps[0].tot_c, 30000); assert.equal(ps[0].tel, "11988887777");
  /* loja pública: P está todo reservado */
  const pub = aplicaEstoque(dados, await estoquePublico({ ...L.env }, L.id)).categorias[0].produtos[0];
  assert.equal(pub.tams, "M");
  /* balcão não consegue vender o reservado */
  /* caixa já vem aberto pelo loja() */
  const b1 = await L.r("venda/finalizar", { op: L.ana, itens: [{ opcao: op("P"), qtd: 1 }], pags: [{ forma: "pix", valor_c: 10000 }] });
  assert.equal(b1.b.code, "estoque");
  /* o próprio pedido vende */
  await L.r("pedido/separar", { op: L.ana, id: ps[0].id });
  const v = await L.r("venda/finalizar", { op: L.ana, pedido: ps[0].id, itens: [{ opcao: op("P"), qtd: 2 }, { opcao: op("M"), qtd: 1 }], pags: [{ forma: "pix", valor_c: 30000 }] });
  assert.equal(v.s, 200, JSON.stringify(v.b)); assert.equal(v.b.venda.canal, "catalogo");
  d = (await L.r("dados", { op: L.ana })).b;
  const P = d.produtos[0].opcoes.find(o => o.nome === "P"); assert.deepEqual([P.estoque, P.reservado], [0, 0]);
  ps = (await L.r("pedidos", { op: L.ana })).b.pedidos; assert.equal(ps[0].st, "ok");
  assert.equal((await L.r("pedido/recusar", { op: L.ana, id: ps[0].id })).b.code, "pedido");
  /* recusar devolve a reserva */
  await L.r("estoque/mov", { op: L.ana, opcao: op("P"), tipo: "entrada", qtd: 3 });
  await novoPedido(L.env, L.id, { itens: [{ id: "v1", tam: "P", n: 2 }] });
  ps = (await L.r("pedidos", { op: L.ana })).b.pedidos; const n2 = ps.find(x => x.num === 2);
  assert.equal((await L.r("dados", { op: L.ana })).b.produtos[0].opcoes.find(o => o.nome === "P").reservado, 2);
  await L.r("pedido/recusar", { op: L.ana, id: n2.id });
  assert.equal((await L.r("dados", { op: L.ana })).b.produtos[0].opcoes.find(o => o.nome === "P").reservado, 0);
});

test("vendedor unificado: WhatsApp do usuário = vendedor da loja; pedido conta para ele", async () => {
  const L = await loja();
  const { novoPedido, codVendedores } = await import("../src/pdv.js");
  assert.deepEqual(codVendedores([{ nome: "Ana Souza" }, { nome: "Zé" }, { nome: "Ana Souza" }]), ["ana-souza", "ze", "ana-souza-2"]);
  const dados = { loja: { vend: [{ nome: "Ana", tel: "81988887777" }, { nome: "Bruno", tel: "81977776666" }] }, categorias: [{ nome: "X", produtos: [{ id: "p1", nome: "Blusa", preco: 50 }] }] };
  const d = (await pdvRota("dados", { op: L.ana }, L.id, true, L.env, { em: 1, dados, slug: "minhaloja" })).b;
  assert.deepEqual(d.loja_online.vend.map(v => v.cod), ["ana", "bruno"]);
  /* WhatsApp incompleto e repetido */
  assert.equal((await L.r("usuario/salvar", { op: L.ana, aut: "1111", id: L.uBruno, nome: "Bruno", tel: "8197" })).b.code, "tel");
  assert.equal((await L.r("usuario/salvar", { op: L.ana, aut: "1111", id: L.uBruno, nome: "Bruno", tel: "(81) 97777-6666" })).s, 200);
  assert.equal((await L.r("usuario/salvar", { op: L.ana, aut: "1111", id: L.uAna, nome: "Ana", pap: "gerente", tel: "5581977776666" })).b.code, "tel_repetido");
  /* pedido escolhido para o Bruno (com 55 na frente) */
  await novoPedido(L.env, L.id, { itens: [{ id: "p1", n: 1 }], vtel: "5581977776666" });
  await novoPedido(L.env, L.id, { itens: [{ id: "p1", n: 1 }], vtel: "11900001111" });
  const ps = (await L.r("pedidos", { op: L.ana })).b.pedidos.sort((a, b) => a.num - b.num);
  assert.equal(ps[0].vend, L.uBruno); assert.equal(ps[1].vend, null);
});

test("sem internet: fila não duplica, vale a hora da venda, passa estoque e fiado, cliente repetida", async () => {
  const L = await loja();
  const p = (await L.r("produto/salvar", { op: L.ana, nome: "Bolsa", preco_c: 5000, opcoes: [{ nome: "", controla: true }] })).b;
  const d = (await L.r("dados", { op: L.ana })).b, o = d.produtos.find(x => x.nome === "Bolsa").opcoes[0].id;
  const c1 = await L.r("cliente/salvar", { op: L.ana, nome: "Lia", tel: "81911112222" });
  /* cliente repetida feita sem internet: devolve a que existe */
  const c2 = await L.r("cliente/salvar", { op: L.ana, nome: "Lia B", tel: "81911112222", novo_id: "offcli12345", fora: 1, chave: "chavecliente0001" });
  assert.equal(c2.b.cliente.id, c1.b.cliente.id);
  const ontem = Date.now() - 864e5;
  const corpo = { op: L.ana, por: L.uBruno, cli: c1.b.cliente.id, itens: [{ opcao: o, qtd: 2 }], pags: [{ forma: "pix", valor_c: 10000 }], fora: 1, quando: ontem, chave: "chavevenda000001", novo_id: "offvenda12345" };
  const v1 = await L.r("venda/finalizar", corpo);
  assert.equal(v1.s, 200, JSON.stringify(v1.b));
  const v2 = await L.r("venda/finalizar", corpo);
  assert.deepEqual(v2.b, v1.b, "reenvio devolve a mesma venda");
  const V = (await L.r("vendas", { op: L.ana, de: ontem - 1000 })).b.vendas;
  assert.equal(V.length, 1); assert.equal(V[0].id, "offvenda12345"); assert.equal(V[0].t, ontem); assert.equal(V[0].op, L.uBruno);
  const op2 = (await L.r("dados", { op: L.ana })).b.produtos.find(x => x.nome === "Bolsa").opcoes[0];
  assert.deepEqual([op2.estoque, !!op2.conferir], [0, true]);
  /* sem "fora", estoque zerado barra */
  assert.equal((await L.r("venda/finalizar", { ...corpo, fora: 0, chave: "" })).b.code, "estoque");
});

test("relatório por período", async () => {
  const L = await loja();
  await L.r("produto/salvar", { op: L.ana, nome: "Saia", preco_c: 8000, opcoes: [{ nome: "", controla: false }] });
  const o = (await L.r("dados", { op: L.ana })).b.produtos[0].opcoes[0].id;
  await L.r("config/salvar", { op: L.ana, cfg: { formas: { credito: { on: 1, taxa_bp: 300, dias: 30 } } } });
  const v = await L.r("venda/finalizar", { op: L.ana, vend: L.uBruno, itens: [{ opcao: o, qtd: 2 }], pags: [{ forma: "credito", valor_c: 16000, parc: 2 }] });
  assert.equal(v.s, 200);
  await L.r("venda/finalizar", { op: L.ana, itens: [{ opcao: o, qtd: 1 }], pags: [{ forma: "pix", valor_c: 8000 }] });
  const r = (await L.r("relatorio", { op: L.ana, de: Date.now() - 864e5, ate: Date.now() + 1000 })).b;
  assert.deepEqual([r.tot.n, r.tot.f], [2, 24000]);
  assert.equal(r.prods[0].q, 3);
  assert.equal(r.formas.find(x => x.forma === "credito").liq, 15520);
  assert.equal(r.vends.find(x => x.vend === L.uBruno).f, 16000);
  assert.equal(r.dias.reduce((a, x) => a + x.f, 0), 24000);
});

test("cadastro pela loja: CPF/CNPJ não se repete e completa cliente do balcão", async () => {
  const L = await loja();
  assert.equal(docOk("529.982.247-25"), "52998224725"); assert.equal(docOk("52998224724"), ""); assert.equal(docOk("11.222.333/0001-81"), "11222333000181");
  assert.ok((await cadastroSite(L.env, L.id, { nome: "Carla", doc: "123", tel: "81999990000" })).erro);
  assert.deepEqual(await cadastroSite(L.env, L.id, { nome: "Carla", doc: "529.982.247-25", tel: "(81) 99999-0000", nasc: "1990-05-02", email: "c@x.com", ender: "Rua A, 1" }), { ok: true });
  assert.deepEqual(await cadastroSite(L.env, L.id, { nome: "Outra", doc: "52998224725", tel: "81988887777" }), { ok: true, existia: true });
  /* cliente do balcão com o mesmo WhatsApp ganha o CNPJ, sem duplicar */
  await L.r("cliente/salvar", { op: L.ana, nome: "Loja Bia", tel: "81977776666" });
  assert.deepEqual(await cadastroSite(L.env, L.id, { nome: "Bia", doc: "11222333000181", tel: "5581977776666" }), { ok: true });
  const d = await L.r("dados", { op: L.ana }), C = d.b.clientes;
  assert.equal(C.length, 2);
  const carla = C.find(c => c.nome === "Carla"), bia = C.find(c => c.nome === "Loja Bia");
  assert.equal(carla.doc, "52998224725"); assert.equal(carla.nasc, "1990-05-02"); assert.equal(carla.site, 1);
  assert.equal(bia.doc, "11222333000181");
  /* no PDV também não repete */
  const x = await L.r("cliente/salvar", { op: L.ana, nome: "Dup", tel: "81911112222", doc: "52998224725" });
  assert.equal(x.s, 409);
});

test("suporte da Cinevegas: entra sem PIN, age como gerente, fica oculto e só pelo painel do adm", async () => {
  const L = await loja();
  assert.equal((await pdvRota("suporte", {}, L.id, true, L.env)).s, 403, "cliente não abre como suporte");
  const s = await pdvRota("suporte", {}, L.id, true, L.env, null, true);
  assert.equal(s.s, 200); const sup = s.b.op;
  const rs = (p, b) => pdvRota(p, { op: sup, ...b }, L.id, true, L.env, null, true);
  assert.equal((await L.r("dados", { op: sup })).s, 401, "op do suporte não vale fora do painel do adm");
  assert.equal((await pdvRota("dados", { op: L.ana }, L.id, true, L.env, null, true)).s, 401, "op do cliente não vale como suporte");
  const p = await produto(L, { nome: "Camisa", preco_c: 5000, opcoes: [{ nome: "", estoque: 5 }] });
  const v = await rs("venda/finalizar", { itens: [{ opcao: p.opcoes[0].id, qtd: 1 }], desc_c: 500, pags: [{ forma: "pix", valor_c: 4500 }] });
  assert.equal(v.s, 200, v.b.message); assert.equal(v.b.venda.aut, s.b.usuario.id, "desconto sem PIN, registrado como suporte");
  assert.equal((await rs("venda/cancelar", { id: v.b.venda.id, motivo: "teste" })).s, 200, "cancela sem PIN");
  const i = await L.r("inicio", {});
  assert.ok(!i.b.usuarios.some(u => u.nome === "Suporte Cinevegas"), "não aparece na tela do PIN");
  assert.equal((await L.r("entrar", { uid: s.b.usuario.id, pin: "0000" })).s, 404);
  assert.equal((await L.r("usuario/salvar", { op: L.ana, aut: "1111", id: s.b.usuario.id, nome: "Suporte X", pin: "4321", ativo: true })).s, 403);
  assert.equal((await pdvRota("suporte", {}, L.id, true, L.env, null, true)).s, 200, "entra de novo (mesmo usuário)");
});

test("pedidos do catálogo na área do cliente: loja sem PDV, etapas, cancelar, foto e nome", async () => {
  const env = { PDV: d1(), DB: kv() };
  const dados = { categorias: [{ nome: "Gel", produtos: [{ id: "g1", nome: "Gel morango", preco: 19.9, img: "https://x/g1.jpg" }, { id: "k1", nome: "Kit noite", preco: 119.9, img: "" }] }] };
  assert.equal(await pedidoCatalogo(env, "semPdv", { itens: [{ id: "zz", n: 1 }] }, dados), null);
  await pedidoCatalogo(env, "semPdv", { nome: "Maria", itens: [{ id: "g1", n: 2, tam: "100 ml" }, { id: "k1", n: 1 }, { id: "zz", n: 3 }] }, dados);
  await pedidoCatalogo(env, "semPdv", { itens: [{ id: "k1", n: 1, v: 9990, d: "Kit noite (promo)" }] }, dados);
  let L = await pedidosCliente(env, "semPdv", dados);
  assert.equal(L.length, 2);
  const a = L.find(x => x.num === 1), b = L.find(x => x.num === 2);
  assert.equal(a.nome, "Maria"); assert.equal(a.tot_c, 2 * 1990 + 11990); assert.equal(a.itens.length, 2);
  assert.equal(a.itens[0].img, "https://x/g1.jpg"); assert.equal(a.itens[0].v, "100 ml"); assert.equal(a.etp, 0);
  assert.equal(b.nome, ""); assert.equal(b.tot_c, 9990); assert.equal(b.itens[0].d, "Kit noite (promo)");
  assert.equal((await etapaPedido(env, "semPdv", { id: a.id, etp: 1 })).b.etp, 1);
  assert.equal((await etapaPedido(env, "semPdv", { id: a.id, etp: 3 })).b.etp, 3);
  assert.equal((await etapaPedido(env, "outra", { id: a.id, etp: 1 })).s, 404);
  assert.equal((await etapaPedido(env, "semPdv", { id: b.id, cancelar: 1 })).b.etp, -1);
  assert.equal((await etapaPedido(env, "semPdv", { id: b.id, etp: 1 })).s, 400);
  L = await pedidosCliente(env, "semPdv", dados);
  assert.deepEqual(L.map(x => [x.num, x.etp]).sort(), [[1, 3], [2, -1]]);
  assert.equal((await pedidosCliente(env, "outra", dados)).length, 0);
});

test("pedido de loja com PDV aparece na área do cliente com foto; separar no cliente move no PDV", async () => {
  const L = await loja();
  const pr = await produto(L, { nome: "Body renda", preco_c: 10000, opcoes: [{ nome: "P", estoque: 5 }, { nome: "M", estoque: 5 }] });
  await L.env.PDV.prepare("UPDATE produtos SET origem='b1' WHERE id=?").bind(pr.id).run();
  const dados = { categorias: [{ produtos: [{ id: "b1", nome: "Body renda", preco: 100, img: "https://x/b1.jpg" }] }] };
  assert.equal((await novoPedido(L.env, L.id, { nome: "Ana Paula", itens: [{ id: "b1", tam: "P", n: 2 }] })).s, 200);
  let P = await pedidosCliente(L.env, L.id, dados);
  assert.equal(P.length, 1); assert.equal(P[0].itens[0].img, "https://x/b1.jpg"); assert.equal(P[0].itens[0].v, "P"); assert.equal(P[0].etp, 0);
  await etapaPedido(L.env, L.id, { id: P[0].id, etp: 2 });
  const ps = (await L.r("pedidos", { op: L.ana })).b.pedidos; assert.equal(ps[0].st, "separando");
  await etapaPedido(L.env, L.id, { id: P[0].id, cancelar: 1 });
  assert.equal((await L.r("pedidos", { op: L.ana })).b.pedidos[0].st, "recusado");
});

test("pedidos: marcar como pago, lista de pagos de qualquer data e busca pelo nome", async () => {
  const env = { PDV: d1(), DB: kv() };
  const dados = { categorias: [{ produtos: [{ id: "g1", nome: "Gel", preco: 10 }] }] };
  await pedidoCatalogo(env, "l", { nome: "Maria Souza", itens: [{ id: "g1", n: 1 }] }, dados);
  await pedidoCatalogo(env, "l", { nome: "Ana Lima", itens: [{ id: "g1", n: 2 }] }, dados);
  await pedidoCatalogo(env, "l", { nome: "maria antiga", itens: [{ id: "g1", n: 1 }] }, dados);
  env.PDV._db.prepare("UPDATE pedidos SET t=? WHERE nome='maria antiga'").run(Date.now() - 200 * 864e5);
  let L = await pedidosCliente(env, "l", dados); assert.equal(L.length, 2);
  const busca = await pedidosCliente(env, "l", dados, { q: "MARIA" });
  assert.deepEqual(busca.map(x => x.nome).sort(), ["Maria Souza", "maria antiga"]);
  assert.equal((await pedidosCliente(env, "outra", dados, { q: "maria" })).length, 0);
  const antiga = busca.find(x => x.nome == "maria antiga");
  assert.ok((await etapaPedido(env, "l", { id: antiga.id, pago: 1 })).b.pago > 0);
  assert.equal((await etapaPedido(env, "l", { id: antiga.id, cancelar: 1 })).s, 400);
  const P = await pedidosCliente(env, "l", dados, { pagos: true });
  assert.equal(P.length, 1); assert.equal(P[0].nome, "maria antiga"); assert.ok(P[0].pago > 0); assert.equal(P[0].etp, 0);
  await etapaPedido(env, "l", { id: antiga.id, pago: 0 });
  assert.equal((await pedidosCliente(env, "l", dados, { pagos: true })).length, 0);
});
