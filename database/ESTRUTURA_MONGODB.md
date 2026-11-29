# Estrutura e Modelagem do Banco de Dados em MongoDB

Este documento descreve a arquitetura, conceitos fundamentais e o esquema completo das coleções no MongoDB para o sistema de processamento de grafos em larga escala (Trabalho de Banco de Dados II - UNESP).

---

## 1. Conceitos Fundamentais do MongoDB

O MongoDB e um banco de dados NoSQL orientado a documentos. Diferente do modelo relacional tradicional (tabelas, colunas e linhas), o MongoDB organiza os dados em uma hierarquia flexivel baseada em documentos BSON (Binary JSON).

### 1.1 Hierarquia de Armazenamento

Podemos estabelecer uma analogia direta entre o sistema de arquivos operacional, o modelo relacional e o MongoDB:

| Sistema de Arquivos | Modelo Relacional (SQL) | Modelo Orientado a Documentos (MongoDB) |
| :--- | :--- | :--- |
| **Diretorio Raiz / Disco** | Instancia de Banco de Dados | **Database** (`graphdb`) |
| **Pasta / Diretorio** | Tabela (`Table`) | **Colecao (`Collection`)** |
| **Arquivo Individual (.json)** | Tupla / Linha (`Row`) | **Documento (`Document`)** |
| **Conteudo Chave-Valor** | Coluna / Campo (`Column`) | **Campo (`Field`)** |
| **Caminho do Arquivo (Path)** | Chave Primaria (`PRIMARY KEY`) | **`_id` (`ObjectId` ou valor unico)** |

* **Database (Banco de Dados):** O container de nivel superior no cluster (`graphdb`). Agrupa colecoes e possui controle de acesso, usuarios e configuracoes de armazenamento.
* **Colecao (Collection):** Funciona como uma pasta de documentos. Diferente de uma tabela SQL rigida, uma colecao e um agrupamento de documentos BSON. Uma colecao nao exige um esquema fixo imposto pelo motor, permitindo evolucao de atributos conforme a necessidade.
* **Documento (Document):** A unidade basica de armazenamento de dados no MongoDB. Um documento e composto por pares de chave-valor e pode conter campos simples, arrays (listas) e subdocumentos aninhados. No disco e na memoria, e armazenado no formato binario **BSON**.
* **Campos (Fields):** As chaves dos pares chave-valor dentro do documento (ex: `nome: "GraphChi"`).

### 1.2 Tipos de Dados BSON Utilizados no Projeto

O formato BSON suporta tipagens fortes que foram mapeadas diretamente dos tipos relacionais:

* **`ObjectId`:** Identificador unico hexadecimal de 12 bytes gerado pelo MongoDB no campo reservado `_id`.
* **`Int32` / `Int64` (Inteiro):** Identificadores logicos (`id`), quantidades e contadores (`qtd_vertices`, `qtd_arestas`, `ano`).
* **`Double` / `Number`:** Metricas com casas decimais (`tempo` em segundos, `vazao_meps`, `precisao`).
* **`String`:** Textos curtos e longos codificados em UTF-8 (`nome`, `area`, `resumo`, `licenca`).
* **`Boolean`:** Flags binarias (`direcionado`, `valorado`, `is_root`).
* **`Date`:** Datas de publicacao, lancamento ou execucao de benchmarks.
* **`Array`:** Listas ordenadas de valores ou documentos.

---

## 2. Estrategia de Modelagem: Referencia vs Embutimento

No projeto de bancos de dados NoSQL orientados a documentos, existem duas abordagens de modelagem:

1. **Embutimento (Embedding / Denormalizacao):** Dados relacionados sao armazenados como subdocumentos ou arrays dentro de um unico documento pai.
2. **Referencia (Referencing / Normalizacao):** Documentos mantem identificadores (`id`) que apontam para documentos de outras colecoes, de forma similar as chaves estrangeiras (`FOREIGN KEY`).

### Por que a Modelagem por Referencia foi adotada neste projeto?

O sistema implementa o modelo **referencial normalizado** (24 colecoes independentes) pelos seguintes motivos tecnicos:

1. **Fidelidade Estrita ao Modelo Conceitual (MER) e Logico (ER):**
   A especificacao do projeto exige conformidade estrita com o diagrama relacional estabelecido na Parte 1. Cada entidade e relacionamento identificador mantem sua granularidade sem perda de generalidade.

