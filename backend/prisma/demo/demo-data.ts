/**
 * Datos de la demo del martes 1/12/2026 (plan: `PLAN_SEED_DEMO`).
 *
 * Tablas literales: lo que se ve en pantalla sale de acá, no de un generador.
 * Las únicas fechas relativas son los vencimientos (`dueIn`, en días hábiles
 * desde la fecha de la demo, `SEED_PRESENTATION_DATE`): así el mismo archivo
 * sirve para el ensayo del 30/11 y para el 1/12. Todo lo demás son fechas
 * escritas (los actos ya ocurrieron).
 *
 * Los nombres de estados y de calificaciones tienen que coincidir con
 * `populate/legal-parameters.ts`, que `demo-seed.ts` importa sin modificarlo.
 *
 * Días hábiles: sólo sábados y domingos son no hábiles (P-02).
 */

export type DemoJurisdiction = 'CRIMINAL' | 'ADMINISTRATIVE' | 'AMPARO';
export type DemoRole = 'ADMINISTRATOR' | 'LAWYER' | 'SECRETARY';

export interface DemoUser {
  username: string;
  lastName: string;
  firstName: string;
  email: string;
  roles: readonly DemoRole[];
  registrationNumber?: string;
  /** Dado de baja: `active = false` y `deletedAt` (el abogado también). No puede ingresar. */
  removedOn?: string;
}

/** Todos con la misma contraseña (`DEMO_PASSWORD`), salvo Villalba, que no ingresa. */
export const DEMO_USERS: readonly DemoUser[] = [
  { username: 'luciano', lastName: 'Cipolla', firstName: 'Luciano', email: 'lu.cipolla.del@gmail.com', roles: ['ADMINISTRATOR', 'LAWYER'], registrationNumber: '1-50002' },
  { username: 'castro', lastName: 'Castro', firstName: 'Mateo', email: 'matecr361@gmail.com', roles: ['LAWYER'], registrationNumber: '1-50004' },
  { username: 'ezequiel.purro', lastName: 'Purro', firstName: 'Ezequiel', email: 'ezequiel.purro@gmail.com', roles: ['LAWYER'], registrationNumber: '1-50006' },
  { username: 'facuchofiorani', lastName: 'Fiorani', firstName: 'Facundo', email: 'facuchofiorani@gmail.com', roles: ['LAWYER'], registrationNumber: '1-50003' },
  { username: 'gamondsantiago2', lastName: 'Gamond', firstName: 'Santiago', email: 'gamondsantiago2@gmail.com', roles: ['LAWYER'], registrationNumber: '1-50005' },
  { username: 'teomach047', lastName: 'Machuca', firstName: 'Mateo', email: 'teomach047@gmail.com', roles: ['LAWYER'], registrationNumber: '1-50001' },
  { username: 'matumontovani2006', lastName: 'Montovani', firstName: 'Mateo', email: 'matumontovani2006@gmail.com', roles: ['LAWYER'], registrationNumber: '1-50007' },
  { username: 'secretaria', lastName: 'Suárez', firstName: 'Carolina', email: 'secretaria@estudio.local', roles: ['SECRETARY'] },
  // Dado de baja el 19/11: dejó dos causas sin asignar (§6.3).
  { username: 'svillalba', lastName: 'Villalba', firstName: 'Sergio', email: 'svillalba@estudio.local', roles: ['LAWYER'], registrationNumber: '1-50009', removedOn: '2026-11-19' },
];

/** Quien da de baja a Villalba y reasigna (queda en `case_responsible_changes`). */
export const REMOVAL_BY_USERNAME = 'luciano';

// ─── Clientes ────────────────────────────────────────────────────────────────

export interface DemoClient {
  key: string;
  lastName: string;
  firstName: string;
  dni: string;
}

/**
 * Los clientes de las causas, más SOSA (Flujo 1, sin causas). Hasta
 * `TOTAL_CLIENTS` se completa con clientes sin causas (ABMC), tomados de los
 * pools de `populate/people.ts` en orden fijo.
 */
