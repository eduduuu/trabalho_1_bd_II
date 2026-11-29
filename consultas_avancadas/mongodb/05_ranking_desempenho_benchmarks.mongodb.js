/**
 * Consulta 05: Ranking Geral de Desempenho de Benchmarks
 * Coleção Base: benchmark
 *
 * Objetivo:
 * Cruza Frameworks, Algoritmos, Datasets e Ambientes de Execução com o tempo de benchmark,
 * calculando a taxa de vazão (Throughput) de arestas processadas por segundo.
 */

const pipeline = [
  // 1. Cruzar Benchmark com Implementação, Framework, Algoritmo, Dataset e Ambiente
  { $lookup: { from: 'implementacao', localField: 'implementacao_id', foreignField: 'id', as: 'i' } },
  { $unwind: '$i' },
  { $lookup: { from: 'framework', localField: 'i.framework_id', foreignField: 'id', as: 'f' } },
  { $unwind: '$f' },
  { $lookup: { from: 'algoritmo', localField: 'i.algoritmo_id', foreignField: 'id', as: 'a' } },
  { $unwind: '$a' },
  { $lookup: { from: 'dataset', localField: 'dataset_id', foreignField: 'id', as: 'd' } },
  { $unwind: '$d' },
  { $lookup: { from: 'ambiente_de_execucao', localField: 'ambiente_id', foreignField: 'id', as: 'amb' } },
  { $unwind: '$amb' },

  // 2. Projeção com cálculo de arestas/segundo
  {
    $project: {
      _id: 0,
      framework: '$f.nome',
      linguagem: '$f.linguagem',
      tipo_aresta: '$f.tipo_aresta',
      tipo_consumo_grafo: '$f.tipo_consumo_grafo',
      algoritmo: '$a.nome',
      dataset: '$d.nome',
      qtd_vertices: '$d.qtd_vertices',
      qtd_arestas: '$d.qtd_arestas',
      area_dataset: '$d.area',
      ambiente: '$amb.nome',
      processador: '$amb.processador',
      ram_gb: '$amb.memoria_ram',
      gpu: '$amb.gpu',
      tempo_segundos: '$tempo',
      data_benchmark: '$data_benchmark',
      arestas_por_segundo: {
        $round: [
          {
            $divide: [
              '$d.qtd_arestas',
              { $cond: [{ $eq: ['$tempo', 0] }, 1, '$tempo'] }
            ]
          },
          2
        ]
      }
    }
  },
  { $sort: { tempo_segundos: 1 } }
];

// Execução no mongosh:
db.benchmark.aggregate(pipeline);
