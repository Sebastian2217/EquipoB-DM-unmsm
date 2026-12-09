"""Genera el informe TG15 en DOCX y PDF a partir de docs/informe/T15-informe.md.

- DOCX: usa la carátula y los estilos del informe de la Semana 14 (mismo curso).
- PDF: se compone con ReportLab y las mismas fuentes Arial del sistema.
- Las cifras no se escriben aquí: el Markdown es la fuente y cita cada JSON.

Uso: python tools/informe/generar_t15.py
"""

from __future__ import annotations

import re
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
INFORME = BASE / "docs" / "informe"
MD = INFORME / "T15-informe.md"
FIG = INFORME / "figuras"
LOGO = FIG / "logo_unmsm.png"
PLANTILLA = INFORME / "plantilla.docx"
DOCX = INFORME / "TG15_GrupoB_Informe.docx"
PDF = INFORME / "TG15_GrupoB_Informe.pdf"
FECHA = "8 de diciembre de 2026"

# ───────────────────────── Lectura del Markdown ─────────────────────────

def inline_tokens(texto: str):
    """Divide **negrita**, *cursiva* y `código` en tokens (tipo, texto)."""
    patron = re.compile(r"(\*\*.+?\*\*|`[^`]+`|\*[^*]+?\*)")
    salida = []
    for parte in patron.split(texto):
        if not parte:
            continue
        if parte.startswith("**") and parte.endswith("**"):
            salida.append(("b", parte[2:-2]))
        elif parte.startswith("`") and parte.endswith("`"):
            salida.append(("c", parte[1:-1]))
        elif parte.startswith("*") and parte.endswith("*"):
            salida.append(("i", parte[1:-1]))
        else:
            salida.append(("t", parte))
    return salida


def es_inicio_bloque(linea: str) -> bool:
    return bool(
        re.match(r"^(#{1,3})\s+", linea)
        or linea.startswith("|")
        or linea.startswith("- ")
        or linea.startswith("> ")
        or re.match(r"^\d+\.\s+", linea)
        or linea.startswith("![")
        or linea.startswith("```")
        or linea.strip() == "---"
    )


def leer_markdown():
    lineas = MD.read_text(encoding="utf-8").splitlines()
    bloques = []
    i = 0
    while i < len(lineas):
        linea = lineas[i]
        s = linea.strip()
        if not s:
            i += 1
            continue
        if s == "---":
            bloques.append(("hr", None))
            i += 1
            continue
        m = re.match(r"^(#{1,3})\s+(.*)$", s)
        if m:
            bloques.append(("h" + str(len(m.group(1))), m.group(2).strip()))
            i += 1
            continue
        if s.startswith("```"):
            i += 1
            codigo = []
            while i < len(lineas) and not lineas[i].strip().startswith("```"):
                codigo.append(lineas[i])
                i += 1
            i += 1
            bloques.append(("code", codigo))
            continue
        if s.startswith("!["):
            m = re.match(r"!\[(.*?)\]\((.*?)\)", s)
            if m:
                bloques.append(("img", (m.group(2), m.group(1))))
            i += 1
            continue
        if s.startswith("|"):
            filas = []
            while i < len(lineas) and lineas[i].strip().startswith("|"):
                filas.append(lineas[i].strip())
                i += 1
            if len(filas) >= 2 and re.match(r"^\|?\s*:?-{3,}", filas[1]):
                def celdas(f):
                    return [c.strip() for c in f.strip().strip("|").split("|")]
                cab = celdas(filas[0])
                alin = []
                for c in celdas(filas[1]):
                    c = c.strip()
                    alin.append("r" if c.endswith(":") else "c" if c.startswith(":") and c.endswith(":") else "l")
                cuerpo = [celdas(f) for f in filas[2:]]
                bloques.append(("tabla", {"cab": cab, "filas": cuerpo, "alin": alin}))
            continue
        if s.startswith("- "):
            items = []
            while i < len(lineas):
                t = lineas[i].strip()
                if not t.startswith("- "):
                    break
                items.append(t[2:].strip())
                i += 1
                # continuación indentada de la viñeta
                while i < len(lineas) and lineas[i].startswith("  ") and lineas[i].strip() and not es_inicio_bloque(lineas[i].strip()):
                    items[-1] += " " + lineas[i].strip()
                    i += 1
            bloques.append(("ul", items))
            continue
        if re.match(r"^\d+\.\s+", s):
            items = []
            while i < len(lineas):
                t = lineas[i].strip()
                m2 = re.match(r"^\d+\.\s+(.*)$", t)
                if not m2:
                    break
                items.append(m2.group(1).strip())
                i += 1
                while i < len(lineas) and lineas[i].startswith("   ") and lineas[i].strip() and not es_inicio_bloque(lineas[i].strip()):
                    items[-1] += " " + lineas[i].strip()
                    i += 1
            bloques.append(("ol", items))
            continue
        if s.startswith("> "):
            parrafo = []
            while i < len(lineas) and lineas[i].strip().startswith(">"):
                parrafo.append(lineas[i].strip()[1:].strip())
                i += 1
            bloques.append(("quote", " ".join(parrafo)))
            continue
        # párrafo: unir líneas hasta una línea en blanco o un bloque
        parrafo = [s]
        i += 1
        while i < len(lineas):
            t = lineas[i].strip()
            if not t or es_inicio_bloque(t):
                break
            parrafo.append(t)
            i += 1
        texto = " ".join(parrafo)
        if re.match(r"^\*\*Figura\s+\d+", texto):
            bloques.append(("caption", texto))
        else:
            bloques.append(("p", texto))
    return bloques


