import { Case } from '../../entities/case/case.entity';
import { PrescriptionStatus, PrescriptionSummary } from '../../prescription';
import { CaseFolderView } from './case-folder-state.port';
import { PrescriptionDeclarationView } from './case-timeline-query.port';
import { ProceduralStateRef } from './legal-parameters-lookup.port';
import { ClientRef, LawyerRef } from './people-lookup.port';
import { DayType } from '../../value-objects/deadline/day-type';
import { JurisdictionCode } from '../../value-objects/case/jurisdiction-code';
import { ProceduralRole } from '../../value-objects/case/procedural-role';

/** DI token for {@link CaseRepository}. Symbol-as-token, same as `people`. */
export const CASE_REPOSITORY = Symbol('CASE_REPOSITORY');

/**
 * The current state of a case as a reader needs it (contract §3.7).
 *
 * Not `ProceduralStateRef`: that type serves the write path — "what `cases`
 * needs to know about a procedural state to put a case in it" — and carries
 * only `id`, `name`, `isInitial` and `jurisdictionId`. A reader needs four
 * more things it cannot supply: whether the state is hand-written, the act
 * that set it, that act's due date, and whether the date was adjusted by hand.
 *
 * `proceduralStateId` is `null` both for the initial state and for a
 * hand-written one, which is why it cannot be read off `cases.current_state_id`
 * directly: at registration that column points at the real "Iniciada" row, and
 * the contract requires `null`. Mapping it straight through is a silent bug.
 */
export type CaseCurrentStateView = {
  proceduralStateId: number | null;
  name: string;
  custom: boolean;
  initial: boolean;
  proceduralActId: number | null;
  dueDate: Date | null;
  /** Computed per response against today in Córdoba. `null` when there is no due date. */
  businessDaysRemaining: number | null;
  manuallyAdjusted: boolean;
};

/** `harmfulActDeadline` of the contract (§3.7): the term to file an amparo, as of today. */
export type CaseHarmfulActDeadlineView = {
  actDate: Date;
  renewed: boolean;
  dueDate: Date;
  businessDaysRemaining: number;
};

/** A legal qualification of a case, with its own offense and prescription dates. */
export type CaseQualificationView = {
  id: number;
  name: string;
  prescriptionMonths: number;
  offenseDate: Date;
  prescriptionStartsOn: Date;
  /** Never `null` (V4 §3.7): computed on every read from `prescriptionStartsOn`. */
  prescriptionExpiresOn: Date;
  /**
   * Its elapsed share, alert and whether its term is met (D-112). The read port
   * leaves it `null`: like `prescription`, it depends on today's date, and the
   * use case fills it.
   */
  prescriptionStatus: PrescriptionStatus | null;
  /** The declaration that this offense prescribed (D-113); `null` while it was not declared. */
  prescriptionDeclaration: PrescriptionDeclarationView | null;
};

/**
 * A case as every reader of it needs it: the listing (HU20), the detail
 * (HU22) and the response to a registration (HU18).
 *
 * **It is not the `Case` aggregate, on purpose.** The aggregate exists to
 * enforce the rules of writing a case, and it holds only the *identifiers*
 * of its client, its responsible lawyer and its qualifications. Rendering
 * one needs their names, which live in other subsystems, plus the due date
 * of the act that set the current state. Rebuilding the aggregate and then
 * resolving each reference one by one is the N+1: a page of 20 cases costs
 * about a hundred queries. A flat shape can be filled by one query that
 * joins, so the number of queries depends on how many *relations* are asked
 * for, not on how many *rows* come back.
 *
 * It is also what keeps the three endpoints honest. The contract requires
 * the listing and the detail to return the same resource as the
 * registration (§3.7), and `CaseHttpMapper.toResponse` is the single
 * function over this single type. If each endpoint built its own response,
 * they would drift and every one of them would still look right alone.
 */
