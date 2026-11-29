/**
 * Consulta 08: Adoção Industrial de Grafos por Big Techs e Empresas
 * Coleção Base: aplicacao
 *
 * Objetivo:
 * Identifica grandes empresas (Google, Amazon, Meta, Stripe, Netflix) utilizando
 * algoritmos de processamento de grafos, problemas de negócio resolvidos e especialistas responsáveis.
 */

const pipeline = [
  { $lookup: { from: 'implementacao_aplicacao', localField: 'id', foreignField: 'aplicacao_id', as: 'ia' } },
  { $unwind: { path: '$ia', preserveNullAndEmptyArrays: true } },
  { $lookup: { from: 'implementacao', localField: 'ia.implementacao_id', foreignField: 'id', as: 'impl' } },
  { $unwind: { path: '$impl', preserveNullAndEmptyArrays: true } },
  { $lookup: { from: 'framework', localField: 'impl.framework_id', foreignField: 'id', as: 'f' } },
  { $unwind: { path: '$f', preserveNullAndEmptyArrays: true } },
  { $lookup: { from: 'algoritmo', localField: 'impl.algoritmo_id', foreignField: 'id', as: 'alg' } },
  { $unwind: { path: '$alg', preserveNullAndEmptyArrays: true } },
  { $lookup: { from: 'utilizacao_aplicacao', localField: 'id', foreignField: 'aplicacao_id', as: 'ua' } },
  { $unwind: { path: '$ua', preserveNullAndEmptyArrays: true } },
  { $lookup: { from: 'pessoa', localField: 'ua.pessoa_id', foreignField: 'id', as: 'pes' } },
  { $unwind: { path: '$pes', preserveNullAndEmptyArrays: true } },

  {
    $project: {
      _id: 0,
      empresa: 1,
      area_negocio: '$area',
      problema_resolvido: 1,
      licenca: 1,
      framework_utilizado: '$f.nome',
      algoritmo_chave: '$alg.nome',
      usuario_responsavel: '$pes.nome',
      cargo_usuario: '$pes.cargo'
    }
  },
  { $sort: { empresa: 1 } }
];

// Execução no mongosh:
db.aplicacao.aggregate(pipeline);
