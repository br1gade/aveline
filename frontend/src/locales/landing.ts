import { loadGroup } from './load';

/** The front page's words (`bundles/landing.*.ts`), apart from the other public pages'. */
await loadGroup('landing');
