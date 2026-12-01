// Gerador de propostas comerciais da buov.ai.
//
// Uso:  node propostas/gerador/gerar.js caminho/da/proposta.md [pasta-de-saida]
//
// Lê um arquivo .md (cabeçalho com os dados da capa + texto da proposta) e
// gera, na pasta de saída, o PDF e o Word no padrão visual da buov.ai:
// capa em degradê de ponta a ponta, títulos em Lexend Exa, texto em Open Sans,
// tabelas com linhas finas, bloco de assinatura e rodapé com foto e contato.
// Os dois arquivos saem com autoria "Lorena Cardoso" nos dados internos.
//
// Requisitos: Node com Playwright (já é devDependency do repositório) e
// Python 3 com python-docx e pypdf (pip install python-docx pypdf).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const RAIZ = path.resolve(__dirname, '..', '..');
const ASSETS = path.join(RAIZ, 'assets', 'img');
const CONTATO = {
  nome: 'Lorena Cardoso',
  linha: 'buov.ai · sites, aplicativos e automações',
  telefone: '(79) 9 9828-9485',
  email: 'contatobuovai@gmail.com',
  site: 'buovai.com.br',
  foto: path.join(ASSETS, 'lorena-cardoso-footer.jpg'),
  logo: path.join(ASSETS, 'logo-wordmark-light.svg'),
};
const FONTES = '<link href="https://fonts.googleapis.com/css2?family=Lexend+Exa:wght@300;400&family=Open+Sans:wght@400;600;700&display=swap" rel="stylesheet">';