export type CaseListItem = {
  id: number;
  sacNumber: string | null;
  caption: string;
  court: string | null;
  jurisdiction: JurisdictionCode;
  proceduralRole: ProceduralRole;
  instructorName: string | null;
  tribunalPhone: string | null;
  instructorExtension: string | null;
  /** Only `ADMINISTRATIVE` and `AMPARO`; `null` in `CRIMINAL`. */
  counterparty: string | null;
  subjectMatter: string | null;
  /** Data of each jurisdiction (D-67): `null` outside its own. */
  clientDetained: boolean | null;
  injunctionGranted: boolean | null;
  harmfulActDate: Date | null;
  harmfulActRenews: boolean | null;
  harmfulActRenewalDays: number | null;
  harmfulActTermDays: number | null;
  harmfulActTermDayType: DayType | null;
  /**
   * The term to file the amparo (D-78). The read port leaves it `null`: it depends
   * on today's date, like `businessDaysRemaining`, and the use case fills it.
   */
  harmfulActDeadline: CaseHarmfulActDeadlineView | null;
  administrativeRemedyExhaustedOn: Date | null;
  courtFeePaid: boolean;
  client: ClientRef;
  /** `null` for an orphaned case (D-143). */
  responsibleLawyer: LawyerRef | null;
  /** Since when the case has no responsible lawyer; `null` if it has one (D-143). */
  orphanedAt: Date | null;
  /** Empty unless the case is criminal. A deactivated qualification still shows (RN12). */
  legalQualifications: CaseQualificationView[];
  /**
   * The dates of the interruptive acts of the case (HU31), in date order. Not
   * part of the resource: whether each one restarts an offense depends on the
   * ones before it (D-113), and `prescriptionStartsOn` needs them all.
   */
  interruptiveActDates: Date[];
  /**
   * The prescription that governs the case (contract V4 §3.7): the one of the
   * qualification that prescribes first. The read port leaves it `null`: like
   * `harmfulActDeadline`, it depends on today's date, and the use case fills it.
   * It stays `null` outside `CRIMINAL` and in a criminal case without qualifications.
   */
  prescription: PrescriptionSummary | null;
  /** The declaration that the case prescribed (HU33); `null` while it was not marked. */
  prescriptionDeclaration: PrescriptionDeclarationView | null;
  /**
   * `null` mientras la causa no tiene SAC (D-38): la fecha de inicio es la de
   * la causa en sede judicial y sin SAC no existe. Hasta el 10/10/2026 la
   * columna era `NOT NULL` y se guardaba la fecha del día, un dato inventado
   * que el detalle mostraba como real.
   */
  startDate: Date | null;
  currentState: CaseCurrentStateView;
  /** The cloud folder (HU39); `null` for a case registered before the folders existed. */
  folder: CaseFolderView | null;
  /** Always `true` in this version: a case given de baja is not returned. */
  active: boolean;
};

/**
 * The state filter of the listing, as **one** value of three kinds.
 *
 * The contract makes `proceduralStateId`, `customState` and
 * `withoutProceduralActs` mutually exclusive, because the prototype's
 * dropdown lets the user pick one option (§3.7). Modelling them as three
 * optional fields would let a caller set two and leave the use case to
 * notice; as a union, two at once does not typecheck. CA-20.4 is the
 * criterion that breaks most often, so the type carries the rule.
 */
export type CaseStateFilter =
  | { kind: 'proceduralState'; proceduralStateId: number }
  | { kind: 'custom'; customState: string }
  | { kind: 'withoutProceduralActs' };

/**
 * Filters of `GET /cases` (§3.7). An unknown lawyer, client or state is not
 * an error: it yields an empty collection, not a 404.
 */
export type CaseSearchFilters = {
  /** Matches `sacNumber`, `caption` **and** the client's surname and given names. The three. */
  search?: string;
  jurisdiction?: JurisdictionCode;
  responsibleLawyerId?: number;
  /** `true`: only orphaned cases, without a responsible lawyer (D-143). Exclusive with `responsibleLawyerId`. */
  unassigned?: boolean;
  clientId?: number;
  /** `true`: only cases with a due date, **overdue ones included**. */
  openDeadline?: boolean;
  state?: CaseStateFilter;
};

/** The filters plus the page asked for: what `GET /cases` hands to `ListCases`. */
export type CaseSearchCriteria = CaseSearchFilters & { page: number; limit: number };

export type CasePage = { items: CaseListItem[]; totalItems: number };

/**
 * What the urgency order of the listing (CA-20.1) needs from each case: its id
 * and its live due date — the manual one if the lawyer adjusted it, else the
 * computed one, of the act that set the current state. `null` when the case
 * has no due date.
 */
export type CaseDueDateKey = { id: number; dueDate: Date | null };

/**
 * Persistence port for cases: one port for writing and reading them.
 *
 * Writing goes through the `Case` aggregate, which it rebuilds and saves.
 * Reading projects straight to {@link CaseListItem} instead of rebuilding the
 * aggregate: the resource needs the names of the client, the lawyer and the
 * qualifications, which the aggregate holds only as ids, and resolving them
 * one case at a time is the N+1 described on {@link CaseListItem}.
 */
export interface CaseRepository {
  /** Reserves the next primary key, so the use case can build the case with its id. */
  nextId(): Promise<number>;

