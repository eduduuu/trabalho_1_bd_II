/**
 * Consulta 06: Rede Acadêmica de Pesquisadores, Artigos e Veículos
 * Coleção Base: publicacao
 *
 * Objetivo:
 * Mapeia cada pesquisador, sua instituição de origem, artigos científicos com DOI
 * e os veículos de conferência ou periódicos onde os resultados foram publicados.
 */

const pipeline = [
  { $lookup: { from: 'pesquisador', localField: 'pesquisador_id', foreignField: 'id', as: 'p' } },
  { $unwind: '$p' },
  { $lookup: { from: 'pessoa', localField: 'p.pessoa_id', foreignField: 'id', as: 'pes' } },
  { $unwind: '$pes' },
  { $lookup: { from: 'instituicao', localField: 'p.instituicao_id', foreignField: 'id', as: 'inst' } },
  { $unwind: '$inst' },
  { $lookup: { from: 'artigo', localField: 'artigo_id', foreignField: 'id', as: 'art' } },
  { $unwind: '$art' },
  { $lookup: { from: 'veiculo', localField: 'veiculo_id', foreignField: 'id', as: 'v' } },
  { $unwind: '$v' },

  {
    $project: {
      _id: 0,
      pesquisador: '$pes.nome',
      cargo: '$pes.cargo',
      orcid: '$p.orcid',
      area_pesquisa: '$p.area_pesquisa',
      instituicao_pesquisador: '$inst.nome',
      localizacao_instituicao: '$inst.localizacao',
      titulo_artigo: '$art.titulo',
      doi: '$art.doi',
      data_artigo: '$art.data_publicacao',
      veiculo_publicacao: '$v.nome',
      edicao: '$v.edicao',
      tipo_veiculo: '$v.tipo',
      local_publicacao: '$v.local_publicacao'
    }
  },
  { $sort: { data_artigo: -1, pesquisador: 1 } }
];

// Execução no mongosh:
db.publicacao.aggregate(pipeline);
