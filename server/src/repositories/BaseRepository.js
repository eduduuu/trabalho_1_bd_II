import { getDatabaseAdapter } from '../config/db.js';
import { invalidateCache } from '../config/cache.js';

export class BaseRepository {
  constructor(entityName) {
    this.entityName = entityName;
  }

  get adapter() {
    return getDatabaseAdapter();
  }

  async getAll(options) {
    return await this.adapter.findAll(this.entityName, options);
  }

  async getById(id) {
    return await this.adapter.findById(this.entityName, id);
  }

  async create(data) {
    const result = await this.adapter.create(this.entityName, data);
    invalidateCache();
    return result;
  }

  async update(id, data) {
    const result = await this.adapter.update(this.entityName, id, data);
    invalidateCache();
    return result;
  }

  async delete(id) {
    const result = await this.adapter.delete(this.entityName, id);
    invalidateCache();
    return result;
  }
}