2. **Dominio Altamente Conectado (Grafos e Redes Complexas):**
   Um artigo cita dezenas de outros artigos; pesquisadores colaboram em multiplos artigos e filiam-se a multiplas instituicoes; frameworks sao testados contra multiplos datasets em diferentes ambientes de hardware. Se os dados fossem embutidos, haveria multiplicacao descontrolada de duplicidades (ex: replicar todo o documento de um dataset de 10 GB de dados centenas de vezes dentro de cada benchmark).

3. **Eficiencia em Consultas Recursivas com `$graphLookup`:**
   Para consultas em grafos (como a cadeia de citacoes de artigos e deteccao de loops), manter a colecao de arestas (`citacao_artigo`) ou o relacionamento de auto-relacionamento por chaves (`artigo_citante_id`, `artigo_citado_id`) permite que o estagio `$graphLookup` percorra a estrutura em arvore ou grafo direcionado com profundidade dinamica sem limitacoes de tamanho de documento (limite de 16MB por documento BSON).

---

## 3. Dicionario de Dados das 24 Colecoes

Abaixo estao detalhadas todas as 24 colecoes do banco `graphdb`, incluindo suas finalidades, campos tipados e exemplos de documentos BSON.

### 3.1 Colecoes de Entidades Principais

#### 1. `artigo`
* **Finalidade:** Armazena as publicacoes cientificas que descrevem frameworks, algoritmos e tecnicas de grafos.
* **Campos:**
  * `_id` (ObjectId): Chave interna do MongoDB.
  * `id` (Number): Identificador unico do artigo.
  * `titulo` (String): Titulo completo do artigo cientifico.
  * `ano` (Number): Ano de publicacao.
  * `resumo` (String): Resumo descritivo do trabalho.
  * `conferencia_id` (Number): Referencia a conferencia onde foi publicado.
* **Exemplo de Documento:**
```json
{
  "_id": { "$oid": "674a2b9f1a0e1c2d3e4f5a01" },
  "id": 1,
  "titulo": "GraphChi: Large-Scale Graph Computation on Just a PC",
  "ano": 2012,
  "resumo": "Apresenta o modelo de computacao em disco Parallel Sliding Windows (PSW)...",
  "conferencia_id": 1
}
```

#### 2. `framework`
* **Finalidade:** Sistemas e plataformas de processamento de grafos.
* **Campos:**
  * `_id` (ObjectId): Chave interna do MongoDB.
  * `id` (Number): Identificador unico do framework.
  * `nome` (String): Nome comercial ou academico do sistema (ex: GraphChi, Ligra, Pregel).
  * `versao` (String): Versao de lancamento analisada.
  * `linguagem` (String): Linguagem de implementacao (C++, Java, Scala, Rust, Python).
  * `licenca` (String): Tipo de licenca de software (Apache 2.0, MIT, BSD, Proprietaria).
  * `tipo_arquitetura` (String): Arquitetura de processamento (Shared Memory, Distributed, GPU, Disk-based).
  * `artigo_id` (Number): Referencia ao artigo de publicacao original.
* **Exemplo:**
```json
{
  "_id": { "$oid": "674a2b9f1a0e1c2d3e4f5a02" },
  "id": 1,
  "nome": "GraphChi",
  "versao": "0.1.6",
  "linguagem": "C++",
  "licenca": "Apache 2.0",
  "tipo_arquitetura": "Disk-based",
  "artigo_id": 1
}
```

#### 3. `algoritmo`
* **Finalidade:** Algoritmos fundamentais de teoria e analise de grafos implementados pelos frameworks.
* **Campos:**
  * `id` (Number): Identificador do algoritmo.
  * `nome` (String): Nome do algoritmo (ex: PageRank, BFS, WCC, SSSP, Triangle Counting).
  * `categoria` (String): Categoria analitica (Centralidade, Travessia, Conectividade, Contagem).
  * `descricao` (String): Explicacao teorica da operacao.
* **Exemplo:**
```json
{
  "id": 1,
  "nome": "PageRank",
  "categoria": "Centralidade",
  "descricao": "Calcula a probabilidade de distribuicao estacionaria em passeios aleatorios."
}
```

