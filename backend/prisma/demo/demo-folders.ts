import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/infrastructure/prisma/prisma.service';
import { RequestCaseFolder } from '../../src/subsystems/cases/core/application/use-cases/case/request-case-folder.use-case';
import {
  CASE_FOLDER_STATE,
  CaseFolderStatePort,
} from '../../src/subsystems/cases/core/domain/ports/case/case-folder-state.port';
import { DOCUMENT_STORAGE } from '../../src/subsystems/documents/core/domain/ports/document-storage.port';
import { InMemoryDocumentStorage } from '../../src/subsystems/documents/infrastructure/storage/in-memory/in-memory-document-storage';
import { DEMO_CASES } from './demo-data';

/*
 * Crea en Drive la carpeta de las causas de la demo marcadas con `withFolder`.
 *
 * Va aparte de `demo-seed.ts` porque la carpeta tiene que existir en Drive: no
 * alcanza con insertar filas. No tiene lógica propia: arranca la aplicación sin
 * servidor HTTP y usa el mismo caso de uso que `POST /cases/{caseId}/folder`.
 * Corre después de la seed y con el backend ya levantado (`make demo-reset`).
 *
 * Es idempotente sobre la misma base. Después de vaciarla, en cambio, crea otra
 * carpeta: la de una causa no se adopta aunque ya haya una con ese nombre.
 *
 * Si Drive falla avisa y sigue (D-60): se reintenta desde la causa.
 */

/** Cuánto se espera a una carpeta que superó el límite del caso de uso. */
const MAX_WAIT_MS = 60_000;

async function main(): Promise<void> {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error(`Las carpetas de la demo se crean sólo con NODE_ENV=development (actual: ${process.env.NODE_ENV ?? 'sin definir'}).`);
  }
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['warn', 'error'] });
  try {
    // En memoria quedarían en la base ids de carpetas que no existen en ningún Drive.
    if (app.get(DOCUMENT_STORAGE) instanceof InMemoryDocumentStorage) {
      console.warn('Demo: sin credenciales de Google Drive (GOOGLE_OAUTH_*), no se crean carpetas.');
      return;
    }
    const prisma = app.get(PrismaService);
    const requestFolder = app.get(RequestCaseFolder);
    const folderState = app.get<CaseFolderStatePort>(CASE_FOLDER_STATE);

    for (const data of DEMO_CASES.filter((c) => c.withFolder)) {
      const row = await prisma.case.findFirst({
        where: { sacNumber: data.sac, active: true },
        select: { id: true },
      });
      if (!row) {
        throw new Error(`La causa ${data.key} (SAC ${data.sac}) no está en la base. Corré antes la seed de la demo.`);
      }

      let { folder } = await requestFolder.execute({ caseId: row.id, copyTemplates: false });
      // Cerrar la app con la carpeta a medio crear dejaría la causa en CREATING para siempre.
      const limit = Date.now() + MAX_WAIT_MS;
      while (folder?.status === 'CREATING' && Date.now() < limit) {
        await new Promise((resolve) => setTimeout(resolve, 1_000));
        folder = await folderState.find(row.id);
      }

      if (folder?.status === 'CREATED') {
        console.log(`Demo: carpeta de "${data.caption}" en ${folder.path} (${folder.url}).`);
      } else {
        console.warn(`Demo: la carpeta de "${data.caption}" quedó en ${folder?.status ?? 'sin estado'}. Reintentá desde la causa.`);
      }
    }
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