# ───────────────────────── DOCX ─────────────────────────

def generar_docx(bloques):
    import docx
    from docx.enum.table import WD_TABLE_ALIGNMENT
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    from docx.shared import Cm, Pt, RGBColor

    doc = docx.Document(str(PLANTILLA))
    body = doc.element.body

    # Conservar solo la carátula (todo lo que sigue a «Contenido» se elimina).
    inicio = None
    for p in doc.paragraphs:
        if p.text.strip() == "Contenido":
            inicio = p._p
            break
    if inicio is None:
        raise SystemExit("No se encontró «Contenido» en la plantilla")
    borrando = False
    for hijo in list(body):
        if hijo is inicio:
            borrando = True
        if borrando:
            if hijo.tag == qn("w:sectPr"):
                continue
            body.remove(hijo)

    # Subtítulo de la carátula.
    sub = doc.paragraphs[4]
    if len(sub.runs) >= 3:
        sub.runs[2].text = "TG15 · Sistema Web Integrado Investing AI"
        nuevo = sub.add_run("\nInforme del trabajo grupal — " + FECHA)
        nuevo.italic = True
        nuevo.font.name = "Times New Roman"
        nuevo.font.size = Pt(12)

    # El escudo de la plantilla viene a 6,3 cm; se ajusta a 4,6 cm (tamaño de la
    # carátula de referencia del curso) para que DOCX y PDF coincidan.
    for anchor in doc.element.body.iter(qn("wp:anchor")):
        lado = 1656000  # 4,6 cm en EMU
        for etiqueta in ("wp:extent", "a:ext"):
            for nodo in anchor.iter(qn(etiqueta)):
                nodo.set("cx", str(lado))
                nodo.set("cy", str(lado))
        break

    # Estilo del cuerpo.
    normal = doc.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(11)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.15

    def run_con_formato(p, texto, negrita=False, cursiva=False, codigo=False, tam=11, color=None):
        for tipo, trozo in inline_tokens(texto):
            r = p.add_run(trozo)
            r.font.name = "Consolas" if (codigo or tipo == "c") else "Times New Roman"
            r.font.size = Pt(tam)
            r.bold = negrita or tipo == "b"
            r.italic = cursiva or tipo == "i"
            if color:
                r.font.color.rgb = color
        return p

    def parrafo(texto, estilo=None, alineacion=None, tam=11, negrita=False, cursiva=False,
                color=None, antes=0, despues=6, sangria=None):
        p = doc.add_paragraph(style=estilo) if estilo else doc.add_paragraph()
        if alineacion is not None:
            p.alignment = alineacion
        p.paragraph_format.space_before = Pt(antes)
        p.paragraph_format.space_after = Pt(despues)
        if sangria is not None:
            p.paragraph_format.left_indent = Cm(sangria)
            p.paragraph_format.first_line_indent = Cm(-0.4)
        run_con_formato(p, texto, negrita=negrita, cursiva=cursiva, tam=tam, color=color)
        return p

    # La carátula ocupa su propia página, como en el PDF.
    doc.add_page_break()

    # Contenido estático (sin números de página para no depender de Word).
    parrafo("Contenido", tam=15, negrita=True, color=RGBColor(0x77, 0x1A, 0x23), despues=8)
    for tipo, dato in bloques:
        if tipo == "h2":
            p = parrafo(dato, tam=10.5, despues=2)
            p.paragraph_format.left_indent = Cm(0.4)
    doc.add_page_break()

    for tipo, dato in bloques:
        if tipo == "h1":
            if not dato.startswith("TG15"):
                p = doc.add_paragraph(style="Heading 1")
                p.paragraph_format.space_before = Pt(14)
                p.paragraph_format.space_after = Pt(6)
                r = p.add_run(dato)
                r.font.name = "Times New Roman"
                r.font.size = Pt(15)
                r.bold = True
                r.font.color.rgb = RGBColor(0x77, 0x1A, 0x23)
        elif tipo == "h2":
            p = doc.add_paragraph(style="Heading 1")
            p.paragraph_format.space_before = Pt(14)
            p.paragraph_format.space_after = Pt(6)
            r = p.add_run(dato)
            r.font.name = "Times New Roman"
            r.font.size = Pt(15)
            r.bold = True
            r.font.color.rgb = RGBColor(0x77, 0x1A, 0x23)
        elif tipo == "h3":
            p = doc.add_paragraph(style="Heading 2")
            p.paragraph_format.space_before = Pt(10)
            p.paragraph_format.space_after = Pt(4)
            r = p.add_run(dato)
            r.font.name = "Times New Roman"
            r.font.size = Pt(12.5)
            r.bold = True
            r.font.color.rgb = RGBColor(0x22, 0x22, 0x22)
        elif tipo == "p":
            parrafo(dato, alineacion=WD_ALIGN_PARAGRAPH.JUSTIFY)
        elif tipo == "quote":
            p = parrafo(dato, alineacion=WD_ALIGN_PARAGRAPH.JUSTIFY, tam=10, cursiva=True,
                        color=RGBColor(0x55, 0x55, 0x55), antes=4, despues=8)
            p.paragraph_format.left_indent = Cm(0.8)
            p.paragraph_format.right_indent = Cm(0.8)
        elif tipo == "ul":
            for item in dato:
                parrafo("• " + item, alineacion=WD_ALIGN_PARAGRAPH.JUSTIFY, sangria=0.7, despues=2)
        elif tipo == "ol":
            for n, item in enumerate(dato, 1):
                parrafo(f"{n}. " + item, alineacion=WD_ALIGN_PARAGRAPH.JUSTIFY, sangria=0.8, despues=2)
        elif tipo == "caption":
            parrafo(dato, alineacion=WD_ALIGN_PARAGRAPH.CENTER, tam=9, cursiva=True,
                    color=RGBColor(0x44, 0x44, 0x44), antes=2, despues=10)
        elif tipo == "code":
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Cm(0.6)
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.space_after = Pt(6)
            for k, linea in enumerate(dato):
                r = p.add_run(linea)
                r.font.name = "Consolas"
                r.font.size = Pt(8.5)
                if k < len(dato) - 1:
                    r.add_break()
        elif tipo == "img":
            rel, alt = dato
            ruta = (INFORME / rel).resolve()
            if not ruta.exists():
                parrafo(f"[Falta la figura {rel}]", tam=9, cursiva=True)
                continue
            from PIL import Image
            w, h = Image.open(ruta).size
            ancho = Cm(16.2)
            alto = Cm(16.2 * h / w)
            if alto > Cm(15.2):
                alto = Cm(15.2)
                ancho = Cm(15.2 * w / h)
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(4)
            p.paragraph_format.space_after = Pt(2)
            p.add_run().add_picture(str(ruta), width=ancho, height=alto)
        elif tipo == "tabla":
            cab, filas, alin = dato["cab"], dato["filas"], dato["alin"]
            ncol = len(cab)
            tabla = doc.add_table(rows=1 + len(filas), cols=ncol)
            tabla.alignment = WD_TABLE_ALIGNMENT.CENTER
            tabla.autofit = False
            ancho_total = 16.4
            anchos = []
            for j in range(ncol):
                anchos.append(5.0 if j == 0 else (16.4 - 5.0) / max(1, ncol - 1))
            escala = ancho_total / sum(anchos)
            anchos = [a * escala for a in anchos]

            tblPr = tabla._tbl.tblPr
            bordes = OxmlElement("w:tblBorders")
            for borde in ("top", "left", "bottom", "right", "insideH", "insideV"):
                el = OxmlElement(f"w:{borde}")
                el.set(qn("w:val"), "single")
                el.set(qn("w:sz"), "4")
                el.set(qn("w:space"), "0")
                el.set(qn("w:color"), "BFBFBF")
                bordes.append(el)
            tblPr.append(bordes)

            for j, texto in enumerate(cab):
                celda = tabla.cell(0, j)
                celda.width = Cm(anchos[j])
                celda.text = ""
                p = celda.paragraphs[0]
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                r = p.add_run(texto)
                r.bold = True
                r.font.size = Pt(8.5)
                r.font.name = "Times New Roman"
                r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
                tcPr = celda._tc.get_or_add_tcPr()
                shd = OxmlElement("w:shd")
                shd.set(qn("w:val"), "clear")
                shd.set(qn("w:color"), "auto")
                shd.set(qn("w:fill"), "771A23")
                tcPr.append(shd)
            trPr = tabla.rows[0]._tr.get_or_add_trPr()
            trPr.append(OxmlElement("w:tblHeader"))

            for i, fila in enumerate(filas, 1):
                for j in range(ncol):
                    celda = tabla.cell(i, j)
                    celda.width = Cm(anchos[j])
                    celda.text = ""
                    p = celda.paragraphs[0]
                    p.alignment = {"r": WD_ALIGN_PARAGRAPH.RIGHT, "c": WD_ALIGN_PARAGRAPH.CENTER}.get(alin[j], WD_ALIGN_PARAGRAPH.LEFT)
                    texto = fila[j] if j < len(fila) else ""
                    for tipo_t, trozo in inline_tokens(texto):
                        r = p.add_run(trozo)
                        r.font.size = Pt(7.3) if tipo_t == "c" else Pt(8.5)
                        r.font.name = "Consolas" if tipo_t == "c" else "Times New Roman"
                        r.bold = tipo_t == "b"
                        r.italic = tipo_t == "i"
                    if i % 2 == 0:
                        tcPr = celda._tc.get_or_add_tcPr()
                        shd = OxmlElement("w:shd")
                        shd.set(qn("w:val"), "clear")
                        shd.set(qn("w:color"), "auto")
                        shd.set(qn("w:fill"), "F6F1F1")
                        tcPr.append(shd)
            doc.add_paragraph().paragraph_format.space_after = Pt(2)
        elif tipo == "hr":
            pass

    doc.save(str(DOCX))
    print("DOCX:", DOCX)


