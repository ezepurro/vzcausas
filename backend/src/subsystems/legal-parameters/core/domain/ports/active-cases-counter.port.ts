/**
 * What `legal-parameters` needs from `cases`: how many cases sit in each
 * procedural state, for the `caseCount` of the `GET`s of `/procedural-states`
 * (contract V6 §3.4, D-70), and how many active cases hold each legal
 * qualification, for their `activeCases`. Declared here, by the consumer and in
 * its own terms (architecture §6.2).
 *
 * **The adapter lives in `cases`, not here**:
 * `cases/infrastructure/acl/legal-parameters-active-cases-counter.adapter.ts`
 * implements it and `CasesModule` exports this token, so the binding arrives
 * through the module import — the same way `cases` receives
 * `LEGAL_PARAMETERS_LOOKUP` from this subsystem. There is no use case in
 * between: the adapter delegates straight to the read port of `cases`.
 *
 * Which cases count is `cases`' rule, not this subsystem's: this port only
 * asks for the number. Note the rule is **not** "active case" for a procedural
 * state: since V4 (D-70) it counts every case that is in the state, terminal
 * or not, and leaves out those given de baja and the initial state. That is
 * documented where it is implemented
 * (`cases/core/domain/ports/case/case.repository.ts`, `countByProceduralState`).
 */
export interface ActiveCasesCounterPort {
  /**
   * Cases per state id, **active or not** (also those in a terminal state);
   * the ones given de baja do not count. Every requested id is present in the
   * result, with `0` when no case is in it, so callers never have to handle a
   * missing key.
   */
  countByStates(stateIds: readonly number[]): Promise<ReadonlyMap<number, number>>;

  /**
   * Active cases per legal qualification id, for the `activeCases` of
   * `GET /legal-qualifications` and `GET /legal-qualifications/{id}` (CA-47.8).
   * Same promise about missing keys.
   *
   * **The predicate is not the one of `countByStates`**: here only active cases
   * count (not in a terminal state), a case in the initial state **does**
   * count, and so does one in a hand-written state. A
   * qualification given de baja still counts the cases that hold it (RN12).
   */
  countByQualifications(qualificationIds: readonly number[]): Promise<ReadonlyMap<number, number>>;
}

export const ActiveCasesCounterPort = Symbol('ActiveCasesCounterPort');
