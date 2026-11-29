# GraphBench - Sistema de Benchmark de Grafos
UNESP - Trabalho Pratico de Banco de Dados II (Partes 1 e 2)

Repositorio: https://github.com/eduduuu/trabalho_1_bd_II

Integrantes:
- Davi dos Santos Ferreira
- Eduardo Soares Bomfim
- Guilherme Maia Pavan
- Jamal Saboia

---

## Sobre o Projeto

Este projeto e uma aplicacao web desenvolvida para a disciplina de Banco de Dados II da UNESP. O tema escolhido foi a modelagem e analise de desempenho de frameworks de processamento de grafos (como Ligra, DGAP, Gunrock, Gemini, GraphChi), seus algoritmos (PageRank, BFS, SSSP, etc.), datasets de teste e publicacoes cientificas relacionadas.

O sistema conta com frontend em React (Vite e Tailwind CSS) e backend em Node.js (Express). Ele foi estruturado utilizando o padrao Adapter, permitindo que a mesma aplicacao funcione tanto com banco relacional (PostgreSQL no Neon) quanto com banco orientado a documentos (MongoDB no Atlas).

A alternancia entre os bancos pode ser feita em tempo real pela barra de navegacao ou configurando a variavel DB_ADAPTER no arquivo de ambiente.

---

## Diagramas (MER e ER)

Os diagramas de modelagem estao disponiveis na pasta `diagramas/` e tambem podem ser visualizados na aba "Sobre o Projeto" da aplicacao:

- Modelo Entidade-Relacionamento (MER): [`diagramas/Diagrama_MER.pdf`](./diagramas/Diagrama_MER.pdf)
- Diagrama Logico Relacional (ER): [`diagramas/Diagrama_ER.jpeg`](./diagramas/Diagrama_ER.jpeg)

![Diagrama MER](./diagramas/Diagrama_MER.png)

![Diagrama ER](./diagramas/Diagrama_ER.jpeg)

---

## Estrutura do Banco de Dados

O modelo possui 24 entidades/tabelas organizadas em quatro modulos:

1. Producao Cientifica: Artigos, Pesquisadores, Instituicoes, Veiculos de publicacao, Publicacoes e a tabela reflexiva Artigo_Artigo (citacoes entre artigos).
2. Frameworks e Algoritmos: Frameworks, Algoritmos, Implementacoes, Estruturas de Dados, Complexidades e Tecnicas de Otimizacao.
3. Benchmarks e Datasets: Datasets de grafos, Ambientes de Execucao (hardware) e medicoes de Benchmark.
4. Mercado e Aplicacoes: Sistemas corporativos que utilizam os algoritmos, usuarios responsaveis e dependencias entre aplicacoes.

No PostgreSQL, os dados estao estruturados em 24 tabelas relacionais com chaves estrangeiras e constraints. No MongoDB, os dados estao distribuidos em 24 colecoes BSON com as mesmas referencias de ID.

---

## Consultas Avancadas

As consultas analiticas estao disponiveis na pasta `consultas_avancadas/` e podem ser testadas na aba "Buscas Complexas" do sistema. Cada consulta possui sua versao SQL (para PostgreSQL) e sua versao em Aggregation Pipeline (para MongoDB):

1. Cadeia Recursiva de Citacoes (`01_cadeia_recursiva_citacoes.sql`):
   Identifica o artigo mais citado sobre um framework ou algoritmo via DENSE_RANK e percorre recursivamente ate 3 niveis de citacao (usando WITH RECURSIVE no SQL e percurso em grafo no MongoDB).

2. Deteccao de Loops de Citacao (`02_deteccao_loops_citacao.sql`):
   Percorre o grafo de referencias bibliograficas e filtra exclusivamente os caminhos que fecham ciclos de citacao (onde o artigo citado fecha um circuito de volta ao artigo inicial).

3. Ranking de Frameworks por Dataset (`03_ranking_framework_dataset_having.sql`):
   Calcula os melhores tempos de cada framework por dataset, ranqueia via DENSE_RANK e aplica condicao HAVING para exigir numero minimo de citacoes no artigo de referencia.

