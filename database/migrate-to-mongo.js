import pg from 'pg';
import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carregar variáveis de ambiente
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../server/.env') });

const pgUri = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/graphdb';

if (!pgUri) {
  console.error('ERRO: DATABASE_URL ou DATABASE_URL_UNPOOLED não configurada.');
  process.exit(1);
}

const TABLES = [
  'Pessoa',
  'Instituicao',
  'Artigo',
  'Framework',
  'Algoritmo',
  'Complexidade',
  'Estrutura_de_Dados',
  'Tecnica_de_Otimizacao',
  'Aplicacao',
  'Pesquisador',
  'Dataset',
  'Ambiente_de_Execucao',
  'Veiculo',
  'Implementacao',
  'Publicacao',
  'Benchmark',
  'Avaliacao_Artigo',
  'Avaliacao_Dataset',
  'Aplicacao_Tecnica_Otimizacao',
  'Implementacao_Estrutura_Dados',
  'Implementacao_Aplicacao',
  'Utilizacao_Aplicacao',
  'Aplicacao_Aplicacao',
  'Artigo_Artigo',
];

async function migrate() {
  console.log('====================================================');
  console.log('🔄 Iniciando Migração: PostgreSQL (Neon) ➔ MongoDB (NoSQL)');
  console.log('====================================================');
  console.log(`📡 Origem (PostgreSQL): ${pgUri.split('@')[1] || 'PostgreSQL configurado'}`);
  console.log(`🍃 Destino (MongoDB):    ${mongoUri}`);
  console.log('');

  const pgClient = new pg.Client({
    connectionString: pgUri,
    ssl: { rejectUnauthorized: false },
  });

  const mongoClient = new MongoClient(mongoUri);

  try {
    console.log('🔌 Conectando ao PostgreSQL...');
    await pgClient.connect();
    console.log('✅ PostgreSQL conectado com sucesso.');

    console.log('🔌 Conectando ao MongoDB...');
    await mongoClient.connect();
    console.log('✅ MongoDB conectado com sucesso.');

    const dbName = mongoUri.split('/').pop().split('?')[0] || 'graphdb';
    const db = mongoClient.db(dbName);

    console.log(`\n📦 Migrando 24 entidades para a base de dados "${dbName}"...\n`);

    const summary = [];

    for (const table of TABLES) {
      const colName = table.toLowerCase();
      const col = db.collection(colName);

      // Ler dados do PostgreSQL (tabelas no Postgres são minúsculas)
      const query = `SELECT * FROM "${table.toLowerCase()}";`;
      const res = await pgClient.query(query);
      const rows = res.rows;

      // Limpar coleção existente antes de migrar
      await col.deleteMany({});

      if (rows.length > 0) {
        // Normalização de dados para BSON
        const DO_NOT_CONVERT = new Set(['cpf', 'doi', 'versao', 'orcid', 'pseudocodigo', 'link_documentacao', 'diagrama']);
        const docs = rows.map((row) => {
          const doc = { ...row };
          for (const [k, v] of Object.entries(doc)) {
            if (v instanceof Date) {
              doc[k] = v.toISOString().split('T')[0];
            } else if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim()) && !DO_NOT_CONVERT.has(k)) {
              doc[k] = Number(v);
            }
          }
          return doc;
        });

        await col.insertMany(docs);

        // Criar índices estratégicos
        if (rows[0].hasOwnProperty('id')) {
          await col.createIndex({ id: 1 }, { unique: true });
        }
        if (colName === 'artigo_artigo') {
          await col.createIndex({ artigo_citando_id: 1 });
          await col.createIndex({ artigo_citado_id: 1 });
        }
        if (colName === 'benchmark') {
          await col.createIndex({ dataset_id: 1 });
          await col.createIndex({ implementacao_id: 1 });
          await col.createIndex({ ambiente_id: 1 });
          await col.createIndex({ tempo: 1 });
        }
        if (colName === 'implementacao') {
          await col.createIndex({ framework_id: 1 });
          await col.createIndex({ algoritmo_id: 1 });
        }
        if (colName === 'pesquisador') {
          await col.createIndex({ pessoa_id: 1 });
          await col.createIndex({ instituicao_id: 1 });
        }
        if (colName === 'publicacao') {
          await col.createIndex({ artigo_id: 1 });
          await col.createIndex({ pesquisador_id: 1 });
          await col.createIndex({ veiculo_id: 1 });
        }
      }

      summary.push({ tabela: table, colecao: colName, total: rows.length });
      console.log(`  ✓ [${table}] ➔ "${colName}": ${rows.length} documentos migrados.`);
    }

    console.log('\n====================================================');
    console.log('🎉 Migração Concluída com Sucesso!');
    console.log(`📊 Total de 24 coleções criadas e indexadas no MongoDB.`);
    const totalDocs = summary.reduce((acc, s) => acc + s.total, 0);
    console.log(`📄 Total de documentos migrados: ${totalDocs}`);
    console.log('====================================================\n');
  } catch (err) {
    console.error('❌ Falha na migração:', err);
    process.exit(1);
  } finally {
    await pgClient.end();
    await mongoClient.close();
  }
}

migrate();
