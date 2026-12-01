"""Monta o Word da proposta e limpa os dados internos do PDF e do Word.

Chamado pelo gerar.js com um job.json (dados da capa, blocos do texto,
imagens da capa e do rodapé, caminhos de saída). Não precisa ser rodado
direto.
"""
import datetime
import io
import json
import re
import sys
import zipfile

import docx
import pypdf
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Emu, Pt, RGBColor

TINTA = RGBColor(0x26, 0x27, 0x1F)
TITULO = RGBColor(0x1B, 0x1C, 0x17)
SUAVE = RGBColor(0x55, 0x56, 0x4C)
LINHA = 'E8E6DD'
FUNDO = 'F4F3EE'
A4_W, A4_H = 7560310, 10692130

job = json.load(open(sys.argv[1], encoding='utf8'))
dados, blocos = job['dados'], job['blocos']
titulo_doc = f"Proposta comercial · {dados['titulo']} · {dados['cliente']}"


def runs(par, texto, tamanho=None, cor=None, negrito=False):
    """Escreve texto com **negrito** em runs separados."""
    for i, parte in enumerate(re.split(r'\*\*(.+?)\*\*', texto)):
        if not parte:
            continue
        r = par.add_run(parte)
        r.bold = negrito or (i % 2 == 1)
        if tamanho:
            r.font.size = Pt(tamanho)
        if cor is not None:
            r.font.color.rgb = cor


def espaco(par, antes=0, depois=6, linha=1.35):
    pf = par.paragraph_format
    pf.space_before, pf.space_after, pf.line_spacing = Pt(antes), Pt(depois), linha


def sombrear(celula, cor):
    tcPr = celula._tc.get_or_add_tcPr()
    sh = OxmlElement('w:shd')
    sh.set(qn('w:val'), 'clear'); sh.set(qn('w:color'), 'auto'); sh.set(qn('w:fill'), cor)
    tcPr.append(sh)


def bordas_finas(tabela):
    tblPr = tabela._tbl.tblPr
    for velho in tblPr.findall(qn('w:tblBorders')):
        tblPr.remove(velho)
    b = OxmlElement('w:tblBorders')
    for lado in ['top', 'left', 'right', 'bottom', 'insideH', 'insideV']:
        e = OxmlElement('w:' + lado)
        fina = lado in ('bottom', 'insideH')
        e.set(qn('w:val'), 'single' if fina else 'nil')
        if fina:
            e.set(qn('w:sz'), '4'); e.set(qn('w:space'), '0'); e.set(qn('w:color'), LINHA)
        b.append(e)
    tblPr.append(b)


def tabela(doc, cabecalho, linhas, valor=False, total=False, larguras=None):
    t = doc.add_table(rows=1 + len(linhas), cols=len(cabecalho))
    t.alignment = WD_TABLE_ALIGNMENT.LEFT
    bordas_finas(t)
    for ri, linha in enumerate([cabecalho] + linhas):
        for ci, texto in enumerate(linha):
            c = t.cell(ri, ci)
            p = c.paragraphs[0]
            espaco(p, 3, 3, 1.25)
            ultima = ri == len(linhas) and total
            runs(p, texto.replace('**', '') if ultima else texto, 9.5, SUAVE if ri == 0 else TINTA, negrito=ultima)
            if valor and ci == len(linha) - 1:
                p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
            if ri == 0 or ultima:
                sombrear(c, FUNDO)
            if larguras:
                c.width = larguras[ci]
    depois = doc.add_paragraph(); espaco(depois, 0, 2)
    return t


d = docx.Document()
# Estilos base
normal = d.styles['Normal']
normal.font.name = 'Open Sans'; normal.font.size = Pt(10.5); normal.font.color.rgb = TINTA
normal.element.rPr.rFonts.set(qn('w:eastAsia'), 'Open Sans')

# Seção 1: capa de ponta a ponta
s = d.sections[0]
s.page_width, s.page_height = Emu(A4_W), Emu(A4_H)
for lado in ('left_margin', 'right_margin', 'top_margin', 'bottom_margin', 'header_distance', 'footer_distance'):
    setattr(s, lado, Emu(0))
capa = d.paragraphs[0] if d.paragraphs else d.add_paragraph()
espaco(capa, 0, 0, 1.0)
capa.add_run().add_picture(job['capa'], width=Emu(A4_W), height=Emu(A4_H - 12000))

# Seção 2: o texto
s2 = d.add_section()
s2.page_width, s2.page_height = Emu(A4_W), Emu(A4_H)
s2.left_margin = s2.right_margin = Cm(2.2)
s2.top_margin, s2.bottom_margin = Cm(2.2), Cm(2.0)
largura_util = A4_W - 2 * Cm(2.2)

