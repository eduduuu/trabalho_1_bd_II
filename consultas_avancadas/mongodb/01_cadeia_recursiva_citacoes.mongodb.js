/**
 * Consulta 01: Cadeia Recursiva de Citações (NoSQL Recursive Traversal & Graph Lookup)
 * Coleção Base: artigo
 *
 * Objetivo:
 * Identifica o artigo de maior impacto (maior número de citações) associado a um determinado
 * framework ou algoritmo e percorre recursivamente a rede de referências bibliográficas
 * (coleção artigo_artigo) até 3 níveis de profundidade.
 */

// 1. Identificar o artigo raiz mais citado no tema
const temaFramework = 'DGAP';

const pipelineArtigoRaiz = [
  { $lookup: { from: 'avaliacao_artigo', localField: 'id', foreignField: 'artigo_id', as: 'aa' } },
  { $unwind: '$aa' },
  { $lookup: { from: 'implementacao', localField: 'aa.implementacao_id', foreignField: 'id', as: 'i' } },
  { $unwind: '$i' },
  { $lookup: { from: 'framework', localField: 'i.framework_id', foreignField: 'id', as: 'f' } },
  { $unwind: '$f' },
  { $match: { 'f.nome': { $regex: temaFramework, $options: 'i' } } },
  {
    $group: {
      _id: '$id',
      artigo_id: { $first: '$id' },
      titulo: { $first: '$titulo' },
      doi: { $first: '$doi' },
      num_citacoes: { $first: '$num_citacoes' },
      data_publicacao: { $first: '$data_publicacao' }
    }
  },
  { $sort: { num_citacoes: -1 } },
  { $limit: 1 }
];

// 2. Travessia Recursiva com $graphLookup sobre artigo_artigo
const pipelineGrafo = [
  ...pipelineArtigoRaiz,
  {
    $graphLookup: {
      from: 'artigo_artigo',
      startWith: '$artigo_id',
      connectFromField: 'artigo_citado_id',
      connectToField: 'artigo_citando_id',
      as: 'rede_citacoes',
      maxDepth: 2,
      depthField: 'nivel'
    }
  },
  {
    $project: {
      _id: 0,
      artigo_raiz: '$titulo',
      doi: 1,
      num_citacoes: 1,
      total_citacoes_descobertas: { $size: '$rede_citacoes' },
      conexoes: '$rede_citacoes'
    }
  }
];

// Execução no mongosh:
db.artigo.aggregate(pipelineGrafo);
