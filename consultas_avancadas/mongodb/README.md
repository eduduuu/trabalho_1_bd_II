# Consultas Avancadas em MongoDB (NoSQL por Documentos)

Este diretorio contem as 9 consultas analiticas do sistema implementadas de forma 100% nativa para **MongoDB** utilizando **Aggregation Pipelines**, operacoes em grafos e estagios analiticos (`$lookup`, `$unwind`, `$group`, `$match`, `$project`, `$sort`, `$addFields`).

Os scripts utilizam a extensao `.mongodb.js` e podem ser executados diretamente no **mongosh** (terminal), no **MongoDB Compass** ou atraves de scripts Node.js.

---

## Sumario das Consultas NoSQL

| Arquivo | Titulo | Estagios Principais | Equivalente no SQL |
| :--- | :--- | :--- | :--- |
| `01_cadeia_recursiva_citacoes.mongodb.js` | Cadeia Recursiva de Citacoes | `$lookup`, `$group`, `$sort`, `$graphLookup` | `WITH RECURSIVE` + `DENSE_RANK()` |
| `02_deteccao_loops_citacao.mongodb.js` | Deteccao de Loops de Citacao | `$lookup`, `$graphLookup`, `$match` | `WITH RECURSIVE` com filtro de ciclo |
| `03_ranking_framework_dataset_having.mongodb.js` | Melhor Framework por Dataset | `$lookup`, `$group`, `$match` (HAVING), `$sort` | `GROUP BY` + `HAVING` + `DENSE_RANK()` |
| `04_produtividade_instituicao_having.mongodb.js` | Produtividade por Instituicao | `$lookup`, `$group`, `$size`, `$filter`, `$match` | `GROUP BY` + `HAVING` + contagens distintas |
| `05_ranking_desempenho_benchmarks.mongodb.js` | Ranking Geral de Benchmarks | `$lookup`, `$unwind`, `$project`, `$sort` | `JOIN` de 5 tabelas com calculo de vazao |
| `06_rede_academica_pesquisadores.mongodb.js` | Rede de Pesquisadores e Artigos | `$lookup`, `$unwind`, `$project`, `$sort` | `JOIN` de 6 tabelas com ordenacao composta |
| `07_matriz_otimizacao_estruturas.mongodb.js` | Matriz de Otimizacao e Estruturas | Múltiplos `$lookup` com `preserveNullAndEmptyArrays` | Múltiplos `LEFT JOIN` |
| `08_adocao_industrial_bigtechs.mongodb.js` | Adocao Industrial de Grafos | Múltiplos `$lookup`, `$unwind`, `$project` | `LEFT JOIN` de 6 tabelas para sistemas reais |
| `09_perfil_escala_hardware_datasets.mongodb.js` | Perfil de Escala vs Hardware | `$lookup`, `$project` (conversao MB), `$sort` | `JOIN` de metricas de escala e capacidade |

---

## Como Executar no MongoDB

### No mongosh (Terminal):
```bash
mongosh "sua-connection-string" consultas_avancadas/mongodb/03_ranking_framework_dataset_having.mongodb.js
```

### No MongoDB Compass:
1. Conecte no cluster.
2. Selecione a base de dados `graphdb`.
3. Abra a aba **Aggregations** na colecao indicada no cabecalho do script.
4. Cole os estagios do pipeline JSON para visualizar os resultados em tempo real.
