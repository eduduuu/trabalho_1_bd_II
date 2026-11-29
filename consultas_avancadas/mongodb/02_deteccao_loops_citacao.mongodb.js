/**
 * Consulta 02: Detecção de Loops e Circuitos Fechados de Citação
 * Coleção Base: artigo_artigo
 *
 * Objetivo:
 * Percorre a rede reflexiva de referências bibliográficas a partir de cada aresta
 * e detecta caminhos circulares onde um artigo A cita B que, direta ou indiretamente,
 * cita A de volta (endNode === startNode), filtrando exclusivamente os ciclos.
 */

const maxDepth = 4;

const pipelineLoops = [
  // 1. Iniciar em cada relação de citação (artigo_citando -> artigo_citado)
  {
    $lookup: {
      from: 'artigo',
      localField: 'artigo_citando_id',
      foreignField: 'id',
      as: 'artigo_origem'
    }
  },
  { $unwind: '$artigo_origem' },
  // 2. Expandir o grafo de citações para frente procurando caminhos
  {
    $graphLookup: {
      from: 'artigo_artigo',
      startWith: '$artigo_citado_id',
      connectFromField: 'artigo_citado_id',
      connectToField: 'artigo_citando_id',
      as: 'passos_adiante',
      maxDepth: maxDepth - 1,
      depthField: 'profundidade'
    }
  },
  // 3. Filtrar somente onde algum nó alcançado no caminho cita o artigo inicial de volta
  {
    $addFields: {
      fecha_ciclo: {
        $filter: {
          input: '$passos_adiante',
          as: 'p',
          cond: { $eq: ['$$p.artigo_citado_id', '$artigo_citando_id'] }
        }
      }
    }
  },
  { $match: { $expr: { $gt: [{ $size: '$fecha_ciclo' }, 0] } } },
  {
    $project: {
      _id: 0,
      artigo_origem: '$artigo_origem.titulo',
      doi: '$artigo_origem.doi',
      citacoes: '$artigo_origem.num_citacoes',
      passos_no_circuito: { $add: [{ $min: '$fecha_ciclo.profundidade' }, 2] },
      status: 'Circuito Fechado de Citação Confirmado'
    }
  },
  { $sort: { passos_no_circuito: 1, artigo_origem: 1 } }
];

// Execução no mongosh:
db.artigo_artigo.aggregate(pipelineLoops);
