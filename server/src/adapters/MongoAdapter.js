import { MongoClient } from 'mongodb';
import { IDatabaseAdapter } from './IDatabaseAdapter.js';

export class MongoAdapter extends IDatabaseAdapter {
  constructor(uri, dbName = 'graphdb') {
    super();
    this.uri = uri;
    this.dbName = this._extractDbName(uri) || dbName;
    this.client = null;
    this.db = null;
    this.connected = false;
  }

  _extractDbName(uri) {
    try {
      if (!uri) return null;
      const parsed = new URL(uri);
      const pathname = parsed.pathname.replace(/^\//, '');
      return pathname.split('?')[0] || null;
    } catch {
      return null;
    }
  }

  async connect() {
    if (this.connected && this.db) return true;
    try {
      this.client = new MongoClient(this.uri, {
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
      });
      await this.client.connect();
      this.db = this.client.db(this.dbName);
      this.connected = true;
      return true;
    } catch (err) {
      if (!err.message.includes('Topology is closed')) {
        console.warn('[MongoAdapter] Could not connect to MongoDB:', err.message);
      }
      this.connected = false;
      this.db = null;
      return false;
    }
  }

  async _ensureConnected() {
    if (!this.db || !this.client) {
      const ok = await this.connect();
      if (!ok || !this.db) {
        throw new Error('Conexão com o MongoDB indisponível no momento (verifique o IP de rede no MongoDB Atlas).');
      }
    }
  }

  async disconnect() {
    this.connected = false;
    if (this.client) {
      const clientToClose = this.client;
      this.client = null;
      this.db = null;
      try {
        await clientToClose.close();
      } catch {
        // Ignored: client cleanup
      }
    }
  }

  getAdapterName() {
    return 'MongoDB (NoSQL Document Store)';
  }

  async isConnected() {
    try {
      if (!this.client || !this.db) {
        const ok = await this.connect();
        if (!ok) return false;
      }
      const admin = this.db.admin();
      const ping = await admin.ping();
      return ping.ok === 1;
    } catch {
      this.connected = false;
      return false;
    }
  }

  _sanitizeEntity(entity) {
    const clean = entity.trim().toLowerCase();
    if (!/^[a-z0-9_]+$/.test(clean)) {
      throw new Error(`Invalid collection name: ${entity}`);
    }
    return clean;
  }

  async findAll(entity, options = {}) {
    await this._ensureConnected();
    const colName = this._sanitizeEntity(entity);
    const col = this.db.collection(colName);

    const {
      page = 1,
      limit = 20,
      sortBy = null,
      sortOrder = 'ASC',
      search = '',
      filters = {},
    } = options;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const skip = (pageNum - 1) * limitNum;

    const mongoQuery = {};

    // Specific filters
    if (filters && typeof filters === 'object') {
      for (const [key, val] of Object.entries(filters)) {
        if (val !== undefined && val !== null && val !== '') {
          // Check if numeric
          if (!isNaN(val) && typeof val !== 'boolean') {
            mongoQuery[key] = { $in: [Number(val), String(val)] };
          } else {
            mongoQuery[key] = val;
          }
        }
      }
    }

    // Free text search across string fields
    if (search && search.trim() !== '') {
      const sample = await col.findOne();
      if (sample) {
        const textFields = Object.keys(sample).filter(
          (k) => typeof sample[k] === 'string' && k !== '_id'
        );
        if (textFields.length > 0) {
          mongoQuery.$or = textFields.map((f) => ({
            [f]: { $regex: search.trim(), $options: 'i' },
          }));
        }
      }
    }

    const total = await col.countDocuments(mongoQuery);

    let sortObj = {};
    if (sortBy) {
      sortObj[sortBy] = sortOrder.toUpperCase() === 'DESC' ? -1 : 1;
    } else {
      sortObj['id'] = 1;
    }

    const docs = await col
      .find(mongoQuery, { projection: { _id: 0 } })
      .sort(sortObj)
      .skip(skip)
      .limit(limitNum)
      .toArray();

    return {
      entity: colName,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
      rows: docs,
    };
  }

  async findById(entity, id) {
    await this._ensureConnected();
    const colName = this._sanitizeEntity(entity);
    const col = this.db.collection(colName);

    let filter = {};
    if (typeof id === 'object' && id !== null) {
      filter = { ...id };
    } else if (!isNaN(id)) {
      filter = { $or: [{ id: Number(id) }, { id: String(id) }] };
    } else {
      filter = { id: id };
    }

    return await col.findOne(filter, { projection: { _id: 0 } });
  }

  async create(entity, data) {
    await this._ensureConnected();
    const colName = this._sanitizeEntity(entity);
    const col = this.db.collection(colName);

    const doc = { ...data };

    // Auto-generate integer id if not provided and not a purely associative composite table
    if (doc.id === undefined || doc.id === null) {
      const last = await col.find({}, { projection: { id: 1 } }).sort({ id: -1 }).limit(1).toArray();
      const nextId = (last[0]?.id && typeof last[0].id === 'number') ? last[0].id + 1 : 1;
      doc.id = nextId;
    } else if (!isNaN(doc.id)) {
      doc.id = Number(doc.id);
    }

    await col.insertOne(doc);
    const { _id, ...cleanDoc } = doc;
    return cleanDoc;
  }

  async update(entity, id, data) {
    await this._ensureConnected();
    const colName = this._sanitizeEntity(entity);
    const col = this.db.collection(colName);

    let filter = {};
    if (typeof id === 'object' && id !== null) {
      filter = { ...id };
    } else if (!isNaN(id)) {
      filter = { $or: [{ id: Number(id) }, { id: String(id) }] };
    } else {
      filter = { id: id };
    }

    const { _id, ...updateData } = data;
    await col.updateOne(filter, { $set: updateData });
    return await this.findById(entity, id);
  }

  async delete(entity, id) {
    await this._ensureConnected();
    const colName = this._sanitizeEntity(entity);
    const col = this.db.collection(colName);

    let filter = {};
    if (typeof id === 'object' && id !== null) {
      filter = { ...id };
    } else if (!isNaN(id)) {
      filter = { $or: [{ id: Number(id) }, { id: String(id) }] };
    } else {
      filter = { id: id };
    }

    const existing = await col.findOne(filter, { projection: { _id: 0 } });
    if (!existing) return null;

    await col.deleteOne(filter);
    return existing;
  }

  async rawQuery(query, params = []) {
    await this._ensureConnected();
    const start = Date.now();
    try {
      const parsed = typeof query === 'string' ? JSON.parse(query) : query;
      const { collection, pipeline, filter } = parsed;
      const col = this.db.collection(collection || 'benchmark');
      let rows = [];
      if (pipeline) {
        rows = await col.aggregate(pipeline).toArray();
      } else {
        rows = await col.find(filter || {}).limit(50).toArray();
      }
      return {
        rowCount: rows.length,
        fields: rows[0] ? Object.keys(rows[0]) : [],
        rows,
        durationMs: Date.now() - start,
      };
    } catch (err) {
      return {
        error: err.message,
        message: 'Pass a JSON string formatted as { "collection": "...", "pipeline": [...] } for Mongo raw querying.',
      };
    }
  }

  async getEntitiesMetadata() {
    await this._ensureConnected();
    const TABLES = [
      'Pessoa', 'Instituicao', 'Artigo', 'Framework', 'Algoritmo',
      'Complexidade', 'Estrutura_de_Dados', 'Tecnica_de_Otimizacao',
      'Aplicacao', 'Pesquisador', 'Dataset', 'Ambiente_de_Execucao',
      'Veiculo', 'Implementacao', 'Publicacao', 'Benchmark',
      'Avaliacao_Artigo', 'Avaliacao_Dataset', 'Aplicacao_Tecnica_Otimizacao',
      'Implementacao_Estrutura_Dados', 'Implementacao_Aplicacao',
      'Utilizacao_Aplicacao', 'Aplicacao_Aplicacao', 'Artigo_Artigo'
    ];

    const entities = [];

    for (const table of TABLES) {
      const colName = table.toLowerCase();
      const col = this.db.collection(colName);
      const count = await col.countDocuments();
      const sample = await col.findOne();

      const columns = [];
      if (sample) {
        for (const [key, val] of Object.entries(sample)) {
          if (key === '_id') continue;
          let dataType = 'text';
          if (typeof val === 'number') dataType = Number.isInteger(val) ? 'integer' : 'numeric';
          else if (typeof val === 'boolean') dataType = 'boolean';
          else if (val instanceof Date || (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val))) dataType = 'date';

          columns.push({
            name: key,
            type: dataType,
            isNullable: true,
            default: null,
            maxLength: null,
          });
        }
      }

      entities.push({
        name: table,
        rowCount: count,
        primaryKeys: sample && sample.hasOwnProperty('id') ? ['id'] : [],
        columns,
      });
    }

    return entities;
  }

