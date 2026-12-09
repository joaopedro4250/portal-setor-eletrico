"""
Gera a versão estática do portal na pasta static/.

Rode a partir da raiz do projeto:
    python python/exportar_estatico.py

O que ele faz:
  1. lê o banco (só SELECT) e grava static/data/dados.json;
  2. copia a pasta assets/ para static/assets/;
  3. renderiza as páginas PHP em HTML estático (static/*.html).
"""
import json
import os
import re
import shutil
import subprocess
import sys
from datetime import date, datetime
from decimal import Decimal
from getpass import getpass
from pathlib import Path

import pymysql

RAIZ = Path(__file__).resolve().parent.parent
SAIDA = RAIZ / "static"
PAGINAS = ["index", "subsistemas", "sazonalidade", "previsao"]


def achar_php():
    candidatos = [shutil.which("php"), r"C:\xampp\php\php.exe"]
    for c in candidatos:
        if c and Path(c).exists():
            return c
    sys.exit("PHP não encontrado. Ajuste o caminho em achar_php() no topo do script.")


def conectar():
    usuario = os.environ.get("PORTAL_DB_USER") or input("Usuário do MySQL [portal_leitura]: ").strip() or "portal_leitura"
    senha = os.environ.get("PORTAL_DB_PASS") or getpass(f"Senha de {usuario}: ")
    host = os.environ.get("PORTAL_DB_HOST", "localhost")
    return pymysql.connect(host=host, port=3306, user=usuario, password=senha,
                           database="portal_energia", charset="utf8mb4")


def json_padrao(obj):
    if isinstance(obj, Decimal):
        return float(obj)
    if isinstance(obj, datetime):
        return obj.strftime("%Y-%m-%d %H:%M:%S")
    if isinstance(obj, date):
        return obj.isoformat()
    raise TypeError(f"tipo não serializável: {type(obj)}")


def exportar_dados():
    con = conectar()
    cur = con.cursor()

    cur.execute("SELECT subsistema_id, nome FROM dim_subsistema ORDER BY subsistema_id")
    nomes = {sid: nome for sid, nome in cur.fetchall()}

    # tabela diária, em colunas: uma lista de datas e uma lista de valores por subsistema
    cur.execute("SELECT data, subsistema_id, carga_mwmed, energia_mwh FROM fato_carga_diaria ORDER BY data, subsistema_id")
    por_data = {}
    for d, sid, carga, energia in cur.fetchall():
        por_data.setdefault(d, {})[sid] = (float(carga), float(energia))
    datas = sorted(por_data)
    diario = {"datas": [d.isoformat() for d in datas], "carga": {}, "energia": {}}
    for sid in nomes:
        diario["carga"][sid] = [por_data[d][sid][0] if sid in por_data[d] else None for d in datas]
        diario["energia"][sid] = [por_data[d][sid][1] if sid in por_data[d] else None for d in datas]

    cur.execute("SELECT ano, mes, subsistema_id, energia_mwh, carga_media_mw, dias FROM vw_carga_mensal ORDER BY ano, mes, subsistema_id")
    mensal = [list(r) for r in cur.fetchall()]

    # previsão: se as tabelas ainda não existem ou estão vazias, a página mostra o aviso padrão
    try:
        cur.execute("SELECT subsistema_id, mes_ref, tipo, previsto_gwh, inf80_gwh, sup80_gwh, baseline_gwh, real_gwh "
                    "FROM previsao_mensal ORDER BY subsistema_id, mes_ref")
        prev_mensal = [list(r) for r in cur.fetchall()]
        cur.execute("SELECT * FROM previsao_metricas ORDER BY subsistema_id")
        colunas = [c[0] for c in cur.description]
        prev_metricas = [dict(zip(colunas, r)) for r in cur.fetchall()]
    except pymysql.err.ProgrammingError:
        prev_mensal, prev_metricas = [], []
    con.close()

    dados = {
        "gerado_em": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "nomes": nomes,
        "diario": diario,
        "mensal": mensal,
        "previsao_mensal": prev_mensal,
        "previsao_metricas": prev_metricas,
    }
    pasta = SAIDA / "data"
    pasta.mkdir(parents=True, exist_ok=True)
    caminho = pasta / "dados.json"
    caminho.write_text(json.dumps(dados, default=json_padrao, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    print(f"dados.json: {caminho.stat().st_size / 1024:.0f} KB · {len(datas)} dias · {len(mensal)} meses/região")
    return dados["gerado_em"]


def copiar_assets():
    destino = SAIDA / "assets"
    shutil.copytree(RAIZ / "assets", destino, dirs_exist_ok=True)
    print("assets copiados")


def renderizar(php, pagina, gerado_em):
    r = subprocess.run([php, "-d", "display_errors=0", f"{pagina}.php"], cwd=RAIZ, capture_output=True)
    html = r.stdout.decode("utf-8")
    if r.returncode != 0 or "</html>" not in html:
        sys.exit(f"Falha ao renderizar {pagina}.php:\n{r.stderr.decode('utf-8', 'replace')}")

    html = re.sub(r'href="(index|subsistemas|sazonalidade|previsao)\.php"', r'href="\1.html"', html)

    # a camada que responde no lugar de api/*.php entra antes do portal.js
    marca = '<script src="assets/js/portal.js"></script>'
    if html.count(marca) != 1:
        sys.exit(f"Não encontrei {marca} em {pagina}.php (o foot.php mudou?)")
    html = html.replace(marca, '<script src="assets/js/api-estatica.js"></script>\n' + marca)

    data = datetime.strptime(gerado_em, "%Y-%m-%d %H:%M:%S").strftime("%d/%m/%Y")
    rodape = ('<p style="margin-top:48px;font-size:13px;color:#6B766E">Versão estática: os dados foram exportados do banco em '
              f'{data}. O código completo, com PHP e MySQL, está no repositório do projeto.</p>')
    html = html.replace("</main>", rodape + "\n</main>", 1)

    (SAIDA / f"{pagina}.html").write_text(html, encoding="utf-8")
    print(f"{pagina}.html")


if __name__ == "__main__":
    php = achar_php()
    gerado = exportar_dados()
    copiar_assets()
    for pagina in PAGINAS:
        renderizar(php, pagina, gerado)
    print(f"\nPronto: {SAIDA}")
    print("Para testar: php -S localhost:8001 -t static   (e abra http://localhost:8001)")