# Portal do Setor Elétrico

Painel web com a carga de energia elétrica do Brasil por região, feito com os dados abertos do ONS. É um projeto de estudo: eu queria percorrer o caminho inteiro, do arquivo bruto ao banco, do banco a uma página com filtros e tabelas para baixar, e de lá a uma previsão que se testa contra uma base simples.

Site: [endereço da Vercel]

![Visão geral](docs/img/visao-geral.png)

## O que tem

São quatro páginas, com um filtro de regiões e de anos que vale para todas.

A Visão geral mostra a energia dos últimos 12 meses, a variação sobre o ano anterior e a carga mês a mês por região. Em Subsistemas dá para comparar as quatro regiões e clicar numa região, mês ou ano para abrir a tabela daquele recorte e baixar em Excel. Sazonalidade mostra o perfil do ano, o efeito do dia da semana e um mapa de calor por mês. Previsão projeta os próximos 12 meses com uma faixa de 80% e mostra o quanto o método erra em relação a repetir o mesmo mês do ano anterior.

![Subsistemas](docs/img/subsistemas.png)

## Os dados

Carga de Energia Diária, do portal de dados abertos do ONS (dados.ons.org.br), de 01/01/2020 a 26/10/2026, nos quatro subsistemas: Norte, Nordeste, Sul e Sudeste/Centro-Oeste. São 9.964 linhas. O arquivo traz a carga em MW médio por dia, e eu multipliquei por 24 para chegar em energia.

Não há dados por estado, por classe de consumo nem de tarifa. Por isso o portal fala de carga por região, e não de consumo por tipo de cliente. A carga se aproxima do consumo, mas não é a mesma coisa.

## Como funciona

Dois notebooks em Python: um lê os CSVs, limpa e grava no MySQL, e o outro calcula a previsão e grava o resultado no mesmo banco. As páginas, em PHP e JavaScript, consultam o banco por AJAX e desenham os gráficos. Usei jQuery e ApexCharts, e os gráficos da página de Previsão eu desenhei direto em SVG. Os arquivos em Excel são gerados no navegador com SheetJS.

## A previsão

Para cada região e para o total, sete métodos competem: repetir o mesmo mês do ano anterior (que também é a base de comparação), essa base ajustada pelo crescimento recente, uma regressão com tendência e sazonalidade e quatro variações de suavização exponencial. A escolha é feita em cinco janelas de validação que terminam antes dos últimos 12 meses. O método vencedor é então testado nesses 12 meses, que ficaram de fora da escolha. O treino começa em 2021, porque a pandemia distorce 2020.

No teste, o método escolhido ganhou com folga só no Norte (3,2% de erro contra 5,8% da base). Empatou no Nordeste e no Sul, e perdeu no total do sistema (5,8% contra 2,5%) e no Sudeste/Centro-Oeste (3,0% contra 2,7%). Com menos de seis anos de dados, repetir o ano anterior é um adversário difícil, e a página mostra isso em vez de esconder.

A faixa de 80% cobriu [X]% dos meses do teste, então tende a ficar estreita demais.

Em agosto e setembro de 2026 a carga acelerou nas quatro regiões: o total ficou 7,3% e 5,9% acima do ano anterior, contra algo entre -3,9% e +2,7% de janeiro a julho. A previsão depende de esse ritmo continuar ou não, e a página avisa quando o ritmo dos últimos meses foge do padrão.

A projeção é estatística e usa só a própria série. Não considera clima, economia, tarifa nem eventos como apagões.

![Previsão](docs/img/previsao.png)

## Versão online

O site publicado é uma cópia estática. Hospedagem gratuita comum não roda PHP nem MySQL, então os cálculos que na versão original são feitos em PHP e SQL (pasta api/) são refeitos no navegador por assets/js/api-estatica.js, a partir de um arquivo static/data/dados.json exportado do banco. As duas versões foram comparadas lado a lado, e a original com PHP e MySQL continua no repositório.

Depois de carregar dados novos ou rodar a previsão de novo, é preciso exportar outra vez com `python python/exportar_estatico.py`.

## Como rodar

Precisa de MySQL 8, PHP 8 e Python 3.

1. Crie o banco com `sql/01_schema.sql`.
2. Baixe os CSVs de Carga de Energia Diária (2020 em diante) em dados.ons.org.br e coloque em `dados/carga_diaria/`.
3. Instale as dependências: `pip install -r requirements.txt`.
4. Rode o notebook de carga e depois `python/previsao.ipynb`. Os dois pedem a senha do MySQL na hora.
5. Copie `config/db.example.php` para `config/db.php` e preencha com um usuário de leitura.
6. Versão com PHP e MySQL: na raiz do projeto, `php -S localhost:8000`.
7. Versão estática: `python python/exportar_estatico.py` e depois `php -S localhost:8001 -t static`.

## Estrutura

```
api/        consultas em PHP que devolvem JSON
assets/     CSS e JavaScript (inclui api-estatica.js, da versão estática)
config/     conexão com o banco (db.php fica fora do repositório)
docs/       imagens do README
python/     notebooks de carga e previsão, e exportar_estatico.py
sql/        criação do banco
static/     versão estática gerada pelo script, a que vai para a Vercel
views/      trechos compartilhados das páginas
```

## Créditos

Dados: ONS, licença Creative Commons Atribuição. Bibliotecas: ApexCharts, jQuery, SheetJS e Bootstrap Icons. Fontes: Inter e Fraunces.

Projeto pessoal, sem vínculo com o ONS nem com meu empregador.
