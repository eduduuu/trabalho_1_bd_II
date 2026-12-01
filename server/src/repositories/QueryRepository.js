import { getDatabaseAdapter } from '../config/db.js';
import { cached } from '../config/cache.js';

export class QueryRepository {
  get adapter() {
    return getDatabaseAdapter();
  }

  _key(name) {
    return `${this.adapter.getAdapterName()}:${name}`;
  }

  async runComplexQuery(queryId, params) {
    return await this.adapter.executeComplexQuery(queryId, params);
  }

  async runRawQuery(sql, params) {
    return await this.adapter.rawQuery(sql, params);
  }

  async getMetadata() {
    return await cached(this._key('metadata'), () => this.adapter.getEntitiesMetadata());
  }

  async getDashboardInsights() {
    return await cached(this._key('insights'), () => this.adapter.getDashboardInsights());
  }

  async getForeignKeysLookup() {
    return await cached(this._key('lookups'), () => this.adapter.getForeignKeysLookup());
  }

  async getStatus() {
    const isConn = await this.adapter.isConnected();
    const adapterName = this.adapter.getAdapterName();
    return {
      connected: isConn,
      adapter: adapterName,
      type: process.env.DB_ADAPTER || 'postgres',
    };
  }
}
