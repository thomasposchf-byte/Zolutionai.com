// Función programada: cada 10 minutos envía por correo el reporte de las conversaciones con Zoe
// que llevan 15 minutos sin actividad. El correo lo manda Netlify Forms (formulario "conversacion-zoe").
// Solo corre en la versión publicada del sitio.

import { getStore } from '@netlify/blobs';
import { claudeFromEnv } from '../../src/lib/claude.mjs';
import { processReports, STORE } from '../../src/lib/reportes.mjs';
import { SITE } from '../../src/data/site.mjs';

export default async () => {
  const store = getStore({ name: STORE, consistency: 'strong' });
  const claude = claudeFromEnv({ timeout: 20_000 });
  const result = await processReports({
    store,
    client: claude?.client ?? null,
    model: claude?.model,
    direct: claude?.direct,
    siteUrl: SITE.url,
  });
  console.log('reportes de Zoe', JSON.stringify(result));
};

export const config = { schedule: '*/10 * * * *' };