  async getForeignKeysLookup() {
    await this._ensureConnected();
    const lookups = {};

    const [
      inst, pes, fw, alg, ds, amb, art, vei, comp, tec, est, app, impl, pesq, areasPesquisa, empresas
    ] = await Promise.all([
      this.db.collection('instituicao').find({}, { projection: { id: 1, nome: 1, _id: 0 } }).sort({ nome: 1 }).toArray(),
      this.db.collection('pessoa').find({}, { projection: { id: 1, nome: 1, _id: 0 } }).sort({ nome: 1 }).toArray(),
      this.db.collection('framework').find({}, { projection: { id: 1, nome: 1, _id: 0 } }).sort({ nome: 1 }).toArray(),
      this.db.collection('algoritmo').find({}, { projection: { id: 1, nome: 1, _id: 0 } }).sort({ nome: 1 }).toArray(),
      this.db.collection('dataset').find({}, { projection: { id: 1, nome: 1, _id: 0 } }).sort({ nome: 1 }).toArray(),
      this.db.collection('ambiente_de_execucao').find({}, { projection: { id: 1, nome: 1, _id: 0 } }).sort({ nome: 1 }).toArray(),
      this.db.collection('artigo').find({}, { projection: { id: 1, titulo: 1, doi: 1, _id: 0 } }).sort({ titulo: 1 }).toArray(),
      this.db.collection('veiculo').find({}, { projection: { id: 1, nome: 1, edicao: 1, _id: 0 } }).sort({ nome: 1 }).toArray(),
      this.db.collection('complexidade').find({}, { projection: { id: 1, tipo_alocacao: 1, _id: 0 } }).sort({ tipo_alocacao: 1 }).toArray(),
      this.db.collection('tecnica_de_otimizacao').find({}, { projection: { id: 1, nome: 1, _id: 0 } }).sort({ nome: 1 }).toArray(),
      this.db.collection('estrutura_de_dados').find({}, { projection: { id: 1, nome: 1, _id: 0 } }).sort({ nome: 1 }).toArray(),
      this.db.collection('aplicacao').find({}, { projection: { id: 1, empresa: 1, area: 1, _id: 0 } }).sort({ empresa: 1 }).toArray(),
      this.db.collection('implementacao').aggregate([
        { $lookup: { from: 'framework', localField: 'framework_id', foreignField: 'id', as: 'fw' } },
        { $lookup: { from: 'algoritmo', localField: 'algoritmo_id', foreignField: 'id', as: 'alg' } },
        { $unwind: { path: '$fw', preserveNullAndEmptyArrays: true } },
        { $unwind: { path: '$alg', preserveNullAndEmptyArrays: true } },
        { $project: { id: 1, label: { $concat: [{ $ifNull: ['$fw.nome', 'FW'] }, ' - ', { $ifNull: ['$alg.nome', 'ALG'] }] } } },
        { $sort: { label: 1 } },
      ]).toArray(),
      this.db.collection('pesquisador').aggregate([
        { $lookup: { from: 'pessoa', localField: 'pessoa_id', foreignField: 'id', as: 'p' } },
        { $unwind: { path: '$p', preserveNullAndEmptyArrays: true } },
        { $project: { id: 1, label: { $concat: [{ $ifNull: ['$p.nome', 'Pesquisador'] }, ' (', { $ifNull: ['$area_pesquisa', 'Geral'] }, ')'] } } },
        { $sort: { label: 1 } },
      ]).toArray(),
      this.db.collection('pesquisador').distinct('area_pesquisa'),
      this.db.collection('aplicacao').distinct('empresa'),
    ]);

    lookups['instituicao'] = inst.map(r => ({ id: r.id, label: r.nome }));
    lookups['pessoa'] = pes.map(r => ({ id: r.id, label: r.nome }));
    lookups['framework'] = fw.map(r => ({ id: r.id, label: r.nome, nome: r.nome }));
    lookups['algoritmo'] = alg.map(r => ({ id: r.id, label: r.nome, nome: r.nome }));
    lookups['dataset'] = ds.map(r => ({ id: r.id, label: r.nome, nome: r.nome }));
    lookups['ambiente_de_execucao'] = amb.map(r => ({ id: r.id, label: r.nome }));
    lookups['artigo'] = art.map(r => ({ id: r.id, label: `${r.titulo} (${r.doi})`, titulo: r.titulo }));
    lookups['veiculo'] = vei.map(r => ({ id: r.id, label: `${r.nome} (${r.edicao})` }));
    lookups['complexidade'] = comp.map(r => ({ id: r.id, label: r.tipo_alocacao }));
    lookups['tecnica_de_otimizacao'] = tec.map(r => ({ id: r.id, label: r.nome }));
    lookups['estrutura_de_dados'] = est.map(r => ({ id: r.id, label: r.nome }));
    lookups['aplicacao'] = app.map(r => ({ id: r.id, label: `${r.empresa} - ${r.area}` }));
    lookups['implementacao'] = impl;
    lookups['pesquisador'] = pesq;
    lookups['areas_pesquisa'] = (areasPesquisa || []).filter(Boolean).sort();
    lookups['empresas'] = (empresas || []).filter(Boolean).sort();

    return lookups;
  }

