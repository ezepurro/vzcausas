import { ProceduralState } from '../../domain/entities/procedural-states';

/**
 * What the `GET`s of `/procedural-states` hand to the HTTP layer: the state
 * plus its `caseCount` (contract V6 §3.4, D-70). A read model, not an entity:
 * `caseCount` is computed by `cases` on every read, it is not part of the
 * state and the state never stores it.
 *
 * `caseCount` counts the cases that are in the state, **active or not** (also
 * those in a terminal state such as "Archivada"). It replaced `activeCases`
 * for procedural states only; the other resources keep theirs.
 */
export type ProceduralStateWithCaseCount = {
  procState: ProceduralState;
  caseCount: number;
};
