/**
 * Consulta 03: Ranking do Melhor Framework por Dataset (HAVING Citações Mínimas)
 * Coleção Base: benchmark
 *
 * Objetivo:
 * Cruza benchmarks e datasets com frameworks avaliados, calcula o menor tempo de execução
 * para cada framework em cada dataset, filtra no estágio pós-agrupamento ($match equivalente ao HAVING)
 * pelo número mínimo de citações acadêmicas do artigo do framework e ranqueia os vencedores.
 */

const minCitacoes = 100;
const filtroDataset = 'soc-LiveJournal'; // Deixar vazio '' para todos os datasets

const matchDataset = filtroDataset ? [{ $match: { 'd.nome': { $regex: filtroDataset, $options: 'i' } } }] : [];

const pipeline = [
  // 1. Junções via $lookup
  { $lookup: { from: 'implementacao', localField: 'implementacao_id', foreignField: 'id', as: 'i' } },
  { $unwind: '$i' },
  { $lookup: { from: 'framework', localField: 'i.framework_id', foreignField: 'id', as: 'f' } },
  { $unwind: '$f' },
  { $lookup: { from: 'dataset', localField: 'dataset_id', foreignField: 'id', as: 'd' } },
  { $unwind: '$d' },
  { $lookup: { from: 'avaliacao_artigo', localField: 'i.id', foreignField: 'implementacao_id', as: 'aa' } },
  { $unwind: { path: '$aa', preserveNullAndEmptyArrays: true } },
  { $lookup: { from: 'artigo', localField: 'aa.artigo_id', foreignField: 'id', as: 'art' } },
  { $unwind: { path: '$art', preserveNullAndEmptyArrays: true } },

  ...matchDataset,

  // 2. Agrupamento (GROUP BY dataset_id, framework_id)
  {
    $group: {
      _id: { dataset_id: '$d.id', framework_id: '$f.id' },
      dataset_id: { $first: '$d.id' },
      dataset: { $first: '$d.nome' },
      area_dataset: { $first: '$d.area' },
      framework: { $first: '$f.nome' },
      linguagem: { $first: '$f.linguagem' },
      total_benchmarks: { $sum: 1 },
      melhor_tempo_s: { $min: '$tempo' },
      tempo_medio_s: { $avg: '$tempo' },
      citacoes_artigo: { $max: { $ifNull: ['$art.num_citacoes', 0] } },
      artigo_referencia: { $first: { $ifNull: ['$art.titulo', 'Sem artigo vinculado'] } }
    }
  },

  // 3. Filtragem pós-agrupamento (HAVING citacoes_artigo >= minCitacoes)
  {
    $match: {
      citacoes_artigo: { $gte: minCitacoes }
    }
  },

  // 4. Ordenação por dataset e tempo de execução
  {
    $sort: {
      dataset: 1,
      melhor_tempo_s: 1
    }
  },

  // 5. Projeção final formatada
  {
    $project: {
      _id: 0,
      dataset: 1,
      area_dataset: 1,
      framework: 1,
      linguagem: 1,
      melhor_tempo_s: 1,
      tempo_medio_s: { $round: ['$tempo_medio_s', 4] },
      total_benchmarks: 1,
      citacoes_artigo: 1,
      artigo_referencia: 1
    }
  }
];

// Execução no mongosh:
db.benchmark.aggregate(pipeline);
