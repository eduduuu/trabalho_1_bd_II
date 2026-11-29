/**
 * Consulta 07: Matriz de Otimização e Estruturas de Dados por Framework
 * Coleção Base: implementacao
 *
 * Objetivo:
 * Cruza Frameworks e Algoritmos com as Estruturas de Dados e Técnicas de Otimização
 * aplicadas, exibindo complexidades assintóticas de busca e inserção.
 */

const pipeline = [
  { $lookup: { from: 'framework', localField: 'framework_id', foreignField: 'id', as: 'f' } },
  { $unwind: '$f' },
  { $lookup: { from: 'algoritmo', localField: 'algoritmo_id', foreignField: 'id', as: 'a' } },
  { $unwind: '$a' },

  // LEFT JOIN: Estruturas de Dados (pode ser opcional)
  { $lookup: { from: 'implementacao_estrutura_dados', localField: 'id', foreignField: 'implementacao_id', as: 'ied' } },
  { $unwind: { path: '$ied', preserveNullAndEmptyArrays: true } },
  { $lookup: { from: 'estrutura_de_dados', localField: 'ied.estrutura_id', foreignField: 'id', as: 'ed' } },
  { $unwind: { path: '$ed', preserveNullAndEmptyArrays: true } },
  { $lookup: { from: 'complexidade', localField: 'ed.complexidade_id', foreignField: 'id', as: 'c' } },
  { $unwind: { path: '$c', preserveNullAndEmptyArrays: true } },

  // LEFT JOIN: Técnicas de Otimização (pode ser opcional)
  { $lookup: { from: 'aplicacao_tecnica_otimizacao', localField: 'id', foreignField: 'implementacao_id', as: 'ato' } },
  { $unwind: { path: '$ato', preserveNullAndEmptyArrays: true } },
  { $lookup: { from: 'tecnica_de_otimizacao', localField: 'ato.tecnica_id', foreignField: 'id', as: 'to_opt' } },
  { $unwind: { path: '$to_opt', preserveNullAndEmptyArrays: true } },

  {
    $project: {
      _id: 0,
      framework: '$f.nome',
      algoritmo: '$a.nome',
      estrutura_de_dados: { $ifNull: ['$ed.nome', 'Padrão'] },
      tipo_alocacao: { $ifNull: ['$c.tipo_alocacao', 'N/A'] },
      complexidade_busca: { $ifNull: ['$c.complexidade_busca', 'N/A'] },
      complexidade_insercao: { $ifNull: ['$c.complexidade_insercao', 'N/A'] },
      tecnica_otimizacao: { $ifNull: ['$to_opt.nome', 'Nenhuma'] },
      metodo_otimizacao: { $ifNull: ['$to_opt.metodo', 'N/A'] },
      complexidade_tecnica: { $ifNull: ['$to_opt.complexidade', 'N/A'] }
    }
  },
  { $sort: { framework: 1, algoritmo: 1 } }
];

// Execução no mongosh:
db.implementacao.aggregate(pipeline);