export const DEMO_CLIENTS: readonly DemoClient[] = [
  { key: 'perez', lastName: 'PÉREZ', firstName: 'Carlos', dni: '13111222' },
  { key: 'quiroga', lastName: 'QUIROGA', firstName: 'Marcelo', dni: '13987654' },
  { key: 'sosa', lastName: 'SOSA', firstName: 'Juan', dni: '13456789' },
  { key: 'arce', lastName: 'ARCE', firstName: 'Ariel', dni: '28123456' },
  { key: 'coria', lastName: 'CORIA', firstName: 'Natalia', dni: '30234567' },
  { key: 'ledesma', lastName: 'LEDESMA', firstName: 'Graciela', dni: '24345678' },
  { key: 'figueroa', lastName: 'FIGUEROA', firstName: 'Diego', dni: '33456780' },
  { key: 'molina', lastName: 'MOLINA', firstName: 'Gonzalo', dni: '29567891' },
  { key: 'palacios', lastName: 'PALACIOS', firstName: 'Héctor', dni: '21678912' },
  { key: 'reynoso', lastName: 'REYNOSO', firstName: 'Leandro', dni: '35789123' },
  { key: 'britos', lastName: 'BRITOS', firstName: 'Camila', dni: '38891234' },
  { key: 'heredia', lastName: 'HEREDIA', firstName: 'Jorge Luis', dni: '23912345' },
  { key: 'caceres', lastName: 'CÁCERES', firstName: 'Ramiro', dni: '36123457' },
  { key: 'flores', lastName: 'FLORES', firstName: 'Verónica', dni: '27234568' },
  { key: 'medina', lastName: 'MEDINA', firstName: 'Sergio', dni: '22345679' },
  { key: 'vera', lastName: 'VERA', firstName: 'Bruno', dni: '34456781' },
  { key: 'salas', lastName: 'SALAS', firstName: 'Lorena', dni: '31567892' },
];

export const TOTAL_CLIENTS = 30;

/** SOSA: dirección y teléfono de Córdoba, escritos (se tipean en el Flujo 1). */
export const SOSA_CONTACT = { address: 'Av. Colón 1250, B° Centro, Córdoba', phone: '351 555-0123' };

// ─── Causas ──────────────────────────────────────────────────────────────────

export interface DemoAct {
  /** Estado de la tabla (`populate/legal-parameters.ts`). Uno de `state` / `custom`. */
  state?: string;
  /** Estado escrito a mano. */
  custom?: string;
  /** Fecha del acto, `YYYY-MM-DD`. Falta sólo en el último acto con `dueIn`. */
  date?: string;
  /**
   * Sólo en el último acto: su plazo vence `dueIn` días hábiles desde la fecha
   * de la demo (negativo: vencido). La fecha del acto sale de ahí hacia atrás.
   */
  dueIn?: number;
  /** ADMINISTRATIVE: fecha de notificación si no es la del acto (RN6). */
  notified?: string;
  notes?: string;
}

export interface DemoCase {
  key: string;
  /** `username` del responsable; `null`: huérfana (D-143). */
  lawyer: string | null;
  jurisdiction: DemoJurisdiction;
  role: 'DEFENSA' | 'RECURRENTE' | 'ACTORA';
  client: string;
  caption: string;
  sac: string;
  court: string;
  instructor?: { name: string; phone: string; extension: string };
  counterparty?: string;
  subjectMatter?: string;
  startDate: string;
  courtFeePaid: boolean;
  /** CRIMINAL: nombre de la calificación y fecha del hecho. */
  offense?: { qualification: string; date: string };
  clientDetained?: boolean;
  /** AMPARO: medida cautelar y acto lesivo (15 días hábiles). `dueIn`: el plazo del acto lesivo vence ese día hábil relativo. */
  injunctionGranted?: boolean;
  harmfulAct?: { date?: string; dueIn?: number };
  acts: readonly DemoAct[];
  /** Actos interruptivos registrados (art. 67 CP). */
  interruptiveActs?: readonly { name: string; date: string }[];
  /** CRIMINAL: prescripción declarada (HU33). */
  declaration?: { date: string; resolution: string; grounds: string };
  /** Causa huérfana: desde cuándo y quién era el responsable. */
  orphan?: { since: string; previousLawyer: string };
  /** Nace con su carpeta en Drive: la pide `demo-folders.ts`, con el backend ya levantado. */
  withFolder?: boolean;
}

const instructor = (name: string, ext: string) => ({ name, phone: `0351 448-${ext}0`, extension: ext });

const NOTE_CEDULA = 'Notificado por cédula electrónica.';
const NOTE_TIEMPO = 'Escrito presentado en término por mesa de entradas.';