#### 4. `dataset`
* **Finalidade:** Grafos reais e sinteticos utilizados para avaliar o desempenho dos algoritmos.
* **Campos:**
  * `id` (Number): Identificador do dataset.
  * `nome` (String): Nome do grafo (ex: com-Friendster, twitter-2010, uk-2007-05).
  * `area` (String): Dominio de origem (Social Network, Web Graph, Road Network).
  * `qtd_vertices` (Number): Quantidade total de vertices ($|V|$).
  * `qtd_arestas` (Number): Quantidade total de arestas ($|E|$).
  * `tamanho_arquivo` (Number): Tamanho original do arquivo em bytes.
  * `direcionado` (Boolean): Indica se as arestas tem direcao (`true`/`false`).
  * `valorado` (Boolean): Indica se as arestas possuem peso/custo (`true`/`false`).

#### 5. `ambiente_de_execucao`
* **Finalidade:** Especificacoes de hardware e infraestrutura de servidores onde os benchmarks foram medidos.
* **Campos:**
  * `id` (Number): Identificador do ambiente.
  * `nome` (String): Nome descritivo da maquina (ex: Cluster Spark AWS r5.4xlarge).
  * `sistema_operacional` (String): SO (ex: Ubuntu 22.04 LTS).
  * `processador` (String): Modelo da CPU (ex: AMD EPYC 7763, Intel Xeon 8480+).
  * `qtd_nucleos` (Number): Quantidade fisica/logica de cores.
  * `memoria_ram` (Number): Memoria principal em Gigabytes.
  * `memoria_secundaria` (Number): Armazenamento em Gigabytes.
  * `nos_numa` (Number): Quantidade de nos de arquitetura de memoria nao-uniforme.
  * `gpu` (String/null): Modelo de aceleradora grafica (ou `null` se ausente).

#### 6. `benchmark`
* **Finalidade:** Medicoes empiricas de execucao de um algoritmo/framework em um dataset e hardware especifico.
* **Campos:**
  * `id` (Number): Identificador do teste.
  * `tempo` (Number): Duracao da execucao em segundos.
  * `memoria_utilizada` (Number): Memoria de pico consumida em GB.
  * `vazao_meps` (Number): Throughput em Milhoes de Arestas Processadas por Segundo.
  * `convergencia_iteracoes` (Number): Iteracoes ate a convergencia numerica.
  * `implementacao_id` (Number): Referencia a implementacao do algoritmo avaliada.
  * `dataset_id` (Number): Referencia ao grafo de teste.
  * `ambiente_id` (Number): Referencia ao hardware utilizado.

#### 7. `conferencia`
* **Finalidade:** Eventos cientificos e congressos internacionais onde os trabalhos foram publicados.
* **Campos:** `id`, `nome`, `sigla`, `qualis`, `site_web`, `fator_impacto`.

#### 8. `instituicao`
* **Finalidade:** Universidades, laboratorios de pesquisa e centros de P&D responsaveis pelos projetos.
* **Campos:** `id`, `nome`, `sigla`, `pais`, `tipo` (Universidade, Empresa, Laboratorio Nacional).

#### 9. `pessoa`
* **Finalidade:** Pesquisadores, autores, engenheiros e contribuidores de codigo.
* **Campos:** `id`, `nome`, `email`, `cargo`, `orcid`, `perfil_lattes`, `instituicao_id`.

#### 10. `aplicacao`
* **Finalidade:** Casos de uso praticos na industria que empregam grafos (ex: deteccao de fraudes no Stripe, feeds do Facebook).
* **Campos:** `id`, `empresa`, `area`, `problema_resolvido`, `licenca`.

#### 11. `estrutura_de_dados`
* **Finalidade:** Estruturas de representacao na memoria (ex: Compressed Sparse Row - CSR, Adjacency List).
* **Campos:** `id`, `nome`, `complexidade_espacial`, `complexidade_temporal`, `tipo_memoria`.

#### 12. `tecnica_de_otimizacao`
* **Finalidade:** Tecnicas de baixo nivel para aceleracao (ex: NUMA-aware, SIMD Vectorization, Cache Blocking).
* **Campos:** `id`, `nome`, `descricao`, `nivel`.

---

### 3.2 Colecoes de Ligacao e Relacionamento N:M

