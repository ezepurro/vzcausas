// Corre fuera de Nest: nada cargó `.env` por nosotros (ver `populate/populate.ts`).
import 'dotenv/config';
import { PrismaClient } from '../../src/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import {
  INITIAL_STATE_NAME,
  INTERRUPTIVE_ACTS,
  LEGAL_QUALIFICATIONS,
  PRESCRIBED_STATE_NAME,
  PROCEDURAL_STATES,
} from '../populate/legal-parameters';
import { CLIENT_FIRST_NAMES, CLIENT_LAST_NAMES, NEIGHBOURHOODS, STREETS } from '../populate/people';
import { SYSTEM_STATES, upsertProceduralState } from '../procedural-states';
import {
  DEMO_CASES,
  DEMO_CLIENTS,
  DEMO_USERS,
  DemoCase,
  DemoJurisdiction,
  EXPECTED_CASES,
  REMOVAL_BY_USERNAME,
  SOSA_CONTACT,
  TOTAL_CLIENTS,
} from './demo-data';

/*
 * Carga la base de la demo (plan de la seed de la demo, §8): usuarios,
 * abogados, clientes y 16 causas con sus actos, escritos en `demo-data.ts`.
 * Sólo inserta; no toca el populate ni el esquema.
 *
 *   npx ts-node --transpile-only prisma/demo/demo-seed.ts          carga la base
 *   npx ts-node --transpile-only prisma/demo/demo-seed.ts --check  arma y valida el plan, sin base
 *
 * Corre después de `prisma migrate reset` y del seed esencial (`make demo-reset`).
 * Sólo con NODE_ENV=development y sobre una base sin causas: una base con
 * cuentas de contraseña conocida no debe existir en ningún otro entorno.
 */

const DEMO_PASSWORD = 'admin123';
const DAY_MS = 24 * 60 * 60 * 1000;

// ─── Fechas (mismas reglas que `populate/cases.ts` y la calculadora de la app) ──