  async getDashboardInsights() {
    await this._ensureConnected();

    // 1. Best framework per algorithm
    const bestFwPipeline = [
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
      { $sort: { tempo: 1 } },
      {
        $group: {
          _id: '$a.nome',
          algoritmo: { $first: '$a.nome' },
          framework: { $first: '$f.nome' },
          linguagem: { $first: '$f.linguagem' },
          dataset: { $first: '$d.nome' },
          ambiente: { $first: '$amb.nome' },
          tempo_segundos: { $first: '$tempo' },
          qtd_arestas: { $first: '$d.qtd_arestas' },
        },
      },
      {
        $project: {
          _id: 0,
          algoritmo: 1,
          framework: 1,
          linguagem: 1,
          dataset: 1,
          ambiente: 1,
          tempo_segundos: 1,
          arestas_por_segundo: {
            $round: [{ $divide: ['$qtd_arestas', { $cond: [{ $eq: ['$tempo_segundos', 0] }, 1, '$tempo_segundos'] }] }, 2],
          },
        },
      },
      { $sort: { algoritmo: 1 } },
    ];

    const bestFrameworkPerAlgorithm = await this.db.collection('benchmark').aggregate(bestFwPipeline).toArray();

    // 2. Count wins per framework
    const winsMap = {};
    bestFrameworkPerAlgorithm.forEach((r) => {
      winsMap[r.framework] = (winsMap[r.framework] || 0) + 1;
    });
    const frameworkWins = Object.entries(winsMap)
      .map(([framework, wins]) => ({ framework, wins }))
      .sort((a, b) => b.wins - a.wins);

    // 3. Top institutions by researchers
    const topInstitutionsPipeline = [
      {
        $group: {
          _id: '$instituicao_id',
          qtd_pesquisadores: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: 'instituicao',
          localField: '_id',
          foreignField: 'id',
          as: 'inst',
        },
      },
      { $unwind: '$inst' },
      {
        $project: {
          _id: 0,
          instituicao: '$inst.nome',
          localizacao: '$inst.localizacao',
          qtd_pesquisadores: 1,
        },
      },
      { $sort: { qtd_pesquisadores: -1, instituicao: 1 } },
    ];
    const topInstitutions = await this.db.collection('pesquisador').aggregate(topInstitutionsPipeline).toArray();

    // 4. Edge type distribution
    const edgeTypeDistribution = await this.db
      .collection('framework')
      .aggregate([
        { $group: { _id: '$tipo_aresta', count: { $sum: 1 } } },
        { $project: { _id: 0, tipo_aresta: '$_id', count: 1 } },
        { $sort: { count: -1 } },
      ])
      .toArray();

    // 5. Language distribution
    const languageDistribution = await this.db
      .collection('framework')
      .aggregate([
        { $group: { _id: '$linguagem', count: { $sum: 1 } } },
        { $project: { _id: 0, linguagem: '$_id', count: 1 } },
        { $sort: { count: -1 } },
      ])
      .toArray();

    // 6. Top datasets by edges
    const topDatasets = await this.db
      .collection('dataset')
      .find({}, { projection: { _id: 0, nome: 1, area: 1, qtd_arestas: 1, qtd_vertices: 1 } })
      .sort({ qtd_arestas: -1 })
      .limit(5)
      .toArray();

    return {
      bestFrameworkPerAlgorithm,
      frameworkWins,
      topInstitutions,
      edgeTypeDistribution,
      languageDistribution,
      topDatasets,
    };
  }

