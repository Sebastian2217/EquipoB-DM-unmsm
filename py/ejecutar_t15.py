"""Ejecuta el pipeline completo del T15 en orden.

Uso:
    python py/ejecutar_t15.py            # todo
    python py/ejecutar_t15.py m1 m3      # solo esos pasos

Cada paso es un script independiente; si uno falla, se detiene y se muestra el
código de salida. Los artefactos se escriben en data_real/t15/.
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
PY = RAIZ / "py"

PASOS = [
    ("m1", "m1_noticias.py", "M1 · noticias y calidad del corpus"),
    ("m2", "m2_sentimiento.py", "M2 · sentimiento, quinto motor y señal de texto"),
    ("t9", "t9_clustering_activos.py", "T9 · clustering de activos"),
    ("t10", "t10_series.py", "T10 · series de tiempo"),
    ("t11", "t11_grafo.py", "T11 · grafo de correlación"),
    ("t14", "t14_interpretabilidad.py", "T14 · interpretabilidad"),
    ("m4", "m4_carteras.py", "M4 · clustering de carteras"),
    ("m3", "m3_integracion.py", "M3 · regla de cuatro señales"),
]


def main(argv: list[str]) -> int:
    pedidos = {a.lower() for a in argv if not a.startswith("-")}
    if pedidos:
        desconocidos = pedidos - {p[0] for p in PASOS}
        if desconocidos:
            print("Pasos desconocidos:", ", ".join(sorted(desconocidos)))
            print("Disponibles:", ", ".join(p[0] for p in PASOS))
            return 2
    for clave, archivo, titulo in PASOS:
        if pedidos and clave not in pedidos:
            continue
        print(f"\n=== {titulo} ({archivo}) ===", flush=True)
        r = subprocess.run([sys.executable, str(PY / archivo)], cwd=RAIZ)
        if r.returncode != 0:
            print(f"Fallo en {archivo} (código {r.returncode}). Se detiene el pipeline.", file=sys.stderr)
            return r.returncode
    print("\nPipeline T15 terminado. Verifica con: python py/verificar_t15.py")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
