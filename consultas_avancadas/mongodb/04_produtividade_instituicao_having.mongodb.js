/**
 * Consulta 04: Produtividade por Instituição (GROUP BY & HAVING Área de Pesquisa)
 * Coleção Base: instituicao
 *
 * Objetivo:
 * Agrupa pesquisadores por instituição de pesquisa, calcula a quantidade de pesquisadores
 * vinculados, total de artigos científicos publicados e a razão de produtividade (artigos/pesquisador),
 * filtrando no pós-agrupamento ($match equivalente ao HAVING) por área de pesquisa.
 */

const filtroArea = 'Grafos'; // Deixar vazio '' para todas as áreas

const pipeline = [
  // 1. Relacionar instituição com pesquisadores
  {
    $lookup: {
      from: 'pesquisador',
      localField: 'id',
      foreignField: 'instituicao_id',
      as: 'pesquisadores'
    }
  },
  { $unwind: { path: '$pesquisadores', preserveNullAndEmptyArrays: true } },

  // 2. Relacionar pesquisador com publicações e artigos
  {
    $lookup: {
      from: 'publicacao',
      localField: 'pesquisadores.id',
      foreignField: 'pesquisador_id',
      as: 'pubs'
    }
  },
  { $unwind: { path: '$pubs', preserveNullAndEmptyArrays: true } },
  {
    $lookup: {
      from: 'artigo',
      localField: 'pubs.artigo_id',
      foreignField: 'id',
      as: 'art'
    }
  },
  { $unwind: { path: '$art', preserveNullAndEmptyArrays: true } },

  // 3. Agrupamento Institucional acumulando conjuntos distintos ($addToSet)
  {
    $group: {
      _id: '$id',
      instituicao: { $first: '$nome' },
      localizacao: { $first: '$localizacao' },
      pesquisadores_ids: { $addToSet: '$pesquisadores.id' },
      artigos_ids: { $addToSet: '$art.id' },
      areas_pesquisa: { $addToSet: '$pesquisadores.area_pesquisa' },
      titulos_artigos: { $addToSet: '$art.titulo' }
    }
  },

  // 4. Contagens e cálculo da razão com proteção contra divisão por zero
  {
    $project: {
      _id: 0,
      instituicao: 1,
      localizacao: 1,
      qtd_pesquisadores: {
        $size: {
          $filter: { input: '$pesquisadores_ids', cond: { $ne: ['$$this', null] } }
        }
      },
      qtd_artigos: {
        $size: {
          $filter: { input: '$artigos_ids', cond: { $ne: ['$$this', null] } }
        }
      },
      areas_pesquisa_array: {
        $filter: { input: '$areas_pesquisa', cond: { $ne: ['$$this', null] } }
      },
      titulos_artigos_array: {
        $filter: { input: '$titulos_artigos', cond: { $ne: ['$$this', null] } }
      }
    }
  },

  // 5. Filtragem por Área de Pesquisa ($match equivalente ao HAVING)
  ...(filtroArea
    ? [
        {
          $match: {
            areas_pesquisa_array: { $regex: filtroArea, $options: 'i' }
          }
        }
      ]
    : []),

  // 6. Projeção da razão de produtividade e ordenação
  {
    $project: {
      instituicao: 1,
      localizacao: 1,
      qtd_pesquisadores: 1,
      qtd_artigos: 1,
      razao_artigos_pesquisador: {
        $cond: [
          { $gt: ['$qtd_pesquisadores', 0] },
          { $round: [{ $divide: ['$qtd_artigos', '$qtd_pesquisadores'] }, 2] },
          0.0
        ]
      },
      areas_pesquisa_instituicao: {
        $reduce: {
          input: '$areas_pesquisa_array',
          initialValue: '',
          in: {
            $cond: [
              { $eq: ['$$value', ''] },
              '$$this',
              { $concat: ['$$value', ', ', '$$this'] }
            ]
          }
        }
      }
    }
  },
  { $sort: { qtd_pesquisadores: -1, qtd_artigos: -1 } }
];

// Execução no mongosh:
db.instituicao.aggregate(pipeline);