  async executeComplexQuery(queryId, params = {}) {
    await this._ensureConnected();
    const start = Date.now();

    switch (queryId) {
      case 'benchmark_ranking':
        return await this._queryBenchmarkRanking(params, start);
      case 'researchers_network':
        return await this._queryResearchersNetwork(params, start);
      case 'optimization_matrix':
        return await this._queryOptimizationMatrix(params, start);
      case 'industry_adoption':
        return await this._queryIndustryAdoption(params, start);
      case 'dataset_hardware_profiling':
        return await this._queryDatasetHardwareProfiling(params, start);
      case 'citation_recursive_network':
        return await this._queryCitationRecursiveNetwork(params, start);
      case 'citation_loop_detection':
        return await this._queryCitationLoopDetection(params, start);
      case 'dataset_framework_ranking':
        return await this._queryDatasetFrameworkRanking(params, start);
      case 'institution_researcher_productivity':
        return await this._queryInstitutionResearcherProductivity(params, start);
      default:
        throw new Error(`Complex query "${queryId}" not implemented in MongoAdapter.`);
    }
  }

  // 1. benchmark_ranking
  async _queryBenchmarkRanking(p, start) {
    const minTime = Number(p.minTime) || 0;
    const maxTime = Number(p.maxTime) || 1000;

    const pipeline = [
      { $match: { tempo: { $gte: minTime, $lte: maxTime } } },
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
    ];

    if (p.framework) {
      pipeline.push({ $match: { 'f.nome': p.framework } });
    }
    if (p.algoritmo) {
      pipeline.push({ $match: { 'a.nome': p.algoritmo } });
    }

    pipeline.push(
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
            $round: [{ $divide: ['$d.qtd_arestas', { $cond: [{ $eq: ['$tempo', 0] }, 1, '$tempo'] }] }, 2],
          },
        },
      },
      { $sort: { tempo_segundos: 1 } }
    );

    const rows = await this.db.collection('benchmark').aggregate(pipeline).toArray();

    return {
      id: 'benchmark_ranking',
      title: 'Ranking de Desempenho de Benchmarks de Grafos',
      description: 'Cruza Frameworks, Algoritmos, Datasets e Ambientes de Execução com Aggregation Pipeline do MongoDB.',
      durationMs: Date.now() - start,
      rowCount: rows.length,
      columns: [
        'framework', 'linguagem', 'tipo_aresta', 'tipo_consumo_grafo', 'algoritmo',
        'dataset', 'qtd_vertices', 'qtd_arestas', 'area_dataset', 'ambiente',
        'processador', 'ram_gb', 'gpu', 'tempo_segundos', 'data_benchmark', 'arestas_por_segundo'
      ],
      rows,
      sql: `// MongoDB Aggregation Pipeline\ndb.benchmark.aggregate(${JSON.stringify(pipeline, null, 2)});`,
    };
  }

  // 2. researchers_network
  async _queryResearchersNetwork(p, start) {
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
    ];

    if (p.instituicao) {
      pipeline.push({ $match: { 'inst.nome': { $regex: p.instituicao, $options: 'i' } } });
    }

    pipeline.push(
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
          local_publicacao: '$v.local_publicacao',
        },
      },
      { $sort: { data_artigo: -1, pesquisador: 1 } }
    );

    const rows = await this.db.collection('publicacao').aggregate(pipeline).toArray();

    return {
      id: 'researchers_network',
      title: 'Rede Acadêmica: Pesquisadores, Instituições, Artigos e Veículos',
      description: 'Mapeia cada pesquisador, instituição, artigos e conferências em MongoDB.',
      durationMs: Date.now() - start,
      rowCount: rows.length,
      columns: [
        'pesquisador', 'cargo', 'orcid', 'area_pesquisa', 'instituicao_pesquisador',
        'localizacao_instituicao', 'titulo_artigo', 'doi', 'data_artigo', 'veiculo_publicacao',
        'edicao', 'tipo_veiculo', 'local_publicacao'
      ],
      rows,
      sql: `// MongoDB Aggregation Pipeline\ndb.publicacao.aggregate(${JSON.stringify(pipeline, null, 2)});`,
    };
  }

  // 3. optimization_matrix
  async _queryOptimizationMatrix(p, start) {
    const pipeline = [
      { $lookup: { from: 'framework', localField: 'framework_id', foreignField: 'id', as: 'f' } },
      { $unwind: '$f' },
      { $lookup: { from: 'algoritmo', localField: 'algoritmo_id', foreignField: 'id', as: 'a' } },
      { $unwind: '$a' },
      { $lookup: { from: 'implementacao_estrutura_dados', localField: 'id', foreignField: 'implementacao_id', as: 'ied' } },
      { $unwind: { path: '$ied', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'estrutura_de_dados', localField: 'ied.estrutura_id', foreignField: 'id', as: 'ed' } },
      { $unwind: { path: '$ed', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'complexidade', localField: 'ed.complexidade_id', foreignField: 'id', as: 'c' } },
      { $unwind: { path: '$c', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'aplicacao_tecnica_otimizacao', localField: 'id', foreignField: 'implementacao_id', as: 'ato' } },
      { $unwind: { path: '$ato', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'tecnica_de_otimizacao', localField: 'ato.tecnica_id', foreignField: 'id', as: 'to_opt' } },
      { $unwind: { path: '$to_opt', preserveNullAndEmptyArrays: true } },
    ];

    if (p.framework) {
      pipeline.push({ $match: { 'f.nome': p.framework } });
    }

    pipeline.push(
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
          complexidade_tecnica: { $ifNull: ['$to_opt.complexidade', 'N/A'] },
        },
      },
      { $sort: { framework: 1, algoritmo: 1 } }
    );

    const rows = await this.db.collection('implementacao').aggregate(pipeline).toArray();

    return {
      id: 'optimization_matrix',
      title: 'Matriz de Otimização e Estruturas de Dados por Framework',
      description: 'Cruza Frameworks e Algoritmos com Técnicas de Otimização e Estruturas em NoSQL.',
      durationMs: Date.now() - start,
      rowCount: rows.length,
      columns: [
        'framework', 'algoritmo', 'estrutura_de_dados', 'tipo_alocacao',
        'complexidade_busca', 'complexidade_insercao', 'tecnica_otimizacao',
        'metodo_otimizacao', 'complexidade_tecnica'
      ],
      rows,
      sql: `// MongoDB Aggregation Pipeline\ndb.implementacao.aggregate(${JSON.stringify(pipeline, null, 2)});`,
    };
  }

  // 4. industry_adoption
  async _queryIndustryAdoption(p, start) {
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
    ];

    if (p.empresa) {
      pipeline.push({ $match: { empresa: { $regex: p.empresa, $options: 'i' } } });
    }

    pipeline.push(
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
          cargo_usuario: '$pes.cargo',
        },
      },
      { $sort: { empresa: 1 } }
    );

    const rows = await this.db.collection('aplicacao').aggregate(pipeline).toArray();

    return {
      id: 'industry_adoption',
      title: 'Adoção Industrial de Grafos: Empresas, Casos de Uso e Algoritmos',
      description: 'Identifica grandes empresas utilizando algoritmos de grafos.',
      durationMs: Date.now() - start,
      rowCount: rows.length,
      columns: [
        'empresa', 'area_negocio', 'problema_resolvido', 'licenca',
        'framework_utilizado', 'algoritmo_chave', 'usuario_responsavel', 'cargo_usuario'
      ],
      rows,
      sql: `// MongoDB Aggregation Pipeline\ndb.aplicacao.aggregate(${JSON.stringify(pipeline, null, 2)});`,
    };
  }

  // 5. dataset_hardware_profiling
  async _queryDatasetHardwareProfiling(p, start) {
    const pipeline = [
      { $lookup: { from: 'benchmark', localField: 'id', foreignField: 'dataset_id', as: 'b' } },
      { $unwind: '$b' },
      { $lookup: { from: 'ambiente_de_execucao', localField: 'b.ambiente_id', foreignField: 'id', as: 'amb' } },
      { $unwind: '$amb' },
      {
        $project: {
          _id: 0,
          dataset: '$nome',
          area_dataset: '$area',
          qtd_vertices: '$qtd_vertices',
          qtd_arestas: '$qtd_arestas',
          tamanho_mb: { $round: [{ $divide: ['$tamanho_arquivo', 1048576] }, 2] },
          direcionado: '$direcionado',
          valorado: '$valorado',
          ambiente: '$amb.nome',
          sistema_operacional: '$amb.sistema_operacional',
          processador: '$amb.processador',
          qtd_nucleos: '$amb.qtd_nucleos',
          ram_gb: '$amb.memoria_ram',
          storage_gb: '$amb.memoria_secundaria',
          nos_numa: '$amb.nos_numa',
          gpu: { $ifNull: ['$amb.gpu', 'Nenhuma'] },
          tempo_benchmark_s: '$b.tempo',
        },
      },
      { $sort: { qtd_arestas: -1, tempo_benchmark_s: 1 } },
    ];

    const rows = await this.db.collection('dataset').aggregate(pipeline).toArray();

    return {
      id: 'dataset_hardware_profiling',
      title: 'Perfil de Escala: Datasets vs Capacidade de Hardware',
      description: 'Cruza métricas de tamanho de grafo contra capacidade de hardware.',
      durationMs: Date.now() - start,
      rowCount: rows.length,
      columns: [
        'dataset', 'area_dataset', 'qtd_vertices', 'qtd_arestas', 'tamanho_mb',
        'direcionado', 'valorado', 'ambiente', 'sistema_operacional', 'processador',
        'qtd_nucleos', 'ram_gb', 'storage_gb', 'nos_numa', 'gpu', 'tempo_benchmark_s'
      ],
      rows,
      sql: `// MongoDB Aggregation Pipeline\ndb.dataset.aggregate(${JSON.stringify(pipeline, null, 2)});`,
    };
  }

  // 6. citation_recursive_network (WITH RECURSIVE & RANK NoSQL equivalent)
  async _queryCitationRecursiveNetwork(p, start) {
    // 1. Achar o artigo raiz baseado em framework/algoritmo e maior número de citações
    const matchFilter = {};
    const pipelineCandidatos = [
      { $lookup: { from: 'avaliacao_artigo', localField: 'id', foreignField: 'artigo_id', as: 'aa' } },
      { $unwind: '$aa' },
      { $lookup: { from: 'implementacao', localField: 'aa.implementacao_id', foreignField: 'id', as: 'i' } },
      { $unwind: '$i' },
      { $lookup: { from: 'framework', localField: 'i.framework_id', foreignField: 'id', as: 'f' } },
      { $unwind: '$f' },
      { $lookup: { from: 'algoritmo', localField: 'i.algoritmo_id', foreignField: 'id', as: 'a' } },
      { $unwind: '$a' },
    ];

    if (p.framework && p.framework.trim()) {
      pipelineCandidatos.push({ $match: { 'f.nome': { $regex: p.framework.trim(), $options: 'i' } } });
    }
    if (p.algoritmo && p.algoritmo.trim()) {
      pipelineCandidatos.push({ $match: { 'a.nome': { $regex: p.algoritmo.trim(), $options: 'i' } } });
    }

    pipelineCandidatos.push(
      {
        $group: {
          _id: '$id',
          artigo_id: { $first: '$id' },
          titulo: { $first: '$titulo' },
          doi: { $first: '$doi' },
          data_publicacao: { $first: '$data_publicacao' },
          num_citacoes: { $first: '$num_citacoes' },
        },
      },
      { $sort: { num_citacoes: -1 } },
      { $limit: 1 }
    );

    const raizRes = await this.db.collection('artigo').aggregate(pipelineCandidatos).toArray();
    let raiz = raizRes[0];

    if (!raiz) {
      // Fallback para artigo mais citado geral se nenhum filtro específico coincidir
      raiz = await this.db.collection('artigo').find().sort({ num_citacoes: -1 }).limit(1).next();
    }

    if (!raiz) {
      return {
        id: 'citation_recursive_network',
        title: 'Cadeia Recursiva de Citações (WITH RECURSIVE & RANK)',
        description: 'Nenhum artigo encontrado.',
        durationMs: Date.now() - start,
        rowCount: 0,
        columns: ['nivel', 'artigo', 'citacoes', 'doi', 'data_publicacao', 'caminho_recursao'],
        rows: [],
        sql: `// Nenhum artigo encontrado`,
      };
    }

    // 2. Travessia Recursiva em Memória / Grafo até Nível 3
    const artigoMap = new Map();
    const todosArtigos = await this.db.collection('artigo').find().toArray();
    todosArtigos.forEach((a) => artigoMap.set(a.id, a));

    const relacoesCitacao = await this.db.collection('artigo_artigo').find().toArray();
    const adj = new Map();
    relacoesCitacao.forEach((r) => {
      if (!adj.has(r.artigo_citando_id)) adj.set(r.artigo_citando_id, []);
      adj.get(r.artigo_citando_id).push(r.artigo_citado_id);
    });

    const rows = [];
    const queue = [
      {
        id: raiz.id || raiz.artigo_id,
        nivel: 0,
        caminho: raiz.titulo,
        visitados: [raiz.id || raiz.artigo_id],
      },
    ];

    while (queue.length > 0) {
      const curr = queue.shift();
      const art = artigoMap.get(curr.id);

      rows.push({
        nivel: curr.nivel,
        artigo: art?.titulo || `Artigo ${curr.id}`,
        citacoes: art?.num_citacoes || 0,
        doi: art?.doi || 'N/A',
        data_publicacao: art?.data_publicacao || 'N/A',
        caminho_recursao: curr.caminho,
      });

      if (curr.nivel < 3) {
        const vizinhos = adj.get(curr.id) || [];
        for (const proxId of vizinhos) {
          if (!curr.visitados.includes(proxId)) {
            const proxArt = artigoMap.get(proxId);
            queue.push({
              id: proxId,
              nivel: curr.nivel + 1,
              caminho: `${curr.caminho} -> ${proxArt?.titulo || `Artigo ${proxId}`}`,
              visitados: [...curr.visitados, proxId],
            });
          }
        }
      }
    }

    rows.sort((a, b) => a.nivel - b.nivel || b.citacoes - a.citacoes);

    return {
      id: 'citation_recursive_network',
      title: 'Cadeia Recursiva de Citações (NoSQL Recursive Traversal & Rank)',
      description: 'Ranqueia o artigo raiz de maior impacto e percorre recursivamente a rede de referências bibliográficas até nível 3.',
      durationMs: Date.now() - start,
      rowCount: rows.length,
      columns: ['nivel', 'artigo', 'citacoes', 'doi', 'data_publicacao', 'caminho_recursao'],
      rows,
      sql: `// MongoDB Aggregation & Graph Traversal Pipeline\n// 1. Root Article Pipeline:\ndb.artigo.aggregate(${JSON.stringify(pipelineCandidatos, null, 2)});\n\n// 2. Recursive Graph Traversal on artigo_artigo (depth <= 3, cycle prevention).`,
    };
  }

  // 7. citation_loop_detection (Closed citation loop detection in NoSQL)
  async _queryCitationLoopDetection(p, start) {
    const maxDepth = Math.min(Math.max(parseInt(p.maxDepth) || 5, 2), 6);
    const artigoFiltro = p.artigo && p.artigo.trim() ? p.artigo.trim().toLowerCase() : null;

    const artigoMap = new Map();
    const todosArtigos = await this.db.collection('artigo').find().toArray();
    todosArtigos.forEach((a) => artigoMap.set(a.id, a));

    const relacoesCitacao = await this.db.collection('artigo_artigo').find().toArray();
    const adj = new Map();
    relacoesCitacao.forEach((r) => {
      if (!adj.has(r.artigo_citando_id)) adj.set(r.artigo_citando_id, []);
      adj.get(r.artigo_citando_id).push(r.artigo_citado_id);
    });

    const loops = [];
    const loopSignatures = new Set();

    for (const [idInicial, vizinhos] of adj.entries()) {
      const artIni = artigoMap.get(idInicial);
      if (!artIni) continue;

      if (artigoFiltro && !artIni.titulo.toLowerCase().includes(artigoFiltro)) {
        continue;
      }

      // BFS para encontrar ciclos que voltam para idInicial
      const queue = vizinhos.map((v) => ({
        proxId: v,
        passos: 1,
        caminhoIds: [idInicial, v],
        caminhoTitulos: `${artIni.titulo} -> ${artigoMap.get(v)?.titulo || v}`,
      }));

      while (queue.length > 0) {
        const item = queue.shift();

        if (item.proxId === idInicial) {
          // Ciclo fechado detectado!
          const sig = item.caminhoIds.slice(0, -1).sort().join('-');
          if (!loopSignatures.has(sig)) {
            loopSignatures.add(sig);
            loops.push({
              artigo_origem: artIni.titulo,
              tamanho_ciclo: item.passos,
              caminho_loop: item.caminhoTitulos,
              doi_origem: artIni.doi,
              citacoes_origem: artIni.num_citacoes,
            });
          }
          continue;
        }

        if (item.passos < maxDepth) {
          const proxVizinhos = adj.get(item.proxId) || [];
          for (const nextId of proxVizinhos) {
            if (nextId === idInicial || !item.caminhoIds.includes(nextId)) {
              const nextArt = artigoMap.get(nextId);
              queue.push({
                proxId: nextId,
                passos: item.passos + 1,
                caminhoIds: [...item.caminhoIds, nextId],
                caminhoTitulos: `${item.caminhoTitulos} -> ${nextArt?.titulo || nextId}`,
              });
            }
          }
        }
      }
    }

    loops.sort((a, b) => a.tamanho_ciclo - b.tamanho_ciclo || a.artigo_origem.localeCompare(b.artigo_origem));

    return {
      id: 'citation_loop_detection',
      title: 'Detecção de Ciclos / Loops de Citações (NoSQL Cycle Detection)',
      description: 'Expande recursivamente a rede de referências no MongoDB e projeta exclusivamente caminhos que fecham ciclos.',
      durationMs: Date.now() - start,
      rowCount: loops.length,
      columns: ['artigo_origem', 'tamanho_ciclo', 'caminho_loop', 'doi_origem', 'citacoes_origem'],
      rows: loops,
      sql: `// MongoDB Citation Graph Loop Traversal\n// Traverses artigo_artigo and filters exclusively paths where endNode == startNode\n// Max Depth: ${maxDepth}`,
    };
  }

  // 8. dataset_framework_ranking (DENSE_RANK & HAVING in NoSQL)
  async _queryDatasetFrameworkRanking(p, start) {
    const minCitacoes = parseInt(p.minCitacoes) || 0;
    const datasetFiltro = p.dataset && p.dataset.trim() ? p.dataset.trim() : null;

    const pipeline = [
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
    ];

    if (datasetFiltro) {
      pipeline.push({ $match: { 'd.nome': { $regex: datasetFiltro, $options: 'i' } } });
    }

    pipeline.push(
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
          artigos: { $addToSet: { $ifNull: ['$art.titulo', 'Sem artigo vinculado'] } },
        },
      },
      // HAVING num_citacoes >= minCitacoes
      { $match: { citacoes_artigo: { $gte: minCitacoes } } },
      { $sort: { dataset_id: 1, melhor_tempo_s: 1 } }
    );

    const rawRows = await this.db.collection('benchmark').aggregate(pipeline).toArray();

    // Calcular DENSE_RANK() por dataset
    let currentDataset = null;
    let rank = 0;
    let lastTime = null;

    const rows = rawRows.map((r) => {
      if (r.dataset_id !== currentDataset) {
        currentDataset = r.dataset_id;
        rank = 1;
        lastTime = r.melhor_tempo_s;
      } else if (r.melhor_tempo_s !== lastTime) {
        rank += 1;
        lastTime = r.melhor_tempo_s;
      }

      return {
        dataset: r.dataset,
        area_dataset: r.area_dataset,
        ranking_no_dataset: rank,
        framework: r.framework,
        linguagem: r.linguagem,
        melhor_tempo_s: r.melhor_tempo_s,
        tempo_medio_s: Number(r.tempo_medio_s.toFixed(4)),
        total_benchmarks: r.total_benchmarks,
        citacoes_artigo: r.citacoes_artigo,
        artigo_referencia: r.artigos.join(' | '),
      };
    });

    return {
      id: 'dataset_framework_ranking',
      title: 'Ranking do Melhor Framework por Dataset (NoSQL Aggregation & DENSE_RANK)',
      description: 'Cruza Datasets e Benchmarks com Frameworks, ranqueia o melhor tempo por dataset e filtra por HAVING citações no MongoDB.',
      durationMs: Date.now() - start,
      rowCount: rows.length,
      columns: [
        'dataset', 'area_dataset', 'ranking_no_dataset', 'framework', 'linguagem',
        'melhor_tempo_s', 'tempo_medio_s', 'total_benchmarks', 'citacoes_artigo', 'artigo_referencia'
      ],
      rows,
      sql: `// MongoDB Aggregation Pipeline with $group, $match (HAVING) and dense ranking\ndb.benchmark.aggregate(${JSON.stringify(pipeline, null, 2)});`,
    };
  }

  // 9. institution_researcher_productivity (GROUP BY & HAVING in NoSQL)
  async _queryInstitutionResearcherProductivity(p, start) {
    const areaFiltro = p.areaPesquisa && p.areaPesquisa.trim() ? p.areaPesquisa.trim().toLowerCase() : null;

    const pipeline = [
      { $lookup: { from: 'pesquisador', localField: 'id', foreignField: 'instituicao_id', as: 'pesquisadores' } },
      { $unwind: { path: '$pesquisadores', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'publicacao', localField: 'pesquisadores.id', foreignField: 'pesquisador_id', as: 'pubs' } },
      { $unwind: { path: '$pubs', preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'artigo', localField: 'pubs.artigo_id', foreignField: 'id', as: 'art' } },
      { $unwind: { path: '$art', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: '$id',
          instituicao: { $first: '$nome' },
          localizacao: { $first: '$localizacao' },
          pesquisadores_ids: { $addToSet: '$pesquisadores.id' },
          artigos_ids: { $addToSet: '$art.id' },
          areas_pesquisa: { $addToSet: '$pesquisadores.area_pesquisa' },
          titulos_artigos: { $addToSet: '$art.titulo' },
        },
      },
      {
        $project: {
          _id: 0,
          instituicao: 1,
          localizacao: 1,
          qtd_pesquisadores: {
            $size: {
              $filter: { input: '$pesquisadores_ids', cond: { $ne: ['$$this', null] } },
            },
          },
          qtd_artigos: {
            $size: {
              $filter: { input: '$artigos_ids', cond: { $ne: ['$$this', null] } },
            },
          },
          areas_pesquisa_array: {
            $filter: { input: '$areas_pesquisa', cond: { $ne: ['$$this', null] } },
          },
          titulos_artigos_array: {
            $filter: { input: '$titulos_artigos', cond: { $ne: ['$$this', null] } },
          },
        },
      },
    ];

    const rawRows = await this.db.collection('instituicao').aggregate(pipeline).toArray();

    // Filtrar com HAVING por área de pesquisa e calcular razão artigos/pesquisador
    const rows = rawRows
      .filter((r) => {
        if (!areaFiltro) return true;
        return r.areas_pesquisa_array.some(
          (area) => area && area.toLowerCase().includes(areaFiltro)
        );
      })
      .map((r) => {
        const pesqCount = r.qtd_pesquisadores;
        const artCount = r.qtd_artigos;
        const razao = pesqCount > 0 ? Number((artCount / pesqCount).toFixed(2)) : 0.0;

        return {
          instituicao: r.instituicao,
          localizacao: r.localizacao,
          qtd_pesquisadores: pesqCount,
          qtd_artigos: artCount,
          razao_artigos_pesquisador: razao,
          areas_pesquisa_instituicao: r.areas_pesquisa_array.join(', ') || 'Nenhuma cadastrada',
          titulos_artigos: r.titulos_artigos_array.join(' | ') || 'Nenhum artigo publicado',
        };
      })
      .sort((a, b) => b.qtd_pesquisadores - a.qtd_pesquisadores || b.qtd_artigos - a.qtd_artigos || b.razao_artigos_pesquisador - a.razao_artigos_pesquisador);

    return {
      id: 'institution_researcher_productivity',
      title: 'Produtividade por Instituição (NoSQL Group & Having)',
      description: 'Agrupa pesquisadores por instituição, calcula artigos e razão de produtividade com filtro por área em NoSQL.',
      durationMs: Date.now() - start,
      rowCount: rows.length,
      columns: [
        'instituicao', 'localizacao', 'qtd_pesquisadores', 'qtd_artigos',
        'razao_artigos_pesquisador', 'areas_pesquisa_instituicao', 'titulos_artigos'
      ],
      rows,
      sql: `// MongoDB Aggregation Pipeline with grouping, distinct arrays, and area matching\ndb.instituicao.aggregate(${JSON.stringify(pipeline, null, 2)});`,
    };
  }

  async _ensureConnected() {
    if (!this.connected || !this.db) {
      await this.connect();
    }
  }
}