# ───────────────────────── PDF ─────────────────────────

def generar_pdf(bloques):
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT, TA_RIGHT
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import cm
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.platypus import (BaseDocTemplate, CondPageBreak, Frame, Image, KeepTogether,
                                    LongTable, PageBreak, PageTemplate, Paragraph, Preformatted,
                                    Spacer, TableStyle)
    from PIL import Image as PILImage
    import docx

    # Fuentes Arial del sistema; si no existen, Helvetica.
    fuentes = {
        "Arial": r"C:\Windows\Fonts\arial.ttf",
        "Arial-Bold": r"C:\Windows\Fonts\arialbd.ttf",
        "Arial-Italic": r"C:\Windows\Fonts\ariali.ttf",
        "Arial-BoldItalic": r"C:\Windows\Fonts\arialbi.ttf",
    }
    try:
        for nombre, ruta in fuentes.items():
            pdfmetrics.registerFont(TTFont(nombre, ruta))
        pdfmetrics.registerFontFamily("Arial", normal="Arial", bold="Arial-Bold",
                                      italic="Arial-Italic", boldItalic="Arial-BoldItalic")
        familia = "Arial"
    except Exception:
        familia = "Helvetica"

    granate = colors.HexColor("#771A23")
    gris = colors.HexColor("#555555")
    claro = colors.HexColor("#F6F1F1")

    hoja = getSampleStyleSheet()
    est = {
        "cuerpo": ParagraphStyle("cuerpo", parent=hoja["BodyText"], fontName=familia, fontSize=10.2,
                                 leading=14.2, alignment=TA_LEFT, spaceAfter=5),
        "h1": ParagraphStyle("h1", parent=hoja["Heading1"], fontName=familia + "-Bold" if familia == "Arial" else "Helvetica-Bold",
                             fontSize=15, leading=18, textColor=granate, spaceBefore=12, spaceAfter=5, keepWithNext=True),
        "h2": ParagraphStyle("h2", parent=hoja["Heading2"], fontName=familia + "-Bold" if familia == "Arial" else "Helvetica-Bold",
                             fontSize=12, leading=15, textColor=colors.HexColor("#222222"), spaceBefore=9, spaceAfter=3, keepWithNext=True),
        "h3": ParagraphStyle("h3", parent=hoja["Heading3"], fontName=familia + "-BoldItalic" if familia == "Arial" else "Helvetica-BoldOblique",
                             fontSize=10.8, leading=13, spaceBefore=7, spaceAfter=2, keepWithNext=True),
        "caption": ParagraphStyle("caption", parent=hoja["BodyText"], fontName=familia + "-Italic" if familia == "Arial" else "Helvetica-Oblique",
                                  fontSize=8.2, leading=10.5, alignment=TA_CENTER, textColor=gris, spaceBefore=2, spaceAfter=9),
        "quote": ParagraphStyle("quote", parent=hoja["BodyText"], fontName=familia + "-Italic" if familia == "Arial" else "Helvetica-Oblique",
                                fontSize=9.2, leading=12.5, alignment=TA_LEFT, leftIndent=0.8 * cm, rightIndent=0.8 * cm,
                                textColor=gris, spaceBefore=3, spaceAfter=7),
        "vineta": ParagraphStyle("vineta", parent=hoja["BodyText"], fontName=familia, fontSize=10.2, leading=14,
                                 alignment=TA_LEFT, leftIndent=0.75 * cm, bulletIndent=0.15 * cm, spaceAfter=2),
        "celda": ParagraphStyle("celda", parent=hoja["BodyText"], fontName=familia, fontSize=8.1, leading=10.2, alignment=TA_LEFT),
        "celda_c": ParagraphStyle("celda_c", parent=hoja["BodyText"], fontName=familia, fontSize=8.1, leading=10.2, alignment=TA_CENTER),
        "celda_r": ParagraphStyle("celda_r", parent=hoja["BodyText"], fontName=familia, fontSize=8.1, leading=10.2, alignment=TA_RIGHT),
        "cab": ParagraphStyle("cab", parent=hoja["BodyText"], fontName=familia + "-Bold" if familia == "Arial" else "Helvetica-Bold",
                              fontSize=8.2, leading=10.2, alignment=TA_CENTER, textColor=colors.white),
        "codigo": ParagraphStyle("codigo", parent=hoja["BodyText"], fontName="Courier", fontSize=8.2,
                                 leading=10.6, alignment=TA_LEFT, leftIndent=0.5 * cm, spaceBefore=3,
                                 spaceAfter=7, backColor=colors.HexColor("#F5F5F5"),
                                 borderColor=colors.HexColor("#DDDDDD"), borderWidth=0.4,
                                 borderPadding=4),
    }

    def xml(texto: str) -> str:
        partes = []
        for tipo, trozo in inline_tokens(texto):
            t = trozo.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            if tipo == "b":
                partes.append(f"<b>{t}</b>")
            elif tipo == "i":
                partes.append(f"<i>{t}</i>")
            elif tipo == "c":
                partes.append(f'<font name="Courier">{t}</font>')
            else:
                partes.append(t)
        return "".join(partes)

    # Carátula: se toman curso, docente e integrantes de la plantilla DOCX.
    curso = "Minería de Datos (FISI80, UNMSM)"
    docente = "Prof. Mg. Ing. Ernesto D. Cancho-Rodríguez, MBA (GWU)"
    integrantes = []
    try:
        d = docx.Document(str(PLANTILLA))
        for p in d.paragraphs[:22]:
            t = p.text.strip()
            if t.startswith("Minería"):
                curso = t
            if t.startswith("Prof. Mg. Ing."):
                docente = t
        dentro = False
        for p in d.paragraphs[:22]:
            t = p.text.strip()
            if t.startswith("Integrantes"):
                dentro = True
                continue
            if dentro and t == "Contenido":
                break
            if dentro and t:
                integrantes.append(t)
    except Exception:
        pass
    if not integrantes:
        integrantes = ["Espinoza Carlos, Diego Sebastian", "Huancas Sánchez, Edgar Fernando", "Limachi Sarmiento, Jose Luis", "Lopez Salinas, Leonardo Miguel", "Moreno Zevallos, Eva Lucia", "Munayco Sirlopu, Ronald Alfredo", "Munayco Vivanco, Renzo Alexander", "Ramos Sifuentes, Marcelo Alfonso", "Sandoval Falcon, David Brian", "Victoria Escudero, Raul Antonio", "Rojas Huamaní, Percy Ares"]

    def pie(canvas, doc_):
        canvas.saveState()
        canvas.setFont(familia, 7.5)
        canvas.setFillColor(gris)
        canvas.drawString(2.2 * cm, 1.1 * cm, "TG15 · Sistema Web Integrado Investing AI")
        canvas.drawRightString(A4[0] - 2.2 * cm, 1.1 * cm, f"Página {doc_.page}")
        canvas.setStrokeColor(colors.HexColor("#DDDDDD"))
        canvas.line(2.2 * cm, 1.45 * cm, A4[0] - 2.2 * cm, 1.45 * cm)
        canvas.restoreState()

    def cabecera(canvas, doc_):
        if doc_.page == 1:
            return
        canvas.saveState()
        canvas.setFont(familia, 7.5)
        canvas.setFillColor(gris)
        canvas.drawString(2.2 * cm, A4[1] - 1.25 * cm, "TG15 · Informe del trabajo grupal")
        canvas.drawRightString(A4[0] - 2.2 * cm, A4[1] - 1.25 * cm, FECHA)
        canvas.restoreState()

    docpdf = BaseDocTemplate(str(PDF), pagesize=A4,
                             leftMargin=2.2 * cm, rightMargin=2.2 * cm,
                             topMargin=1.9 * cm, bottomMargin=1.9 * cm,
                             title="TG15 · Sistema Web Integrado Investing AI",
                             author="Equipo B · Minería de Datos (FISI80, UNMSM)",
                             subject="Informe del trabajo grupal T15")
    marco = Frame(docpdf.leftMargin, docpdf.bottomMargin, docpdf.width, docpdf.height, id="normal")
    docpdf.addPageTemplates([PageTemplate(id="pagina", frames=[marco], onPage=lambda c, d: (cabecera(c, d), pie(c, d)))])

    historia = []
    # Portada
    historia += [Spacer(1, 0.4 * cm)]
    for t, tam, negrita, estilo in [
        ("Universidad Nacional Mayor de San Marcos", 14, True, "c"),
        ("Universidad del Perú, Decana de América", 10.5, False, "c"),
        ("Facultad de Ingeniería de Sistemas e Informática", 10.5, False, "c"),
    ]:
        historia.append(Paragraph(t, ParagraphStyle("p", parent=est["cuerpo"], fontName=familia + "-Bold" if negrita and familia == "Arial" else (familia if not negrita else "Helvetica-Bold"), fontSize=tam, leading=tam * 1.25, alignment=TA_CENTER, spaceAfter=2)))
    historia += [Spacer(1, 0.45 * cm),
                 Image(str(LOGO), width=4.6 * cm, height=4.6 * cm, hAlign="CENTER"),
                 Spacer(1, 0.7 * cm),
                 Paragraph("Ernesto Investing AI", ParagraphStyle("p", parent=est["cuerpo"], fontName=familia + "-Bold" if familia == "Arial" else "Helvetica-Bold", fontSize=22, leading=26, alignment=TA_CENTER, textColor=granate, spaceAfter=4)),
                 Paragraph("TG15 · Sistema Web Integrado Investing AI", ParagraphStyle("p", parent=est["cuerpo"], fontName=familia, fontSize=14, leading=18, alignment=TA_CENTER, spaceAfter=2)),
                 Paragraph("Informe del trabajo grupal — " + FECHA, ParagraphStyle("p", parent=est["cuerpo"], fontName=familia + "-Italic" if familia == "Arial" else "Helvetica-Oblique", fontSize=11, leading=14, alignment=TA_CENTER, textColor=gris, spaceAfter=26)),
                 Paragraph(f"<b>Docente:</b> {docente}", ParagraphStyle("p", parent=est["cuerpo"], fontName=familia, fontSize=11, leading=16, alignment=TA_CENTER)),
                 Paragraph(f"<b>Curso:</b> {curso}", ParagraphStyle("p", parent=est["cuerpo"], fontName=familia, fontSize=11, leading=16, alignment=TA_CENTER)),
                 Spacer(1, 0.7 * cm),
                 Paragraph("<b>Integrantes Equipo B</b>", ParagraphStyle("p", parent=est["cuerpo"], fontName=familia + "-Bold" if familia == "Arial" else "Helvetica-Bold", fontSize=11, leading=16, alignment=TA_CENTER, spaceAfter=4))]
    for nombre in integrantes:
        historia.append(Paragraph(nombre.replace("&", "&amp;"), ParagraphStyle("p", parent=est["cuerpo"], fontName=familia, fontSize=9.8, leading=13, alignment=TA_CENTER)))
    historia += [Spacer(1, 0.8 * cm),
                 Paragraph("FISI-UNMSM · Minería de Datos – 2026-II", ParagraphStyle("p", parent=est["cuerpo"], fontName=familia, fontSize=9.5, leading=13, alignment=TA_CENTER, textColor=gris)),
                 PageBreak()]

    # Cuerpo
    saltar = set()
    for idx, (tipo, dato) in enumerate(bloques):
        if idx in saltar:
            continue
        if tipo == "h1":
            if dato.startswith("TG15"):
                continue
            historia.append(CondPageBreak(9 * cm))
            historia.append(Paragraph(xml(dato), est["h1"]))
        elif tipo == "h2":
            historia.append(CondPageBreak(9 * cm))
            historia.append(Paragraph(xml(dato), est["h1"]))
        elif tipo == "h3":
            historia.append(Paragraph(xml(dato), est["h2"]))
        elif tipo == "p":
            historia.append(Paragraph(xml(dato), est["cuerpo"]))
        elif tipo == "quote":
            historia.append(Paragraph(xml(dato), est["quote"]))
        elif tipo == "ul":
            for item in dato:
                historia.append(Paragraph(xml(item), est["vineta"], bulletText="•"))
        elif tipo == "ol":
            for n, item in enumerate(dato, 1):
                historia.append(Paragraph(xml(item), est["vineta"], bulletText=f"{n}."))
        elif tipo == "caption":
            historia.append(Paragraph(xml(dato), est["caption"]))
        elif tipo == "code":
            historia.append(Preformatted("\n".join(dato), est["codigo"]))
        elif tipo == "img":
            rel, alt = dato
            ruta = (INFORME / rel).resolve()
            if not ruta.exists():
                historia.append(Paragraph(f"[Falta la figura {rel}]", est["caption"]))
                continue
            w, h = PILImage.open(ruta).size
            ancho = 16.4 * cm
            alto = ancho * h / w
            if alto > 12.2 * cm:
                alto = 12.2 * cm
                ancho = alto * w / h
            pie_figura = ""
            if idx + 1 < len(bloques) and bloques[idx + 1][0] == "caption":
                pie_figura = bloques[idx + 1][1]
                saltar.add(idx + 1)
            piezas = [Image(str(ruta), width=ancho, height=alto), Spacer(1, 2)]
            if pie_figura:
                piezas.append(Paragraph(xml(pie_figura), est["caption"]))
            else:
                piezas.append(Spacer(1, 6))
            historia.append(KeepTogether(piezas))
        elif tipo == "tabla":
            cab, filas, alin = dato["cab"], dato["filas"], dato["alin"]
            ncol = len(cab)
            anchos = [5.0 * cm if j == 0 else (16.4 - 5.0) / max(1, ncol - 1) * cm for j in range(ncol)]
            datos = [[Paragraph(xml(c), est["cab"]) for c in cab]]
            for fila in filas:
                datos.append([Paragraph(xml(fila[j] if j < len(fila) else "").replace('<font name="Courier">', '<font name="Courier" size="7.2">'),
                                        est["celda_r"] if alin[j] == "r" else est["celda_c"] if alin[j] == "c" else est["celda"])
                              for j in range(ncol)])
            tabla = LongTable(datos, colWidths=anchos, repeatRows=1, hAlign="CENTER")
            estilo = [
                ("BACKGROUND", (0, 0), (-1, 0), granate),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#BFBFBF")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 3),
                ("RIGHTPADDING", (0, 0), (-1, -1), 3),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]
            for i in range(1, len(datos)):
                if i % 2 == 0:
                    estilo.append(("BACKGROUND", (0, i), (-1, i), claro))
            tabla.setStyle(TableStyle(estilo))
            historia.append(KeepTogether([tabla, Spacer(1, 8)]))
        elif tipo == "hr":
            historia.append(Spacer(1, 4))

    docpdf.build(historia)
    print("PDF:", PDF)


if __name__ == "__main__":
    bloques = leer_markdown()
    generar_docx(bloques)
    generar_pdf(bloques)