primeiro = True
for b in blocos:
    tipo = b['tipo']
    if tipo == 'titulo':
        p = d.add_paragraph(); espaco(p, 0 if primeiro else 18, 6, 1.2)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(b['texto']); r.font.name = 'Lexend Exa'; r.font.color.rgb = TITULO
        r.font.size = Pt(19 if primeiro else 13.5)
        primeiro = False
    elif tipo == 'subtitulo':
        p = d.add_paragraph(); espaco(p, 8, 4); p.paragraph_format.keep_with_next = True
        runs(p, b['texto'], negrito=True)
    elif tipo == 'paragrafo':
        p = d.add_paragraph(); espaco(p); runs(p, b['texto'])
    elif tipo == 'lista':
        # Numeração escrita no texto: cada lista começa do 1, sem depender
        # da numeração automática do Word (que continuaria da lista anterior).
        for k, item in enumerate(b['itens'], 1):
            p = d.add_paragraph(); espaco(p, 0, 3)
            p.paragraph_format.left_indent = Cm(0.65); p.paragraph_format.first_line_indent = Cm(-0.45)
            p.paragraph_format.keep_together = True
            runs(p, (f'{k}.' if b['ordenada'] else '•') + '\t' + item)
            p.paragraph_format.tab_stops.add_tab_stop(Cm(0.65))
        espaco(d.paragraphs[-1], 0, 8)
    elif tipo == 'tabela':
        valor = bool(re.search('valor', b['cabecalho'][-1], re.I))
        total = bool(b['linhas']) and re.fullmatch(r'\*\*total\b[^*]*\*\*', b['linhas'][-1][0], re.I) is not None
        n = len(b['cabecalho'])
        if valor and n == 2:
            larguras = [Emu(int(largura_util * 0.74)), Emu(int(largura_util * 0.26))]
        elif valor and n == 3:
            larguras = [Emu(int(largura_util * f)) for f in (0.32, 0.44, 0.24)]
        elif n == 2:
            larguras = [Emu(int(largura_util * 0.32)), Emu(int(largura_util * 0.68))]
        else:
            larguras = None
        tabela(d, b['cabecalho'], b['linhas'], valor, total, larguras)

# Assinatura e rodapé
ass = tabela(d, ['', 'buov.ai', dados['cliente']],
             [['Nome', job['contato']['nome'], ''], ['Data', '', ''], ['Assinatura', '', '']],
             larguras=[Emu(int(largura_util * 0.22)), Emu(int(largura_util * 0.39)), Emu(int(largura_util * 0.39))])
# Assinatura e rodapé sempre juntos na mesma página.
for row in ass.rows:
    row.height = Pt(22)
    tr = row._tr.get_or_add_trPr(); cs = OxmlElement('w:cantSplit'); tr.append(cs)
    for c in row.cells:
        for par in c.paragraphs:
            par.paragraph_format.keep_with_next = True
for par in d.paragraphs[-4:]:
    par.paragraph_format.keep_with_next = True
rod = d.add_paragraph(); espaco(rod, 14, 0)
rod.add_run().add_picture(job['rodape'], width=Emu(int(largura_util)))

# Dados internos: autoria da Lorena, sem rastros da ferramenta
cp = d.core_properties
cp.title = titulo_doc; cp.author = 'Lorena Cardoso'; cp.last_modified_by = 'Lorena Cardoso'
cp.comments = ''; cp.subject = 'Proposta comercial'; cp.keywords = ''; cp.revision = 1
agora = datetime.datetime.now().replace(microsecond=0)
cp.created = cp.modified = agora

buf = io.BytesIO(); d.save(buf); buf.seek(0)
APP = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
       '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" '
       'xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">'
       '<Template>Normal.dotm</Template><TotalTime>0</TotalTime><Application>Microsoft Office Word</Application>'
       '<DocSecurity>0</DocSecurity><Company>buov.ai</Company><AppVersion>16.0000</AppVersion></Properties>')
with zipfile.ZipFile(buf) as zin, zipfile.ZipFile(job['docx'], 'w', zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        dado = zin.read(item.filename)
        if item.filename == 'docProps/app.xml':
            dado = APP.encode()
        zout.writestr(item.filename, dado)

r = pypdf.PdfReader(job['pdfBruto']); w = pypdf.PdfWriter()
for pg in r.pages:
    w.add_page(pg)
w.add_metadata({'/Title': titulo_doc, '/Author': 'Lorena Cardoso', '/Subject': 'Proposta comercial',
                '/Creator': 'buov.ai', '/Producer': 'buov.ai'})
with open(job['pdf'], 'wb') as f:
    w.write(f)