4. Produtividade por Instituicao (`04_produtividade_instituicao_having.sql`):
   Agrupa pesquisadores por instituicao, calcula a razao entre artigos publicados e pesquisadores, ordenando por tamanho do corpo docente e filtrando com HAVING por area de pesquisa.

5. Ranking Geral de Benchmarks (`05_ranking_desempenho_benchmarks.sql`):
   Cruza frameworks, algoritmos, datasets e ambientes de execucao calculando arestas processadas por segundo.

6. Rede de Pesquisadores e Veiculos (`06_rede_academica_pesquisadores.sql`):
   Mapeia autores, instituicoes de origem, artigos e conferencias/periodicos onde foram publicados.

7. Matriz de Otimizacoes e Estruturas (`07_matriz_otimizacao_estruturas.sql`):
   Cruza as estruturas de dados (CSR, listas de arestas) e tecnicas de otimizacao adotadas por cada implementacao.

8. Casos de Uso na Industria (`08_adocao_industrial_bigtechs.sql`):
   Lista empresas que utilizam frameworks e algoritmos de grafos em seus sistemas de producao.

9. Perfil de Hardware vs Datasets (`09_perfil_escala_hardware_datasets.sql`):
   Cruza o volume de vertices e arestas dos grafos com as configuracoes de CPU, RAM e GPU dos ambientes de teste.

---

## Como Executar

### Pre-requisitos
- Node.js (versao 18 ou superior)
- npm

### 1. Instalacao
Clone o repositorio e instale as dependencias do projeto, servidor e cliente:
```bash
git clone https://github.com/eduduuu/trabalho_1_bd_II.git
cd trabalho_1_bd_II

npm install
cd server && npm install
cd ../client && npm install
cd ..
```

### 2. Variaveis de Ambiente
Crie um arquivo `.env` na raiz ou dentro de `server/`:
```env
PORT=3001
DB_ADAPTER=postgres

# Conexao PostgreSQL (Neon ou local)
DATABASE_URL="sua-connection-string-postgres"
DATABASE_URL_UNPOOLED="sua-connection-string-postgres"

# Conexao MongoDB (Atlas ou local)
MONGODB_URI="sua-connection-string-mongodb"
```

### 3. Migracao dos Dados para o MongoDB (Opcional se ja populado)
Para carregar os dados do PostgreSQL diretamente para o MongoDB:
```bash
npm run db:migrate:mongo
```

### 4. Execucao
Para compilar o frontend e iniciar o servidor unificado:
```bash
npm run build
npm start
```
Acesse no navegador: http://localhost:3001

### 5. Testes Automatizados
O projeto conta com uma suite de 28 testes automatizados que cobrem conexao, metadados, operacoes de CRUD e todas as consultas complexas nos dois bancos:
```bash
npm test
```

---

## Estrutura de Pastas

```
trabalho_1_bd_II/
├── client/                     # Frontend em React (Vite e Tailwind)
│   ├── src/
│   │   ├── components/         # Navbar e componentes de layout
│   │   ├── pages/              # Dashboard, CRUD, Buscas Complexas, Sobre
│   │   └── services/           # Cliente HTTP da API
│   └── package.json
├── server/                     # Backend em Node.js (Express)
│   ├── src/
│   │   ├── adapters/           # PostgresAdapter e MongoAdapter (IDatabaseAdapter)
│   │   ├── controllers/        # Controladores das rotas
│   │   ├── repositories/       # Camada de abstracao de dados
│   │   └── routes/             # Rotas REST (/api/crud, /api/queries, /api/status)
│   └── package.json
├── database/                   # Scripts de definicao e migracao
│   ├── schema.sql              # DDL das 24 tabelas do PostgreSQL
│   ├── seed.sql                # Dados iniciais para povoamento
│   ├── setup.js                # Script de inicializacao do PostgreSQL
│   └── migrate-to-mongo.js     # Script de migracao PostgreSQL -> MongoDB
├── diagramas/                  # Diagramas MER (PDF e imagem) e ER (imagem)
├── consultas_avancadas/        # Scripts SQL individuais das consultas
├── test-api.js                 # Suite de testes automatizados (Postgres e Mongo)
├── docker-compose.yml          # Configuracao para subir MongoDB local via Docker
└── package.json                # Scripts npm principais
```
