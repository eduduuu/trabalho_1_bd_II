/**
 * Consulta 09: Perfil de Escala (Datasets vs Capacidade de Hardware)
 * Coleção Base: dataset
 *
 * Objetivo:
 * Cruza especificações de escala dos grafos (vértices, arestas, tipo de grafo,
 * tamanho do arquivo em MB) com a arquitetura de hardware utilizada nos benchmarks
 * (núcleos de CPU, memória RAM, nós NUMA, GPU e armazenamento secundário).
 */

const pipeline = [
  {
    $lookup: {
      from: 'benchmark',
      localField: 'id',
      foreignField: 'dataset_id',
      as: 'b'
    }
  },
  { $unwind: '$b' },
  {
    $lookup: {
      from: 'ambiente_de_execucao',
      localField: 'b.ambiente_id',
      foreignField: 'id',
      as: 'amb'
    }
  },
  { $unwind: '$amb' },
  {
    $project: {
      _id: 0,
      dataset: '$nome',
      area_dataset: '$area',
      qtd_vertices: 1,
      qtd_arestas: 1,
      tamanho_mb: {
        $round: [
          { $divide: ['$tamanho_arquivo', 1048576] },
          2
        ]
      },
      direcionado: 1,
      valorado: 1,
      ambiente: '$amb.nome',
      sistema_operacional: '$amb.sistema_operacional',
      processador: '$amb.processador',
      qtd_nucleos: '$amb.qtd_nucleos',
      ram_gb: '$amb.memoria_ram',
      storage_gb: '$amb.memoria_secundaria',
      nos_numa: '$amb.nos_numa',
      gpu: { $ifNull: ['$amb.gpu', 'Nenhuma'] },
      tempo_benchmark_s: '$b.tempo'
    }
  },
  {
    $sort: {
      qtd_arestas: -1,
      tempo_benchmark_s: 1
    }
  }
];

// Execução no mongosh:
db.dataset.aggregate(pipeline);
