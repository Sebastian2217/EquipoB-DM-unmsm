"""Escribe las salidas .txt con fecha de los modulos nuevos del T15.

Cada .txt contiene la cabecera del módulo (script, artefacto y fecha en que se
generó el artefacto) y el contenido JSON que el módulo produce. No se escribe
ninguna cifra a mano: todo se copia del artefacto en data_real/t15/.

Uso:
    python py/salidas_txt.py
"""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
T15 = RAIZ / "data_real" / "t15"
SALIDAS = RAIZ / "py" / "salidas"

MODULOS = [
    ("m1_noticias", "11_noticias_calidad.json", "M1 · noticias, fuente nueva y calidad del corpus"),
    ("m2_sentimiento", "12_senal_texto.json", "M2 · sentimiento, quinto motor y señal de texto"),
    ("t9_clustering_activos", "14_clustering_activos.json", "T9 · clustering de activos"),
    ("t10_series", "15_series_tiempo.json", "T10 · series de tiempo"),
    ("t11_grafo", "16_grafo_correlacion.json", "T11 · grafo de correlación"),
    ("t14_interpretabilidad", "17_interpretabilidad.json", "T14 · interpretabilidad"),
    ("m4_carteras", "13_clustering_carteras.json", "M4 · clustering de carteras"),
    ("m3_integracion", "18_regla_cuatro_senales.json", "M3 · regla de cuatro señales"),
]


def main() -> int:
    SALIDAS.mkdir(exist_ok=True)
    for nombre, artefacto, titulo in MODULOS:
        ruta = T15 / artefacto
        if not ruta.exists():
            print(f"Falta {ruta}; se omite {nombre}.")
            continue
        datos = json.loads(ruta.read_text(encoding="utf-8"))
        fecha = datetime.fromtimestamp(ruta.stat().st_mtime).strftime("%Y-%m-%d %H:%M")
        destino = SALIDAS / f"{nombre}_{fecha[:10]}.txt"
        cabecera = (
            f"{titulo}\n"
            f"Script    : py/{nombre}.py\n"
            f"Artefacto : data_real/t15/{artefacto}\n"
            f"Ejecutado : {fecha} (America/Lima)\n"
            f"Semilla   : 2026\n"
            f"{'-' * 70}\n"
        )
        cuerpo = json.dumps(datos, ensure_ascii=False, indent=2, sort_keys=True)
        LIMITE = 12000
        if len(cuerpo) > LIMITE:
            cuerpo = cuerpo[:LIMITE] + (
                f"\n... (recortado a {LIMITE} caracteres; el artefacto completo está en "
                f"data_real/t15/{artefacto})"
            )
        destino.write_text(cabecera + cuerpo + "\n", encoding="utf-8")
        print(f"escrito: py/salidas/{destino.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
