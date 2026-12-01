import { Authentication } from "./authentication";
import { Fields } from "./fields";
import { HttpHandler } from "./http-handler";
import { Tickets } from "./tickets";

export class GrispiAPI {
  readonly http: HttpHandler;
  readonly authentication: Authentication;
  readonly tickets: Tickets;
  readonly fields: Fields;

  constructor() {
    this.http = new HttpHandler();
    this.authentication = new Authentication(this.http);
    this.tickets = new Tickets(this.http, this.authentication);
    this.fields = new Fields(this.http, this.authentication);
  }
}

export const grispiAPI = new GrispiAPI();