  /**
   * `true` if the SAC number is used by an **active** case (RN2): a case given
   * de baja frees its SAC (D-97). `exceptCaseId` leaves one case out, so a
   * case modified with its own SAC is not a conflict (HU19).
   */
  existsBySacNumber(sacNumber: string, exceptCaseId?: number): Promise<boolean>;

  /** Inserts a new case together with its offenses. */
  save(newCase: Case): Promise<void>;

  /**
   * Saves what `Case.modify` changed (HU19): the case's own data and, if the
   * qualifications changed, the whole list of offenses, replaced. Meant to run
   * inside the use case's transaction, together with the audit record.
   * @throws {CaseSacAlreadyExistsError} if an active case took the SAC between
   *   the check and this write (the partial unique index wins the race).
   */
  saveModification(modifiedCase: Case): Promise<void>;

  /**
   * The ids of the **active** cases of a lawyer (HU15, D-143): in force and not in a
   * terminal state, the initial one included. The same predicate as
   * {@link countActiveByResponsibleLawyer}, so the ids are exactly what that count adds up.
   * Ascending, so the answer is stable.
   */
  findActiveIdsByResponsibleLawyer(lawyerId: number): Promise<number[]>;

  /**
   * How many cases in force a lawyer is responsible for, in **any** state, terminal ones included
   * (HU15, D-132): after their active cases were handed over, what is left is their history.
   */
  countInForceByResponsibleLawyer(lawyerId: number): Promise<number>;

  /**
   * The cases **in force** of a client — not given de baja, in any state,
   * terminal ones included — loaded like {@link findById} (HU10, CA-10.9).
   */
  findActiveByClientId(clientId: number): Promise<Case[]>;

  /**
   * Saves only the caption and `updatedAt` of a case whose caption followed
   * its client's new name (HU10). Narrower than {@link saveModification}, which
   * rewrites every column and the offenses. Meant to run inside the caller's
   * transaction, together with the audit record.
   */
  saveCaption(updatedCase: Case): Promise<void>;

  /** Loads a case by primary key, with its current procedural act (not the whole history). Returns `null` if none. */
  findById(id: number): Promise<Case | null>;

  /** Reads the procedural state the stored case is currently in. */
  findCurrentState(caseId: number): Promise<ProceduralStateRef>;

  /**
   * Saves what a procedural act changed in the case: its current state, its
   * current act and `updatedAt`. The act itself is saved by the
   * `ProceduralActRepository`.
   */
  saveCurrentAct(updatedCase: Case): Promise<void>;

  /**
   * Saves the prescription declarations of this request (HU33, D-113): those of
   * the offenses of `declaredQualificationIds`, and the case's —its new state,
   * its empty current act and its declaration— if it was closed. In one
   * transaction, and each one only if it was not declared yet, so of two
   * simultaneous declarations of the same thing only one writes.
   * @returns `false` if one of them was already declared (nothing written).
   */
  saveDeclaredPrescription(prescribedCase: Case, declaredQualificationIds: readonly number[]): Promise<boolean>;

  /**
   * Saves that the case was given de baja (HU21): `active` in `false` and who,
   * when and why, in one write. Only a case still in force is written, so two
   * simultaneous bajas cannot both win (CA-21.5). Meant to run inside the use
   * case's transaction, together with the audit record.
   * @returns `false` if the case was already given de baja (nothing written).
   */
  saveDeactivation(deactivatedCase: Case): Promise<boolean>;

  /**
   * The id and live due date of **every** active case that matches the filters,
   * in no particular order. The listing orders them by urgency and cuts the
   * page (`ListCases`): the order is a rule of the use case, not of the query.
   *
   * Only two columns per case, so reading the whole filtered set stays cheap;
   * the resource itself is read for the page alone, by {@link findListItemsByIds}.
   */
  findDueDateKeys(filters: CaseSearchFilters): Promise<CaseDueDateKey[]>;

  /**
   * The cases with those ids, as {@link CaseListItem}, **in no particular
   * order** — the caller already decided it. A case given de baja is left out.
   * Referenced entities are not filtered by `active`, as in {@link findListItemById}.
   */
  findListItemsByIds(ids: readonly number[]): Promise<CaseListItem[]>;

  /**
   * One case for the detail (HU22), or `null` if there is none — which is
   * also the answer for a case given de baja, so the two are
   * indistinguishable through the endpoint.
   *
   * Entities *referenced* by the case are not filtered by `active`: a case
   * keeps showing a deactivated procedural state or legal qualification,
   * because they are part of its history (§4, Bajas).
   *
   * Not {@link findById}: that one rebuilds the aggregate to write it.
   */
  findListItemById(id: number): Promise<CaseListItem | null>;

