import { Authentication } from "./authentication";
import { HttpHandler } from "./http-handler";

export interface CategoryNode {
  id: number;
  label: string;
  fullIdPath: string;
  active: boolean;
}

export class Fields {
  private categoryCache = new Map<string, Promise<CategoryNode[]>>();

  constructor(
    private http: HttpHandler,
    private auth: Authentication
  ) {}

  /**
   * Root level category nodes of a CATEGORY field (the same endpoint Grispi's admin panel uses).
   */
  getCategories(fieldKey: string): Promise<CategoryNode[]> {
    if (!this.categoryCache.has(fieldKey)) {
      const request = this.http
        .send<CategoryNode[]>(`fields/${fieldKey}/categories`, {
          method: "GET",
          headers: this.auth.headers,
        })
        .then((nodes) => nodes ?? []);

      // Don't keep failures around, the next send can try again
      request.catch(() => this.categoryCache.delete(fieldKey));
      this.categoryCache.set(fieldKey, request);
    }

    return this.categoryCache.get(fieldKey)!;
  }
}