As colecoes a seguir implementam os relacionamentos associativos entre as entidades principais:

| Colecao | Conecta Entidades | Atributos Proprios / Metadados |
| :--- | :--- | :--- |
| **`autoria`** | `pessoa_id` $\leftrightarrow$ `artigo_id` | `ordem_autoria`, `correspondente` (boolean) |
| **`citacao_artigo`** | `artigo_citante_id` $\leftrightarrow$ `artigo_citado_id` | `contexto_citacao` |
| **`implementacao`** | `framework_id` $\leftrightarrow$ `algoritmo_id` | `complexidade_temporal`, `otimizada_para_gpu` |
| **`framework_estrutura`** | `framework_id` $\leftrightarrow$ `estrutura_id` | `modo_armazenamento` |
| **`framework_otimizacao`**| `framework_id` $\leftrightarrow$ `otimizacao_id` | `parametros_configuracao` |
| **`implementacao_aplicacao`** | `implementacao_id` $\leftrightarrow$ `aplicacao_id` | `data_implantacao`, `status_producao` |
| **`utilizacao_aplicacao`** | `aplicacao_id` $\leftrightarrow$ `pessoa_id` | `papel_tecnico` |
| **`filiacao_historica`** | `pessoa_id` $\leftrightarrow$ `instituicao_id` | `ano_inicio`, `ano_fim`, `departamento` |
| **`financiamento`** | `artigo_id` $\leftrightarrow$ `agencia_fomento` | `numero_processo`, `valor_concedido` |
| **`edicao_conferencia`** | `conferencia_id` $\leftrightarrow$ ano/cidade | `ano`, `cidade`, `pais`, `data_inicio` |
| **`topico_pesquisa`** | Catalogo de palavras-chave | `nome`, `descricao`, `area_macro` |
| **`artigo_topico`** | `artigo_id` $\leftrightarrow$ `topico_id` | `grau_relevancia` |

---

## 4. Indices Criados no MongoDB

Para garantir alto desempenho nas operacoes analiticas de `$lookup`, filtros `$match` e ordenacoes `$sort`, os seguintes indices foram criados automaticamente pelo script de seed:

```javascript
// Chaves unicas de identificacao de negocio:
db.artigo.createIndex({ id: 1 }, { unique: true });
db.framework.createIndex({ id: 1 }, { unique: true });
db.algoritmo.createIndex({ id: 1 }, { unique: true });
db.dataset.createIndex({ id: 1 }, { unique: true });
db.ambiente_de_execucao.createIndex({ id: 1 }, { unique: true });
db.benchmark.createIndex({ id: 1 }, { unique: true });
db.instituicao.createIndex({ id: 1 }, { unique: true });
db.pessoa.createIndex({ id: 1 }, { unique: true });

// Indices estrangeiros para otimizar $lookup:
db.citacao_artigo.createIndex({ artigo_citante_id: 1 });
db.citacao_artigo.createIndex({ artigo_citado_id: 1 });
db.benchmark.createIndex({ dataset_id: 1 });
db.benchmark.createIndex({ ambiente_id: 1 });
db.benchmark.createIndex({ implementacao_id: 1 });
db.autoria.createIndex({ artigo_id: 1, pessoa_id: 1 });
```

---

## 5. Povoamento Direto Standalone (Independente de PostgreSQL)

O banco de dados MongoDB possui independencia total do PostgreSQL para sua inicializacao e testes.

### 5.1 Arquivo de Dados Standalone
Os dados estao armazenados no arquivo:
`database/mongo-seed-data.json`

Este arquivo contem 450 documentos distribuidos nas 24 colecoes com todas as tipagens numéricas e relacionais preservadas.

### 5.2 Executando o Povoamento Direto
Para popular o banco local ou na nuvem (MongoDB Atlas):

```bash
# Executa o seeder nativo em Node.js
npm run db:seed:mongo
```

O script:
1. Conecta a instancia configurada na variavel `MONGO_URI` (ou `mongodb://localhost:27017/graphdb`).
2. Limpa as colecoes preexistentes no banco `graphdb`.
3. Insere em lote (`insertMany`) todos os documentos de cada uma das 24 colecoes.
4. Cria todos os indices necessarios para os estagios de `$lookup` e `$graphLookup`.
