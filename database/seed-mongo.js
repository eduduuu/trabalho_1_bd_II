import { MongoClient } from 'mongodb';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carregar variáveis de ambiente
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../server/.env') });

const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/graphdb';

async function seedMongo() {
  console.log('====================================================');
  console.log('Povoamento Direto do MongoDB (Modo NoSQL Standalone)');
  console.log('====================================================');
  console.log(`Conectando ao MongoDB: ${mongoUri}`);

  const seedFile = path.resolve(__dirname, 'mongo-seed-data.json');
  if (!fs.existsSync(seedFile)) {
    console.error(`[ERRO] Arquivo de semente "${seedFile}" nao encontrado.`);
    process.exit(1);
  }

  const rawData = fs.readFileSync(seedFile, 'utf-8');
  const collectionsData = JSON.parse(rawData);

  const client = new MongoClient(mongoUri);

  try {
    await client.connect();
    console.log('[OK] Conectado com sucesso ao MongoDB.');

    const dbName = mongoUri.split('/').pop().split('?')[0] || 'graphdb';
    const db = client.db(dbName);
    console.log(`Inicializando base de dados "${dbName}"...\n`);

    let totalDocs = 0;
    const collections = Object.keys(collectionsData);

    for (const colName of collections) {
      const col = db.collection(colName);
      const docs = collectionsData[colName];

      // Limpar coleção existente
      await col.deleteMany({});

      if (docs && docs.length > 0) {
        await col.insertMany(docs);
        totalDocs += docs.length;

        // Criar índices essenciais
        if (docs[0].hasOwnProperty('id')) {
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

      console.log(`  - Colecao "${colName}": ${docs.length} documentos inseridos e indexados.`);
    }

    console.log('\n====================================================');
    console.log('Povoamento Concluido com Sucesso.');
    console.log(`Total: ${collections.length} colecoes criadas no MongoDB.`);
    console.log(`Total de documentos inseridos: ${totalDocs}`);
    console.log('====================================================\n');
  } catch (err) {
    console.error('[ERRO] Falha no povoamento do MongoDB:', err);
    process.exit(1);
  } finally {
    await client.close();
  }
}

seedMongo();
