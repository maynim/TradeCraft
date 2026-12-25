import type { Database } from './catalog/model';
import { mount } from './ui/app.js';

declare const db: Database;
mount(db);