// ---------- Leitura do .md ----------
function lerProposta(arquivo) {
  const bruto = fs.readFileSync(arquivo, 'utf8').replace(/\r\n/g, '\n');
  const m = bruto.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error('O arquivo precisa começar com o cabeçalho entre linhas ---');
  const dados = {};
  m[1].split('\n').forEach(l => { const i = l.indexOf(':'); if (i > 0) dados[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
  for (const campo of ['cliente', 'titulo', 'numero', 'data']) if (!dados[campo]) throw new Error('Falta o campo "' + campo + '" no cabeçalho');
  return { dados, blocos: parseMarkdown(m[2]) };
}

// Markdown simples: ## título, parágrafo, **negrito**, listas (- e 1.),
// tabelas com | e a linha |---|. Linha "**Algo**" sozinha vira subtítulo.
function parseMarkdown(texto) {
  const linhas = texto.split('\n');
  const blocos = [];
  let i = 0;
  while (i < linhas.length) {
    const l = linhas[i];
    if (!l.trim()) { i++; continue; }
    if (/^#{1,3}\s/.test(l)) { blocos.push({ tipo: 'titulo', texto: l.replace(/^#+\s*/, '') }); i++; continue; }
    if (/^\s*\|/.test(l)) {
      const linhasTabela = [];
      while (i < linhas.length && /^\s*\|/.test(linhas[i])) { linhasTabela.push(linhas[i]); i++; }
      const celulas = linhasTabela.filter(t => !/^\s*\|[\s:|-]+\|\s*$/.test(t)).map(t => t.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
      blocos.push({ tipo: 'tabela', cabecalho: celulas[0], linhas: celulas.slice(1) });
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s/.test(l)) {
      const ordenada = /^\s*\d+\./.test(l);
      const itens = [];
      while (i < linhas.length && /^\s*([-*]|\d+\.)\s/.test(linhas[i])) { itens.push(linhas[i].replace(/^\s*([-*]|\d+\.)\s+/, '')); i++; }
      blocos.push({ tipo: 'lista', ordenada, itens });
      continue;
    }
    const par = [];
    while (i < linhas.length && linhas[i].trim() && !/^(#{1,3}\s|\s*\||\s*([-*]|\d+\.)\s)/.test(linhas[i])) { par.push(linhas[i].trim()); i++; }
    const t = par.join(' ');
    if (/^\*\*[^*]+\*\*$/.test(t)) blocos.push({ tipo: 'subtitulo', texto: t.slice(2, -2) });
    else blocos.push({ tipo: 'paragrafo', texto: t });
  }
  return blocos;
}

// ---------- HTML ----------
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const fileUrl = p => 'file://' + p;

function htmlCapa(d) {
  return `<div class="capa">
  <img class="capa-logo" src="${fileUrl(CONTATO.logo)}">
  <div class="capa-t"><small>Proposta comercial</small><h1>${esc(d.titulo)}<br>${esc(d.cliente)}</h1></div>
  <div class="capa-m"><span>Nº ${esc(d.numero)} · ${esc(d.data)}</span><span>${esc(CONTATO.nome)}</span></div>
</div>`;
}
function htmlRodape() {
  return `<div class="rodape"><div class="rod-l"><img src="${fileUrl(CONTATO.foto)}"><div><div class="rod-n">${esc(CONTATO.nome)}</div><div class="rod-s">${esc(CONTATO.linha)}</div></div></div>
  <div class="rod-r">${esc(CONTATO.telefone)}<br>${esc(CONTATO.email)}<br>${esc(CONTATO.site)}</div></div>`;
}
const CSS_CAPA = `.capa{width:210mm;height:297mm;box-sizing:border-box;position:relative;overflow:hidden;break-after:page;page:capa;
  background:linear-gradient(118deg,#1f4905 0%,#3f5204 14%,#457528 38%,#779e68 62%,#79ae4c 82%,#c6e57c 100%);color:#fffceb;font-family:'Lexend Exa',sans-serif;
  -webkit-print-color-adjust:exact;print-color-adjust:exact}
.capa-logo{position:absolute;left:19mm;top:19mm;height:11.6mm}
.capa-t{position:absolute;left:19mm;right:19mm;bottom:40mm}
.capa-t small{display:block;font-size:10pt;letter-spacing:.06em;opacity:.8;margin-bottom:6mm}
.capa h1{margin:0;font-weight:300;font-size:37.5pt;line-height:1.14;letter-spacing:-.03em}
.capa-m{position:absolute;left:19mm;right:19mm;bottom:19mm;font-size:9pt;opacity:.75;display:flex;justify-content:space-between}`;
const CSS_RODAPE = `.rodape{display:flex;justify-content:space-between;align-items:center;border-top:1px solid #e4e2d8;padding-top:14pt;margin-top:26pt;font-family:'Lexend Exa',sans-serif;color:#1b1c17;break-inside:avoid}
.rod-l{display:flex;align-items:center;gap:12pt}.rod-l img{width:40pt;height:40pt;border-radius:50%;object-fit:cover;object-position:50% 30%}
.rod-n{font-weight:400;font-size:11pt;letter-spacing:-.02em}.rod-s{font-weight:300;font-size:8.5pt;color:#6b6b60;margin-top:3pt}
.rod-r{text-align:right;font-weight:300;font-size:8.5pt;line-height:1.8;color:#45463e}`;

function htmlProposta(d, blocos) {
  const corpo = [];
  let primeiro = true;
  // A última seção (Para aprovar) fica na mesma página da assinatura.
  const ultimaSecao = blocos.map(b => b.tipo).lastIndexOf('titulo');
  for (const [idx, b] of blocos.entries()) {
    if (idx === ultimaSecao && idx > 0) corpo.push('<div class="fim">');
    if (b.tipo === 'titulo') { corpo.push(primeiro ? `<h1>${inline(b.texto)}</h1>` : `<h2>${inline(b.texto)}</h2>`); primeiro = false; }
    else if (b.tipo === 'subtitulo') corpo.push(`<p class="rot">${inline(b.texto)}</p>`);
    else if (b.tipo === 'paragrafo') corpo.push(`<p>${inline(b.texto)}</p>`);
    else if (b.tipo === 'lista') corpo.push(`<${b.ordenada ? 'ol' : 'ul'}>${b.itens.map(t => `<li>${inline(t)}</li>`).join('')}</${b.ordenada ? 'ol' : 'ul'}>`);
    else if (b.tipo === 'tabela') {
      const total = b.linhas.length && /^\*\*total\b[^*]*\*\*$/i.test(b.linhas[b.linhas.length - 1][0]);
      const valor = /valor/i.test(b.cabecalho[b.cabecalho.length - 1] || '');
      // Tabela curta não se divide; a longa repete o cabeçalho na página seguinte.
      const curta = b.linhas.length <= 6;
      corpo.push(`<table class="${valor ? 'val' : ''}${curta ? ' inteira' : ''}"><thead><tr>${b.cabecalho.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead>${b.linhas.map((r, k) => `<tr class="${total && k === b.linhas.length - 1 ? 'total' : ''}">${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</table>`);
    }
  }
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Proposta comercial · ${esc(d.titulo)} · ${esc(d.cliente)}</title>${FONTES}
<style>
@page{size:A4;margin:22mm 22mm 20mm}@page capa{margin:0}
html,body{margin:0}body{font:10.5pt/1.6 'Open Sans',sans-serif;color:#26271f}
${CSS_CAPA}
h1{font:300 19pt/1.3 'Lexend Exa',sans-serif;letter-spacing:-.02em;margin:0 0 10pt;color:#1b1c17}
h2{font:400 13.5pt/1.3 'Lexend Exa',sans-serif;letter-spacing:-.02em;margin:24pt 0 8pt;color:#1b1c17;break-after:avoid}
p{margin:0 0 9pt}b{font-weight:700}
table{width:100%;border-collapse:collapse;margin:6pt 0 12pt;font-size:9.5pt}tr{break-inside:avoid}table.inteira{break-inside:avoid}thead{display:table-header-group}
th{text-align:left;font-weight:600;color:#55564c;background:#f4f3ee;padding:6pt 9pt;border-bottom:1px solid #dddbd0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
td{padding:7pt 9pt;border-bottom:1px solid #e8e6dd;vertical-align:top}
td:first-child{padding-right:16pt;width:32%}
.val td:last-child,.val th:last-child{text-align:right;white-space:nowrap;width:1%}
.val td:first-child{width:auto}
.total td{font-weight:700;border-bottom:0;background:#f4f3ee;-webkit-print-color-adjust:exact;print-color-adjust:exact}
ul,ol{margin:0 0 10pt;padding-left:18pt}li{margin:0 0 3pt;break-inside:avoid}ol{break-inside:avoid}
.rot{font-weight:700;margin:12pt 0 5pt;break-after:avoid}
.fim{break-inside:avoid}
.ass td{height:20pt}.ass td:first-child{color:#55564c;width:22%}.ass th{background:none}
${CSS_RODAPE}
</style></head><body>
${htmlCapa(d)}
${corpo.join('\n')}
${ultimaSecao > 0 ? '' : '<div class="fim">'}
<table class="ass"><tr><th></th><th>buov.ai</th><th>${esc(d.cliente)}</th></tr>
<tr><td>Nome</td><td>${esc(CONTATO.nome)}</td><td></td></tr><tr><td>Data</td><td></td><td></td></tr><tr><td>Assinatura</td><td></td><td></td></tr></table>
${htmlRodape()}
</div>
</body></html>`;
}

// Peças em imagem para o Word: capa (página inteira) e rodapé.
function htmlPeca(conteudo, css, largura, altura) {
  return `<!doctype html><html><head><meta charset="utf-8">${FONTES}<style>html,body{margin:0;background:#fff}
  ${css}.capa{width:${largura}px;height:${altura}px}.rodape{width:${largura}px;margin:0;box-sizing:border-box;padding:16px 4px 6px}</style></head><body>${conteudo}</body></html>`;
}

async function main() {
  const entrada = process.argv[2];
  if (!entrada) { console.error('Uso: node propostas/gerador/gerar.js proposta.md [pasta-de-saida]'); process.exit(1); }
  const saida = path.resolve(process.argv[3] || path.join(path.dirname(entrada), 'saida'));
  fs.mkdirSync(saida, { recursive: true });
  const { dados, blocos } = lerProposta(entrada);
  const nomeBase = `Proposta ${dados.titulo} ${dados.cliente}`;
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'proposta-'));

  const b = await chromium.launch();
  // PDF
  const htmlPath = path.join(tmp, 'proposta.html');
  fs.writeFileSync(htmlPath, htmlProposta(dados, blocos));
  const p = await b.newPage();
  await p.goto(fileUrl(htmlPath), { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  const pdfBruto = path.join(tmp, 'bruto.pdf');
  await p.pdf({ path: pdfBruto, format: 'A4', printBackground: true, preferCSSPageSize: true });
  // Capa e rodapé em imagem (para o Word)
  const capaHtml = path.join(tmp, 'capa.html');
  fs.writeFileSync(capaHtml, htmlPeca(htmlCapa(dados), CSS_CAPA.replace(/210mm/g, '794px').replace(/297mm/g, '1123px'), 794, 1123));
  const pc = await b.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 2.5 });
  await pc.goto(fileUrl(capaHtml), { waitUntil: 'networkidle' }); await pc.evaluate(() => document.fonts.ready);
  await (await pc.$('.capa')).screenshot({ path: path.join(tmp, 'capa.png') });
  const rodHtml = path.join(tmp, 'rodape.html');
  fs.writeFileSync(rodHtml, htmlPeca(htmlRodape(), CSS_RODAPE, 800, 0));
  const pr = await b.newPage({ viewport: { width: 800, height: 200 }, deviceScaleFactor: 2 });
  await pr.goto(fileUrl(rodHtml), { waitUntil: 'networkidle' }); await pr.evaluate(() => document.fonts.ready);
  await (await pr.$('.rodape')).screenshot({ path: path.join(tmp, 'rodape.png') });
  await b.close();

  // Word + limpeza dos dados internos dos dois arquivos
  const job = { dados, blocos, contato: { nome: CONTATO.nome }, capa: path.join(tmp, 'capa.png'), rodape: path.join(tmp, 'rodape.png'),
    pdfBruto, pdf: path.join(saida, nomeBase + '.pdf'), docx: path.join(saida, nomeBase + '.docx') };
  const jobPath = path.join(tmp, 'job.json');
  fs.writeFileSync(jobPath, JSON.stringify(job));
  execFileSync('python3', ['-I', path.join(__dirname, 'montar_word.py'), jobPath], { stdio: 'inherit' });
  console.log('Pronto:\n  ' + job.pdf + '\n  ' + job.docx);
}

main().catch(e => { console.error(e.message || e); process.exit(1); });