function civilDate(iso: string): Date {
  const date = new Date(`${iso}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || Number.isNaN(date.getTime())) {
    throw new Error(`"${iso}" no es una fecha YYYY-MM-DD.`);
  }
  return date;
}

const addDays = (date: Date, days: number): Date => new Date(date.getTime() + days * DAY_MS);
const isWeekday = (date: Date): boolean => date.getUTCDay() !== 0 && date.getUTCDay() !== 6;
const isoOf = (date: Date): string => date.toISOString().slice(0, 10);

/** Se cuenta desde el día siguiente; sábados y domingos no cuentan (P-02). */
function shiftBusinessDays(date: Date, days: number): Date {
  const step = days >= 0 ? 1 : -1;
  let current = date;
  for (let remaining = Math.abs(days); remaining > 0; ) {
    current = addDays(current, step);
    if (isWeekday(current)) remaining--;
  }
  return current;
}

function weekdayOnOrBefore(date: Date): Date {
  let current = date;
  while (!isWeekday(current)) current = addDays(current, -1);
  return current;
}

/** Como `addPrescriptionMonths` (`prescription.ts`): un mes más corto cae en su último día. */
function addMonths(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

/** Como `prescriptionStartsOn` (D-113): un acto interruptivo reinicia el plazo sólo antes de su vencimiento y de la declaración. */
function prescriptionStartsOn(offenseDate: Date, months: number, actDates: readonly Date[], declaredOn: Date | null): Date {
  let startsOn = offenseDate;
  for (const actDate of [...actDates].sort((a, b) => a.getTime() - b.getTime())) {
    const expiresOn = addMonths(startsOn, months);
    if (actDate >= startsOn && actDate < expiresOn && (declaredOn === null || actDate < declaredOn)) startsOn = actDate;
  }
  return startsOn;
}

/** Fecha civil a una hora de Córdoba (UTC−3), para los timestamps. */
const atHour = (date: Date, hour: number): Date => new Date(date.getTime() + (hour + 3) * 60 * 60 * 1000);

// ─── Plan en memoria ─────────────────────────────────────────────────────────

interface PlannedAct {
  stateName: string | null;
  customState: string | null;
  actDate: Date;
  notificationDate: Date | null;
  timeLimitDays: number;
  dayType: 'NONE' | 'BUSINESS' | 'CONSECUTIVE';
  countsFrom: Date;
  computedDueDate: Date | null;
  notes: string | null;
  interruptive: boolean;
}

interface PlannedCase {
  data: DemoCase;
  startDate: Date;
  acts: PlannedAct[];
  offenseDate: Date | null;
  interruptiveActs: { name: string; actDate: Date }[];
  declaredOn: Date | null;
  harmfulActDate: Date | null;
  orphanSince: Date | null;
}

const stateIndex = new Map(PROCEDURAL_STATES.map((s) => [`${s.jurisdiction}:${s.name}`, s]));

function planAct(jurisdiction: DemoJurisdiction, act: DemoCase['acts'][number], demoDay: Date, where: string): PlannedAct {
  if ((act.state === undefined) === (act.custom === undefined)) {
    throw new Error(`${where}: un acto lleva "state" o "custom", uno solo.`);
  }
  let timeLimitDays = 0;
  let dayType: PlannedAct['dayType'] = 'NONE';
  if (act.state !== undefined) {
    const state = stateIndex.get(`${jurisdiction}:${act.state}`);
    if (!state) throw new Error(`${where}: "${act.state}" no es un estado de ${jurisdiction}.`);
    timeLimitDays = state.timeLimitDays;
    dayType = state.dayType;
  }
  const opensTerm = timeLimitDays > 0;

  let actDate: Date;
  let notificationDate: Date | null = null;
  if (act.dueIn !== undefined) {
    if (!opensTerm) throw new Error(`${where}: "${act.state}" no abre plazo, no puede llevar dueIn.`);
    // El plazo cuenta desde `countsFrom` y vence `dueIn` días hábiles desde la demo.
    const countsFrom = shiftBusinessDays(shiftBusinessDays(demoDay, act.dueIn), -timeLimitDays);
    if (jurisdiction === 'ADMINISTRATIVE') {
      notificationDate = countsFrom; // RN6: cuenta desde la notificación.
      actDate = shiftBusinessDays(countsFrom, -1);
    } else {
      actDate = countsFrom;
    }
  } else {
    if (!act.date) throw new Error(`${where}: falta "date" o "dueIn".`);
    actDate = civilDate(act.date);
    if (jurisdiction === 'ADMINISTRATIVE' && opensTerm) notificationDate = civilDate(act.notified ?? act.date);
  }

  const countsFrom = notificationDate ?? actDate;
  return {
    stateName: act.state ?? null,
    customState: act.custom ?? null,
    actDate,
    notificationDate,
    timeLimitDays,
    dayType,
    countsFrom,
    computedDueDate: opensTerm ? shiftBusinessDays(countsFrom, timeLimitDays) : null,
    notes: act.notes ?? null,
    interruptive: act.state !== undefined && INTERRUPTIVE_ACTS.some((i) => i.withState === act.state),
  };
}

export function buildPlan(demoDay: Date): PlannedCase[] {
  const problems: string[] = [];
  const plan = DEMO_CASES.map((data): PlannedCase => {
    const where = `${data.key}`;
    const acts = data.acts.map((act, i) => planAct(data.jurisdiction, act, demoDay, `${where} acto ${i + 1}`));
    const harmful = data.harmfulAct;
    const harmfulActDate = harmful
      ? harmful.dueIn !== undefined
        ? shiftBusinessDays(demoDay, harmful.dueIn - 15) // 15 días hábiles de plazo (art. 2 inc. e Ley 4915)
        : civilDate(harmful.date!)
      : null;
    const plannedCase: PlannedCase = {
      data,
      startDate: civilDate(data.startDate),
      acts,
      offenseDate: data.offense ? civilDate(data.offense.date) : null,
      interruptiveActs: (data.interruptiveActs ?? []).map((a) => ({ name: a.name, actDate: civilDate(a.date) })),
      declaredOn: data.declaration ? civilDate(data.declaration.date) : null,
      harmfulActDate,
      orphanSince: data.orphan ? civilDate(data.orphan.since) : null,
    };

    // Reglas que la app aplica al registrar lo mismo: un fallo acá es un error de los datos.
    acts.forEach((act, i) => {
      if (!isWeekday(act.actDate)) problems.push(`${where}: acto ${i + 1} cae en fin de semana (${isoOf(act.actDate)}).`);
      if (act.actDate > demoDay) problems.push(`${where}: acto ${i + 1} posterior a la demo (${isoOf(act.actDate)}).`);
      if (i > 0 && act.actDate < acts[i - 1].actDate) problems.push(`${where}: acto ${i + 1} anterior al acto previo.`);
      if (act.notificationDate && (act.notificationDate < act.actDate || act.notificationDate > demoDay)) {
        problems.push(`${where}: acto ${i + 1} con notificación fuera de rango.`);
      }
      if (i > 0 && acts[i - 1].notificationDate && act.actDate < acts[i - 1].notificationDate!) {
        problems.push(`${where}: acto ${i + 1} anterior a la notificación del acto previo.`);
      }
      if (act.dayType !== 'NONE' && act.timeLimitDays === 0) problems.push(`${where}: acto ${i + 1} con tipo de día y sin plazo.`);
    });
    if (data.acts.some((a, i) => a.dueIn !== undefined && i !== data.acts.length - 1)) {
      problems.push(`${where}: sólo el último acto lleva dueIn.`);
    }
    if (acts.length > 0 && plannedCase.startDate > acts[0].actDate) problems.push(`${where}: la causa empieza después de su primer acto.`);
    if (plannedCase.offenseDate && plannedCase.offenseDate > plannedCase.startDate) problems.push(`${where}: el hecho es posterior al inicio de la causa.`);
    if (plannedCase.declaredOn && acts.length > 0 && plannedCase.declaredOn < acts[acts.length - 1].actDate) {
      problems.push(`${where}: prescripción declarada antes del último acto.`);
    }
    if (data.jurisdiction === 'CRIMINAL' && !data.offense) problems.push(`${where}: una causa penal lleva calificación.`);
    if (data.jurisdiction !== 'CRIMINAL' && (data.offense || data.declaration)) problems.push(`${where}: sólo el fuero penal lleva calificación y prescripción.`);
    if (data.jurisdiction !== 'AMPARO' && data.harmfulAct) problems.push(`${where}: sólo el amparo lleva acto lesivo.`);
    if (data.jurisdiction === 'ADMINISTRATIVE' && data.role === 'ACTORA') problems.push(`${where}: rol incompatible con el fuero.`);
    if (data.offense && !LEGAL_QUALIFICATIONS.some((q) => q.name === data.offense!.qualification)) {
      problems.push(`${where}: calificación desconocida "${data.offense.qualification}".`);
    }
    if (!DEMO_CLIENTS.some((c) => c.key === data.client)) problems.push(`${where}: cliente desconocido "${data.client}".`);
    if (data.lawyer !== null && !DEMO_USERS.some((u) => u.username === data.lawyer && u.registrationNumber)) {
      problems.push(`${where}: responsable desconocido "${data.lawyer}".`);
    }
    if ((data.lawyer === null) !== (data.orphan !== undefined)) problems.push(`${where}: huérfana y responsable son excluyentes.`);
    return plannedCase;
  });

  if (plan.length !== EXPECTED_CASES) problems.push(`Hay ${plan.length} causas y se esperaban ${EXPECTED_CASES}.`);
  const sacs = plan.map((c) => c.data.sac);
  if (new Set(sacs).size !== sacs.length) problems.push('SAC repetido entre causas.');
  if (problems.length > 0) throw new Error(`Los datos de la demo son inconsistentes:\n  ${problems.join('\n  ')}`);
  return plan;
}

// ─── Clientes ────────────────────────────────────────────────────────────────

interface PlannedClient {
  key: string | null;
  lastName: string;
  firstName: string;
  dni: string;
  address: string;
  phone: string;
  clientSince: Date;
}

/** Los clientes de `demo-data.ts` y, hasta `TOTAL_CLIENTS`, otros sin causas, en orden fijo. */
function planClients(plan: PlannedCase[], demoDay: Date): PlannedClient[] {
  const contact = (i: number) => ({
    address: `${STREETS[(i * 5) % STREETS.length]} ${80 + ((i * 313) % 4700)}, B° ${NEIGHBOURHOODS[(i * 3) % NEIGHBOURHOODS.length]}, Córdoba`,
    phone: `351 ${150 + ((i * 37) % 650)}-${String(1000 + ((i * 731) % 9000))}`,
  });
  const clients: PlannedClient[] = DEMO_CLIENTS.map((c, i) => {
    const own = plan.find((p) => p.data.client === c.key);
    const isSosa = c.key === 'sosa';
    return {
      key: c.key,
      lastName: c.lastName,
      firstName: c.firstName,
      dni: c.dni,
      ...(isSosa ? SOSA_CONTACT : contact(i)),
      // SOSA se da de alta pocos días antes; el resto, poco antes de su causa.
      clientSince: isSosa ? civilDate('2026-11-20') : addDays(own!.startDate, -3),
    };
  });

  const taken = new Set(clients.map((c) => `${c.lastName}|${c.firstName}`));
  for (let i = 0; clients.length < TOTAL_CLIENTS; i++) {
    const lastName = CLIENT_LAST_NAMES[(i * 7 + 3) % CLIENT_LAST_NAMES.length];
    const firstName = CLIENT_FIRST_NAMES[(i * 11 + 5) % CLIENT_FIRST_NAMES.length];
    if (taken.has(`${lastName}|${firstName}`)) continue;
    taken.add(`${lastName}|${firstName}`);
    clients.push({
      key: null,
      lastName,
      firstName,
      dni: String(14_100_000 + i * 137_311),
      ...contact(100 + i),
      clientSince: weekdayOnOrBefore(addDays(demoDay, -15 - i * 9)),
    });
  }
  return clients;
}

// ─── Escritura ───────────────────────────────────────────────────────────────

async function assertSeeded(prisma: PrismaClient): Promise<void> {
  const roles = await prisma.role.count();
  const systemStates = await prisma.proceduralState.count({
    where: { isActive: true, OR: [{ isInitial: true }, { isPrescribed: true }] },
  });
  if (roles === 0 || systemStates < SYSTEM_STATES.length) {
    throw new Error('Demo: el seed esencial no corrió. Corré `npx prisma db seed` (make seed) primero.');
  }
}

async function seedPeople(prisma: PrismaClient): Promise<Map<string, { userId: number; lawyerId: number | null }>> {
  const hash = await bcrypt.hash(DEMO_PASSWORD, Number(process.env.BCRYPT_COST ?? 12));
  // Villalba no ingresa: una contraseña que nadie conoce.
  const unusableHash = await bcrypt.hash(randomBytes(24).toString('hex'), Number(process.env.BCRYPT_COST ?? 12));

  const ids = new Map<string, { userId: number; lawyerId: number | null }>();
  for (const user of DEMO_USERS) {
    // D-25 / Q-07: ADMINISTRATOR o LAWYER lleva matrícula; una cuenta sin esos roles, no.
    const needsLawyer = user.roles.includes('ADMINISTRATOR') || user.roles.includes('LAWYER');
    if (needsLawyer !== (user.registrationNumber !== undefined)) {
      throw new Error(`Usuario ${user.username}: roles y matrícula no coinciden (D-25).`);
    }
    const removedAt = user.removedOn ? atHour(civilDate(user.removedOn), 11) : null;

    let lawyerId: number | null = null;
    if (user.registrationNumber !== undefined) {
      const lawyer = await prisma.lawyer.create({
        data: {
          lastName: user.lastName,
          firstName: user.firstName,
          registrationNumber: user.registrationNumber,
          active: removedAt === null,
        },
      });
      lawyerId = lawyer.id;
    }

    const row = await prisma.user.create({
      data: {
        username: user.username,
        lastName: user.lastName,
        firstName: user.firstName,
        email: user.email,
        passwordHash: removedAt ? unusableHash : hash,
        lawyerId,
        active: removedAt === null,
        deletedAt: removedAt,
      },
    });
    const roles = await prisma.role.findMany({ where: { name: { in: [...user.roles] } } });
    if (roles.length !== user.roles.length) throw new Error(`Faltan roles en la base para ${user.username}.`);
    await prisma.userRole.createMany({ data: roles.map((role) => ({ userId: row.id, roleId: role.id })) });
    ids.set(user.username, { userId: row.id, lawyerId });
  }
  console.log(`Demo: ${DEMO_USERS.length} usuarios (${DEMO_USERS.filter((u) => !u.removedOn).length} vigentes), contraseña ${DEMO_PASSWORD}.`);
  return ids;
}

async function main(): Promise<void> {
  const demoDay = civilDate(process.env.SEED_PRESENTATION_DATE ?? '2026-12-01');
  const plan = buildPlan(demoDay);

  if (process.argv.includes('--check')) {
    for (const p of plan) {
      const last = p.acts[p.acts.length - 1];
      const dueDate = last ? last.computedDueDate : p.harmfulActDate ? shiftBusinessDays(p.harmfulActDate, 15) : null;
      let offset = '';
      if (dueDate) {
        let n = 0;
        for (let d = demoDay; d.getTime() !== dueDate.getTime(); ) {
          d = addDays(d, dueDate > demoDay ? 1 : -1);
          if (isWeekday(d)) n += dueDate > demoDay ? 1 : -1;
        }
        offset = `vence ${isoOf(dueDate)} (${n >= 0 ? '+' : ''}${n})`;
      }
      console.log(`  ${p.data.key.padEnd(26)} ${(p.data.lawyer ?? 'sin asignar').padEnd(18)} ${offset || 'sin plazo'}`);
    }
    console.log(`Demo (--check): ${plan.length} causas válidas para ${isoOf(demoDay)}.`);
    return;
  }

  if (process.env.NODE_ENV !== 'development') {
    throw new Error(`La seed de la demo corre sólo con NODE_ENV=development (actual: ${process.env.NODE_ENV ?? 'sin definir'}).`);
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL no está definida. Revisá backend/.env (o el entorno del contenedor).');

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    await assertSeeded(prisma);
    // La demo se planifica entera: se carga sólo en una base sin causas.
    if ((await prisma.case.count()) > 0) {
      throw new Error('La base ya tiene causas. Recreala con `make demo-reset` (o `make db-reset`) antes de cargar la demo.');
    }

    // Tabla de estados y calificaciones de muestra: las mismas del populate, importadas.
    const samples = PROCEDURAL_STATES.filter((s) => !s.isInitial && !s.isPrescribed);
    for (const state of samples) await upsertProceduralState(prisma, state);
    console.log(`Demo: ${samples.length} estados procesales de muestra.`);

    const qualificationIds = new Map<string, number>();
    for (const q of LEGAL_QUALIFICATIONS) {
      const row = await prisma.legalQualification.create({ data: { name: q.name, prescriptionMonths: q.prescriptionMonths } });
      qualificationIds.set(q.name, row.id);
    }
    const monthsOf = new Map(LEGAL_QUALIFICATIONS.map((q) => [q.name, q.prescriptionMonths]));

    const people = await seedPeople(prisma);
    const userOf = (username: string) => {
      const found = people.get(username);
      if (!found) throw new Error(`Usuario "${username}" no cargado.`);
      return found;
    };

    const clientIds = new Map<string, number>();
    for (const client of planClients(plan, demoDay)) {
      const row = await prisma.client.create({
        data: {
          lastName: client.lastName,
          firstName: client.firstName,
          documentType: 'DNI',
          documentNumber: client.dni,
          address: client.address,
          phone: client.phone,
          email: null,
          clientSince: client.clientSince,
        },
      });
      if (client.key) clientIds.set(client.key, row.id);
    }
    console.log(`Demo: ${TOTAL_CLIENTS} clientes.`);

    const jurisdictions = new Map<string, number>();
    for (const row of await prisma.jurisdiction.findMany()) jurisdictions.set(row.name, row.jurisdictionId);
    const stateIds = new Map<string, number>();
    for (const row of await prisma.proceduralState.findMany({ where: { isActive: true }, include: { jurisdiction: true } })) {
      stateIds.set(`${row.jurisdiction.name}:${row.name}`, row.stateId);
    }
    const stateId = (jurisdiction: string, name: string): number => {
      const id = stateIds.get(`${jurisdiction}:${name}`);
      if (id === undefined) throw new Error(`El estado "${name}" de ${jurisdiction} no está en la base.`);
      return id;
    };

    for (const planned of plan) {
      const { data } = planned;
      // Quien registra: el responsable, o —en una huérfana— quien lo era (Villalba).
      const author = userOf(data.lawyer ?? data.orphan!.previousLawyer);
      const isAmparo = data.jurisdiction === 'AMPARO';

      await prisma.$transaction(async (tx) => {
        const created = await tx.case.create({
          data: {
            sacNumber: data.sac,
            caption: data.caption,
            court: data.court,
            jurisdictionId: jurisdictions.get(data.jurisdiction)!,
            proceduralRole: data.role,
            instructorName: data.instructor?.name ?? null,
            instructorPhone: data.instructor?.phone ?? null,
            instructorExtension: data.instructor?.extension ?? null,
            counterparty: data.counterparty ?? null,
            subjectMatter: data.subjectMatter ?? null,
            clientId: clientIds.get(data.client)!,
            responsibleLawyerId: data.lawyer === null ? null : author.lawyerId,
            orphanedAt: planned.orphanSince ? atHour(planned.orphanSince, 11) : null,
            startDate: planned.startDate,
            // Datos de cada fuero (D-67): NULL fuera del propio, como los guarda la app.
            clientDetained: data.jurisdiction === 'CRIMINAL' ? (data.clientDetained ?? false) : null,
            injunctionGranted: isAmparo ? (data.injunctionGranted ?? false) : null,
            harmfulActDate: planned.harmfulActDate,
            harmfulActRenews: isAmparo ? false : null,
            harmfulActRenewalDays: null,
            harmfulActTermDays: planned.harmfulActDate ? 15 : null,
            harmfulActTermDayType: planned.harmfulActDate ? 'BUSINESS' : null,
            administrativeRemedyExhaustedOn: null,
            courtFeePaid: data.courtFeePaid,
            // Una causa nace en el estado inicial; sus actos la sacan de ahí.
            currentStateId: stateId(data.jurisdiction, INITIAL_STATE_NAME),
            createdByUserId: author.userId,
            createdAt: atHour(addDays(planned.startDate, 1), 10),
          },
        });

        if (data.offense && planned.offenseDate) {
          const months = monthsOf.get(data.offense.qualification)!;
          const startsOn = prescriptionStartsOn(
            planned.offenseDate,
            months,
            planned.interruptiveActs.map((a) => a.actDate),
            planned.declaredOn,
          );
          const declaration = data.declaration;
          await tx.offense.create({
            data: {
              caseId: created.id,
              legalQualificationId: qualificationIds.get(data.offense.qualification)!,
              offenseDate: planned.offenseDate,
              prescriptionDate: addMonths(startsOn, months),
              ...(declaration && planned.declaredOn && {
                prescriptionDeclaredOn: planned.declaredOn,
                prescriptionResolution: declaration.resolution,
                prescriptionGrounds: declaration.grounds,
                prescriptionRegisteredByUserId: author.userId,
                prescriptionRegisteredAt: atHour(planned.declaredOn, 16),
              }),
            },
          });
        }

        let currentActId: number | null = null;
        for (const act of planned.acts) {
          const saved = await tx.proceduralAct.create({
            data: {
              caseId: created.id,
              proceduralStateId: act.stateName === null ? null : stateId(data.jurisdiction, act.stateName),
              customState: act.customState,
              actDate: act.actDate,
              notificationDate: act.notificationDate,
              notes: act.notes,
              isInterruptive: act.interruptive,
              deadlineTimeLimitDays: act.timeLimitDays,
              deadlineDayType: act.dayType,
              deadlineCountsFrom: act.countsFrom,
              deadlineComputedDueDate: act.computedDueDate,
              deadlineManualDueDate: null,
              registeredByUserId: author.userId,
              registeredByLawyerId: author.lawyerId,
              registeredAt: atHour(act.actDate, 17),
            },
          });
          currentActId = saved.id;
        }

        for (const interruptive of planned.interruptiveActs) {
          await tx.interruptiveAct.create({
            data: {
              caseId: created.id,
              name: interruptive.name,
              actDate: interruptive.actDate,
              registeredByUserId: author.userId,
              registeredByLawyerId: author.lawyerId,
              registeredAt: atHour(interruptive.actDate, 18),
            },
          });
        }

        // El estado de la causa lo mueve el acto: queda en el de su último acto (CA-26.10).
        const last = planned.acts[planned.acts.length - 1];
        if (planned.declaredOn && data.declaration) {
          // "Prescripta" se alcanza sin acto (D-54): sin acto vigente ni plazo abierto.
          await tx.case.update({
            where: { id: created.id },
            data: {
              currentStateId: stateId('CRIMINAL', PRESCRIBED_STATE_NAME),
              currentProceduralActId: null,
              prescriptionDate: planned.declaredOn,
              prescriptionResolution: data.declaration.resolution,
              prescriptionGrounds: data.declaration.grounds,
              prescriptionRegisteredByUserId: author.userId,
              prescriptionRegisteredAt: atHour(planned.declaredOn, 16),
            },
          });
        } else if (last) {
          await tx.case.update({
            where: { id: created.id },
            data: {
              currentStateId: last.stateName === null ? null : stateId(data.jurisdiction, last.stateName),
              currentCustomState: last.customState,
              currentProceduralActId: currentActId,
            },
          });
        }

        // Causa huérfana: el cambio de responsable que la dejó así (D-143, D-147).
        if (data.orphan && planned.orphanSince) {
          await tx.caseResponsibleChange.create({
            data: {
              caseId: created.id,
              previousLawyerId: userOf(data.orphan.previousLawyer).lawyerId,
              newLawyerId: null,
              changedByUserId: userOf(REMOVAL_BY_USERNAME).userId,
              origin: 'LAWYER_REMOVAL',
              changedAt: atHour(planned.orphanSince, 11),
            },
          });
        }
      });
    }

    // Control final: la demo cuenta con exactamente 16 causas vigentes.
    const loaded = await prisma.case.count({ where: { active: true } });
    if (loaded !== EXPECTED_CASES) {
      throw new Error(`Se cargaron ${loaded} causas y se esperaban ${EXPECTED_CASES}.`);
    }
    const byJurisdiction = await prisma.case.groupBy({ by: ['jurisdictionId'], where: { active: true }, _count: true });
    const nameOf = new Map([...jurisdictions].map(([name, id]) => [id, name]));
    console.log(
      `Demo: ${loaded} causas para el ${isoOf(demoDay)} (` +
        byJurisdiction.map((g) => `${nameOf.get(g.jurisdictionId)} ${g._count}`).join(' · ') +
        `), ${plan.filter((p) => p.data.lawyer === null).length} sin asignar.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
