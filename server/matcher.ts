import crypto from 'node:crypto';

export interface ExclusionPair {
  participantAId: string;
  participantBId: string;
}

export interface MatchResult {
  ok: boolean;
  assignments?: Record<string, string>;
  error?: string;
}

/**
 * Cryptographically uniform Fisher-Yates shuffle using crypto.randomInt.
 */
function secureShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Generates a valid Secret Santa matching where:
 * - No participant is matched with themselves.
 * - Every participant gives to exactly one unique recipient.
 * - Every participant receives from exactly one unique giver.
 * - No pair listed in exclusions is matched in either direction.
 * - Valid solutions are explored in cryptographically random order.
 */
export function generateSecretSantaMatches(
  participantIds: string[],
  exclusions: ExclusionPair[]
): MatchResult {
  const uniqueIds = Array.from(new Set(participantIds));

  if (uniqueIds.length < 2) {
    return {
      ok: false,
      error: 'At least 2 registered volunteers are required to conduct the Secret Santa draw.',
    };
  }

  // Build forbidden adjacency map (self + bidirectional exclusions)
  const forbidden = new Map<string, Set<string>>();
  for (const id of uniqueIds) {
    forbidden.set(id, new Set([id]));
  }
  for (const ex of exclusions) {
    if (forbidden.has(ex.participantAId) && forbidden.has(ex.participantBId)) {
      forbidden.get(ex.participantAId)!.add(ex.participantBId);
      forbidden.get(ex.participantBId)!.add(ex.participantAId);
    }
  }

  // Precompute valid recipients per giver in randomized order
  const validRecipients = new Map<string, string[]>();
  for (const giver of uniqueIds) {
    const blocked = forbidden.get(giver)!;
    const candidates = uniqueIds.filter((r) => !blocked.has(r));
    if (candidates.length === 0) {
      return {
        ok: false,
        error:
          'One or more volunteers have too many exclusions to be matched. Please review the exclusion rules and try again.',
      };
    }
    validRecipients.set(giver, secureShuffle(candidates));
  }

  // Also ensure every participant can be received by at least one giver
  for (const recipient of uniqueIds) {
    const possibleGivers = uniqueIds.filter((g) => !forbidden.get(g)!.has(recipient));
    if (possibleGivers.length === 0) {
      return {
        ok: false,
        error:
          'Current exclusion rules make it impossible for everyone to receive a gift. Please adjust the exclusions.',
      };
    }
  }

  const assignment = new Map<string, string>();
  const usedRecipients = new Set<string>();
  const unassignedGivers = new Set<string>(secureShuffle(uniqueIds));

  let steps = 0;
  const maxSteps = 200_000;

  function backtrack(): boolean {
    if (unassignedGivers.size === 0) {
      return true;
    }
    if (++steps > maxSteps) {
      return false;
    }

    // MRV (Minimum Remaining Values) heuristic: pick the unassigned giver
    // with the fewest currently available recipients to prune dead ends immediately.
    let chosenGiver: string | null = null;
    let bestCandidates: string[] | null = null;

    for (const giver of unassignedGivers) {
      const candidates = validRecipients
        .get(giver)!
        .filter((r) => !usedRecipients.has(r));

      if (candidates.length === 0) {
        return false; // Dead end
      }

      if (bestCandidates === null || candidates.length < bestCandidates.length) {
        chosenGiver = giver;
        bestCandidates = candidates;
        if (candidates.length === 1) {
          break;
        }
      }
    }

    if (!chosenGiver || !bestCandidates) {
      return false;
    }

    unassignedGivers.delete(chosenGiver);

    // Shuffle candidate slice at each node for fairness
    const randomizedCandidates = secureShuffle(bestCandidates);
    for (const recipient of randomizedCandidates) {
      assignment.set(chosenGiver, recipient);
      usedRecipients.add(recipient);

      if (backtrack()) {
        return true;
      }

      assignment.delete(chosenGiver);
      usedRecipients.delete(recipient);
    }

    unassignedGivers.add(chosenGiver);
    return false;
  }

  const solved = backtrack();
  if (!solved) {
    return {
      ok: false,
      error:
        'Could not find a valid Secret Santa pairing with the current exclusion rules. Please relax one or more exclusions and try again.',
    };
  }

  const resultRecord: Record<string, string> = {};
  for (const [giver, recipient] of assignment.entries()) {
    resultRecord[giver] = recipient;
  }

  // Final defense-in-depth invariant verification
  const verificationError = verifyAssignments(uniqueIds, exclusions, resultRecord);
  if (verificationError) {
    return { ok: false, error: verificationError };
  }

  return { ok: true, assignments: resultRecord };
}

export function verifyAssignments(
  participantIds: string[],
  exclusions: ExclusionPair[],
  assignments: Record<string, string>
): string | null {
  const idSet = new Set(participantIds);
  const givers = Object.keys(assignments);
  const recipients = new Set<string>();

  if (givers.length !== idSet.size) {
    return 'Verification failed: giver count does not match participant count.';
  }

  const exclusionSet = new Set<string>();
  for (const ex of exclusions) {
    exclusionSet.add(`${ex.participantAId}::${ex.participantBId}`);
    exclusionSet.add(`${ex.participantBId}::${ex.participantAId}`);
  }

  for (const giver of givers) {
    const recipient = assignments[giver];
    if (!idSet.has(giver) || !idSet.has(recipient)) {
      return 'Verification failed: unknown participant ID in assignment.';
    }
    if (giver === recipient) {
      return 'Verification failed: self-assignment detected.';
    }
    if (recipients.has(recipient)) {
      return 'Verification failed: duplicate recipient detected.';
    }
    if (exclusionSet.has(`${giver}::${recipient}`)) {
      return 'Verification failed: exclusion pair violated.';
    }
    recipients.add(recipient);
  }

  if (recipients.size !== idSet.size) {
    return 'Verification failed: not all participants received a Secret Santa.';
  }

  return null;
}