export const DEMO_CASES: readonly DemoCase[] = [
  // ── Cipolla (Flujo 2.2) ──────────────────────────────────────────────────
  {
    key: 'perez',
    lawyer: 'luciano',
    jurisdiction: 'CRIMINAL',
    role: 'DEFENSA',
    client: 'perez',
    caption: 'PÉREZ, Carlos p.s.a. hurto',
    sac: '14000125',
    court: 'Juzgado de Control N° 2 · Córdoba',
    instructor: instructor('Dra. Mónica Argüello', '214'),
    startDate: '2025-02-24',
    courtFeePaid: true,
    offense: { qualification: 'Hurto simple — art. 162 CP', date: '2025-02-10' },
    clientDetained: false,
    acts: [
      { state: 'Designación de abogado defensor', date: '2025-03-03', notes: NOTE_CEDULA },
      { state: 'Rechazo de diligencias propuestas por la defensa', date: '2025-04-14' },
      { custom: 'Pericia de tasación incorporada', date: '2025-06-09', notes: NOTE_TIEMPO },
      { custom: 'Informe de reincidencia incorporado', date: '2025-08-11' },
      { custom: 'Recusación del tribunal planteada', date: '2026-03-09', notes: NOTE_CEDULA },
      // 27/11 + 3 días hábiles → vence el 2/12.
      { state: 'Resolución del Juzgado de Control', dueIn: 1, notes: NOTE_CEDULA },
    ],
  },
  {
    key: 'quiroga',
    lawyer: 'luciano',
    jurisdiction: 'CRIMINAL',
    role: 'DEFENSA',
    client: 'quiroga',
    caption: 'QUIROGA, Marcelo p.s.a. lesiones leves',
    sac: '14000124',
    court: 'Juzgado de Control N° 5 · Córdoba',
    instructor: instructor('Dr. Pablo Rinaldi', '335'),
    startDate: '2024-11-29',
    courtFeePaid: true,
    offense: { qualification: 'Lesiones leves — art. 89 CP', date: '2024-11-16' },
    clientDetained: false,
    acts: [
      { state: 'Designación de abogado defensor', date: '2024-12-06' },
      { state: 'Rechazo de diligencias propuestas por la defensa', date: '2024-12-31', notes: NOTE_CEDULA },
      { state: 'Resolución del Juzgado de Control', date: '2025-01-15' },
      { custom: 'Investigación suplementaria ordenada', date: '2025-02-19' },
      { custom: 'Pericia médica incorporada', date: '2025-04-15', notes: NOTE_TIEMPO },
      { custom: 'Excepción de falta de acción planteada', date: '2025-06-13' },
      // Sin plazo: el acto actual no abre vencimiento.
      { custom: 'A despacho', date: '2025-08-01' },
    ],
  },

  // ── Fiorani ──────────────────────────────────────────────────────────────
  {
    key: 'fiorani-vence-hoy',
    lawyer: 'facuchofiorani',
    jurisdiction: 'CRIMINAL',
    role: 'DEFENSA',
    client: 'arce',
    caption: 'ARCE, Ariel p.s.a. daño',
    sac: '14000101',
    court: 'Juzgado de Control N° 4 · Córdoba',
    instructor: instructor('Dra. Inés Bertoldi', '412'),
    startDate: '2025-06-04',
    courtFeePaid: true,
    // 5/5/2025 → ~79 % del plazo de 24 meses al 1/12: alerta de prescripción.
    offense: { qualification: 'Daño — art. 183 CP', date: '2025-05-05' },
    clientDetained: false,
    acts: [
      { state: 'Designación de abogado defensor', date: '2025-06-18' },
      { state: 'Rechazo de diligencias propuestas por la defensa', date: '2025-09-17', notes: NOTE_CEDULA },
      { state: 'Resolución del Juzgado de Control', dueIn: 0 },
    ],
  },

  // ── Gamond ───────────────────────────────────────────────────────────────
  {
    key: 'gamond-amparo-vence-1',
    lawyer: 'gamondsantiago2',
    jurisdiction: 'AMPARO',
    role: 'ACTORA',
    client: 'coria',
    caption: 'CORIA, Natalia c/ APROSS · Amparo',
    sac: '14000102',
    court: 'Juzgado Civil y Comercial de 7ª Nominación · Córdoba',
    counterparty: 'APROSS',
    subjectMatter: 'Que se ordene la cobertura integral del tratamiento de rehabilitación prescripto.',
    startDate: '2026-10-14',
    courtFeePaid: true,
    injunctionGranted: false,
    harmfulAct: { date: '2026-10-05' },
    acts: [
      { state: 'Interposición de la acción', date: '2026-10-22' },
      { state: 'Pedido de informe', dueIn: 1, notes: NOTE_CEDULA },
    ],
  },
  {
    key: 'gamond-amparo-iniciada',
    lawyer: 'gamondsantiago2',
    jurisdiction: 'AMPARO',
    role: 'ACTORA',
    client: 'ledesma',
    caption: 'LEDESMA, Graciela c/ EPEC · Amparo',
    sac: '14000103',
    court: 'Juzgado Civil y Comercial de 12ª Nominación · Córdoba',
    counterparty: 'EPEC',
    subjectMatter: 'Que se restablezca el suministro eléctrico a un usuario electrodependiente.',
    startDate: '2026-11-16',
    courtFeePaid: false,
    injunctionGranted: false,
    // Sin actos: en "Iniciada" se muestra el plazo del acto lesivo, que vence en +2.
    harmfulAct: { dueIn: 2 },
    acts: [],
  },
  {
    key: 'gamond-archivada',
    lawyer: 'gamondsantiago2',
    jurisdiction: 'CRIMINAL',
    role: 'DEFENSA',
    client: 'figueroa',
    caption: 'FIGUEROA, Diego p.s.a. robo',
    sac: '14000104',
    court: 'Juzgado de Control N° 6 · Córdoba',
    instructor: instructor('Dr. Gustavo Paredes', '178'),
    startDate: '2026-08-05',
    courtFeePaid: true,
    offense: { qualification: 'Robo simple — art. 164 CP', date: '2026-05-15' },
    clientDetained: false,
    acts: [
      { state: 'Designación de abogado defensor', date: '2026-08-12' },
      { state: 'Declaración del imputado', date: '2026-09-23' },
      // Archivada en noviembre: cuenta en el reporte mensual.
      { state: 'Archivada', date: '2026-11-17', notes: 'Archivo dispuesto por falta de mérito.' },
    ],
  },

  // ── Purro ────────────────────────────────────────────────────────────────
  {
    key: 'purro-interrumpida',
    lawyer: 'ezequiel.purro',
    jurisdiction: 'CRIMINAL',
    role: 'DEFENSA',
    client: 'molina',
    caption: 'MOLINA, Gonzalo p.s.a. hurto',
    sac: '14000105',
    court: 'Cámara en lo Criminal y Correccional de 5ª Nominación · Córdoba',
    instructor: instructor('Dra. Cecilia Bonetto', '256'),
    startDate: '2024-03-06',
    courtFeePaid: true,
    // Sin los actos interruptivos habría prescripto en enero de 2026.
    offense: { qualification: 'Hurto simple — art. 162 CP', date: '2024-01-15' },
    clientDetained: false,
    acts: [
      { state: 'Designación de abogado defensor', date: '2024-03-13' },
      { state: 'Declaración del imputado', date: '2024-09-18' },
      { state: 'Requerimiento de citación a juicio', date: '2025-10-15', notes: NOTE_CEDULA },
      { state: 'Citación a juicio', date: '2026-03-11' },
      { state: 'Emplazamiento para ofrecer prueba', dueIn: 8 },
    ],
    interruptiveActs: [
      { name: 'Primer llamado a prestar declaración indagatoria', date: '2024-09-18' },
      { name: 'Requerimiento acusatorio de elevación a juicio', date: '2025-10-15' },
      { name: 'Auto de citación a juicio', date: '2026-03-11' },
    ],
  },
  {
    key: 'purro-administrativo',
    lawyer: 'ezequiel.purro',
    jurisdiction: 'ADMINISTRATIVE',
    role: 'DEFENSA',
    client: 'palacios',
    caption: 'PALACIOS, Héctor · Sumario administrativo',
    sac: '14000106',
    court: 'Instrucción sumarial · Municipalidad de Córdoba',
    counterparty: 'Municipalidad de Córdoba',
    subjectMatter: 'Descargo por la supuesta falta de respeto a un superior jerárquico.',
    startDate: '2026-08-26',
    courtFeePaid: false,
    acts: [
      { state: 'Notificación de imputación en sumario', date: '2026-09-02', notified: '2026-09-04' },
      { state: 'Presentación de descargo', date: '2026-09-23', notes: NOTE_TIEMPO },
      // Estado escrito a mano, sin plazo.
      { custom: 'Pedido de pronto despacho', date: '2026-10-21' },
    ],
  },

  // ── Machuca ──────────────────────────────────────────────────────────────
  {
    key: 'machuca-vencida',
    lawyer: 'teomach047',
    jurisdiction: 'CRIMINAL',
    role: 'DEFENSA',
    client: 'reynoso',
    caption: 'REYNOSO, Leandro p.s.a. robo',
    sac: '14000107',
    court: 'Juzgado de Control N° 8 · Córdoba',
    instructor: instructor('Dr. Martín Oliva', '391'),
    startDate: '2026-10-01',
    courtFeePaid: true,
    offense: { qualification: 'Robo simple — art. 164 CP', date: '2026-06-12' },
    clientDetained: false,
    acts: [
      { state: 'Designación de abogado defensor', date: '2026-10-07' },
      { state: 'Rechazo de diligencias propuestas por la defensa', date: '2026-11-04' },
      // El plazo venció el 30/11 y la causa lo sigue mostrando abierto.
      { state: 'Resolución del Juzgado de Control', dueIn: -1, notes: NOTE_CEDULA },
    ],
  },
  {
    key: 'machuca-prescripta',
    lawyer: 'teomach047',
    jurisdiction: 'CRIMINAL',
    role: 'DEFENSA',
    client: 'britos',
    caption: 'BRITOS, Camila p.s.a. lesiones leves',
    sac: '14000108',
    court: 'Juzgado de Control N° 7 · Córdoba',
    instructor: instructor('Dra. Paula Arias', '127'),
    startDate: '2024-04-10',
    courtFeePaid: true,
    offense: { qualification: 'Lesiones leves — art. 89 CP', date: '2024-03-04' },
    clientDetained: false,
    acts: [
      { state: 'Designación de abogado defensor', date: '2024-04-24' },
      { state: 'Rechazo de diligencias propuestas por la defensa', date: '2024-06-26' },
      { state: 'Resolución del Juzgado de Control', date: '2024-09-18' },
    ],
    declaration: {
      date: '2026-11-18',
      resolution: 'Auto N° 212/2026 · Juzgado de Control N° 7 · Córdoba',
      grounds:
        'Transcurrió el plazo del art. 62 inc. 2 CP para lesiones leves sin actos que interrumpieran la prescripción (art. 67 CP).',
    },
  },

  // ── Montovani ────────────────────────────────────────────────────────────
  {
    key: 'montovani-administrativo',
    lawyer: 'matumontovani2006',
    jurisdiction: 'ADMINISTRATIVE',
    role: 'DEFENSA',
    client: 'heredia',
    caption: 'HEREDIA, Jorge Luis · Sumario administrativo',
    sac: '14000109',
    court: 'Instrucción sumarial · Servicio Penitenciario de Córdoba',
    counterparty: 'Servicio Penitenciario de Córdoba',
    subjectMatter: 'Defensa en el sumario por supuestas inasistencias injustificadas reiteradas.',
    startDate: '2026-11-04',
    courtFeePaid: false,
    acts: [{ state: 'Notificación de imputación en sumario', dueIn: 2 }],
  },
  {
    key: 'montovani-vence-hoy',
    lawyer: 'matumontovani2006',
    jurisdiction: 'CRIMINAL',
    role: 'DEFENSA',
    client: 'caceres',
    caption: 'CÁCERES, Ramiro p.s.a. robo',
    sac: '14000110',
    court: 'Juzgado de Control N° 3 · Córdoba',
    instructor: instructor('Dr. Ricardo Bianchi', '483'),
    startDate: '2026-11-05',
    courtFeePaid: true,
    offense: { qualification: 'Robo simple — art. 164 CP', date: '2026-08-10' },
    clientDetained: false,
    acts: [
      { state: 'Designación de abogado defensor', date: '2026-11-12' },
      { state: 'Declaración del imputado', dueIn: 0, notes: NOTE_CEDULA },
    ],
  },
  {
    key: 'montovani-vence-5',
    lawyer: 'matumontovani2006',
    jurisdiction: 'CRIMINAL',
    role: 'DEFENSA',
    client: 'flores',
    caption: 'FLORES, Verónica p.s.a. daño',
    sac: '14000111',
    court: 'Juzgado de Control N° 9 · Córdoba',
    instructor: instructor('Dra. Laura Gigena', '562'),
    startDate: '2025-07-02',
    courtFeePaid: true,
    // 2/6/2025 → ~75 % del plazo al 1/12: alerta de prescripción.
    offense: { qualification: 'Daño — art. 183 CP', date: '2025-06-02' },
    clientDetained: false,
    acts: [
      { state: 'Designación de abogado defensor', date: '2025-07-16' },
      { state: 'Rechazo de diligencias propuestas por la defensa', date: '2025-10-15' },
      { state: 'Resolución del Juzgado de Control', date: '2026-02-11', notes: NOTE_CEDULA },
      { state: 'Emplazamiento para ofrecer prueba', dueIn: 5 },
    ],
  },

  // ── Castro (Flujo 4: queda sin asignar) ──────────────────────────────────
  {
    key: 'castro-sumario',
    withFolder: true,
    lawyer: 'castro',
    jurisdiction: 'ADMINISTRATIVE',
    role: 'DEFENSA',
    client: 'medina',
    caption: 'MEDINA, Sergio · Sumario administrativo',
    sac: '14000112',
    court: 'Instrucción sumarial · Ministerio de Educación de la Provincia',
    counterparty: 'Ministerio de Educación de la Provincia',
    subjectMatter: 'Defensa frente a la imputación por presunto uso indebido de bienes del Estado.',
    startDate: '2026-11-02',
    courtFeePaid: false,
    acts: [
      { state: 'Notificación de imputación en sumario', date: '2026-11-03', notified: '2026-11-05' },
      { state: 'Presentación de descargo', date: '2026-11-09', notes: NOTE_TIEMPO },
      // Vence el jueves 10/12 (+7): entra en la agenda de Castro, no en el preaviso.
      { state: 'Apertura a prueba', dueIn: 7, notes: NOTE_CEDULA },
    ],
  },

  // ── Villalba: causas huérfanas (Flujo 5) ─────────────────────────────────
  {
    key: 'huerfana-penal',
    lawyer: null,
    jurisdiction: 'CRIMINAL',
    role: 'DEFENSA',
    client: 'vera',
    caption: 'VERA, Bruno p.s.a. daño',
    sac: '14000113',
    court: 'Juzgado de Control N° 1 · Córdoba',
    instructor: instructor('Dra. Alejandra Ferrer', '274'),
    startDate: '2025-06-11',
    courtFeePaid: true,
    // 12/5/2025 → ~78 % del plazo al 1/12: alerta (fuera del tablero: sin responsable).
    offense: { qualification: 'Daño — art. 183 CP', date: '2025-05-12' },
    clientDetained: false,
    acts: [
      { state: 'Designación de abogado defensor', date: '2025-06-25' },
      { state: 'Rechazo de diligencias propuestas por la defensa', date: '2025-09-17' },
      { custom: 'Investigación suplementaria ordenada', date: '2026-02-18' },
    ],
    orphan: { since: '2026-11-19', previousLawyer: 'svillalba' },
  },
  {
    key: 'huerfana-amparo',
    lawyer: null,
    jurisdiction: 'AMPARO',
    role: 'ACTORA',
    client: 'salas',
    caption: 'SALAS, Lorena c/ Aguas Cordobesas S.A. · Amparo',
    sac: '14000114',
    court: 'Juzgado Civil y Comercial de 21ª Nominación · Córdoba',
    counterparty: 'Aguas Cordobesas S.A.',
    subjectMatter: 'Que se restablezca el servicio de agua potable cortado sin intimación previa.',
    startDate: '2026-09-14',
    courtFeePaid: true,
    injunctionGranted: false,
    harmfulAct: { date: '2026-09-02' },
    acts: [
      { state: 'Interposición de la acción', date: '2026-09-16' },
      { custom: 'Incidente de nulidad planteado', date: '2026-10-14' },
    ],
    orphan: { since: '2026-11-19', previousLawyer: 'svillalba' },
  },
];

/** Cantidad de causas que la seed tiene que dejar (control final). */
export const EXPECTED_CASES = 16;