  /**
   * The hand-written states that **active** cases currently hold, without
   * repeats and in alphabetical order (`GET /cases/custom-states`).
   *
   * Feeds the "Escritos a mano en causas" group of the listing's state filter.
   * It needs its own endpoint because those texts live in no table: a lawyer
   * typed them when registering an act, and they cannot be derived from one
   * page of the listing.
   *
   * **"Iniciada" is never in this list.** It is the initial state, not a
   * hand-written one, and the filter offers it separately as
   * `withoutProceduralActs`. That falls out of the data rather than needing a
   * rule: a case in the initial state holds `current_state_id`, not
   * `current_custom_state`.
   *
   * **On "active case".** The definition is "not given de baja **and** its
   * current procedural state is not terminal" (§4). The second half is vacuous
   * here: a hand-written state has no row in `procedural_states`, so it has no
   * `terminal` flag, and the contract settles it — a hand-written state is not
   * terminal. The schema's CHECK guarantees a case holds either a state id or
   * a custom text, never both, so every case this returns is non-terminal by
   * construction. Only `active` has to be filtered.
   */
  listCustomStates(jurisdiction?: JurisdictionCode): Promise<string[]>;

  /**
   * Cases per procedural state id, for the `caseCount` that
   * `GET /procedural-states` and `GET /procedural-states/{stateId}` show
   * (contract V6 §3.4, D-70). It replaced `activeCases` there.
   *
   * **Why a batch and not one id.** The listing is paginated, so one call per
   * row is an N+1: twenty queries for a page of twenty states. The four counts
   * here each take an array and answer with one `GROUP BY`.
   *
   * **Why the four live in `cases`.** The rule of what counts is this
   * subsystem's (§4), not the caller's. Counted in four subsystems it would
   * drift in four subsystems.
   *
   * **The predicate is not the same for the four, and this is the one that
   * differs.** A case is active when it was not given de baja and its current
   * state is not terminal. This count is **not** "active": the state's own
   * column "Causas" also shows the ones in a terminal state ("Archivada",
   * "Prescripta"), which a count of active cases would show as `0`. And it
   * adds a condition the other three must **not** have — the initial state
   * does not count:
   *
   * |                           | not de baja | state not terminal | not initial |
   * | ------------------------- | ----------- | ------------------ | ----------- |
   * | `countByProceduralState`  | yes         | **no**             | **yes**     |
   * | the other three           | yes         | yes                | **no**      |
   *
   * "Iniciada" is not part of `GET /procedural-states` at all, so a count for
   * it has nowhere to show. But a freshly registered case **does** count for
   * its lawyer, its client and its qualifications: giving the three the
   * `is_initial` clause is the easy bug, and it hides exactly the cases a new
   * study has most of.
   *
   * A case in a hand-written state counts for no procedural state at all: it
   * holds `current_custom_state` and no `current_state_id`, so it belongs to
   * no row of the table. It still counts for its lawyer, client and
   * qualifications, because a hand-written state is not terminal (§4).
   *
   * **Every requested id comes back**, with `0` when it has no case, so no
   * caller has to remember the default.
   */
  countByProceduralState(stateIds: readonly number[]): Promise<ReadonlyMap<number, number>>;

  /**
   * Active cases per legal qualification id, for `GET /legal-qualifications`
   * (§8.4). Same promise as {@link countByProceduralState} about missing ids,
   * and the initial state counts — see the table there.
   *
   * A case counts for **each** of its qualifications, and a qualification
   * given de baja still counts the cases that hold it: its own `active` is
   * irrelevant here, because the case keeps showing it as part of its history
   * (RN12).
   */
  countActiveByLegalQualification(qualificationIds: readonly number[]): Promise<ReadonlyMap<number, number>>;

  /**
   * Active cases per responsible lawyer id, for `GET /lawyers` (§8.4). Same
   * promise as {@link countByProceduralState} about missing ids, and the
   * initial state counts — see the table there.
   *
   * This is the count of RN3's "carga de trabajo": every case has exactly one
   * responsible lawyer, so the counts partition the active cases.
   */
  countActiveByResponsibleLawyer(lawyerIds: readonly number[]): Promise<ReadonlyMap<number, number>>;

  /**
   * Active cases per client id, for `GET /clients` (§8.4). Same promise as
   * {@link countByProceduralState} about missing ids, and the initial state
   * counts — see the table there.
   */
  countActiveByClient(clientIds: readonly number[]): Promise<ReadonlyMap<number, number>>;
}
