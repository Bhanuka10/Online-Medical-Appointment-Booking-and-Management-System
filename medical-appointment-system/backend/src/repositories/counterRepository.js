/**
 * Human-readable sequential identifiers (DOC001, PAT001, APT0001, SPEC001).
 *
 * Each sequence is a document in the `counters` collection. Numbers are handed
 * out inside a Firestore transaction, so two concurrent requests can never
 * receive the same identifier.
 */
import { db, now, runTransaction } from './baseRepository.js';

const FORMATS = {
  doctors: { prefix: 'DOC', width: 3 },
  patients: { prefix: 'PAT', width: 3 },
  appointments: { prefix: 'APT', width: 4 },
  specializations: { prefix: 'SPEC', width: 3 },
};

export const formatId = (sequence, number) => {
  const { prefix, width } = FORMATS[sequence];
  return `${prefix}${String(number).padStart(width, '0')}`;
};

/**
 * Reads the next identifier inside a transaction.
 * Call `commit()` in the write phase of the same transaction to consume it.
 */
export async function reserveId(tx, sequence) {
  const ref = db.collection('counters').doc(sequence);
  const snapshot = await tx.get(ref);
  const next = (snapshot.exists ? snapshot.data().value : 0) + 1;
  return {
    id: formatId(sequence, next),
    commit: () => tx.set(ref, { value: next, updatedAt: now() }),
  };
}

/** Stand-alone variant for callers that do not already run a transaction. */
export async function generateId(sequence) {
  return runTransaction(async (tx) => {
    const reserved = await reserveId(tx, sequence);
    reserved.commit();
    return reserved.id;
  });
}
