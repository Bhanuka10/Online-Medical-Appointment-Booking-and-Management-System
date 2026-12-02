/**
 * Shared Firestore plumbing for all repositories.
 *
 * Repositories are the only modules that touch Firestore. They return plain
 * objects in which every Firestore Timestamp has been converted to an ISO-8601
 * UTC string, so the layers above never deal with Firestore types.
 *
 * Every method accepts an optional transaction (`tx`). Inside a transaction
 * Firestore requires all reads to happen before the first write.
 */
import { db, Timestamp } from '../config/firebase.js';

export const now = () => Timestamp.now();

/** Recursively converts Firestore Timestamps into ISO strings. */
export function fromFirestore(value) {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(fromFirestore);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fromFirestore(item)]));
  }
  return value;
}

export const toObject = (snapshot) => (snapshot.exists ? fromFirestore(snapshot.data()) : null);
const toObjects = (querySnapshot) => querySnapshot.docs.map((doc) => fromFirestore(doc.data()));

export function createRepository(collectionName) {
  const collection = db.collection(collectionName);
  const ref = (id) => collection.doc(String(id));

  return {
    collection,
    ref,

    async get(id, tx) {
      if (!id) return null;
      const snapshot = tx ? await tx.get(ref(id)) : await ref(id).get();
      return toObject(snapshot);
    },

    /** Loads several documents in one round trip. Returns a Map keyed by id. */
    async getMany(ids) {
      const unique = [...new Set(ids.filter(Boolean))];
      const result = new Map();
      if (unique.length === 0) return result;
      const snapshots = await db.getAll(...unique.map(ref));
      snapshots.forEach((snapshot) => {
        if (snapshot.exists) result.set(snapshot.id, fromFirestore(snapshot.data()));
      });
      return result;
    },

    async list() {
      return toObjects(await collection.get());
    },

    /** Equality-only queries: served by Firestore's automatic single-field indexes. */
    async findWhere(filters, tx) {
      let query = collection;
      for (const [field, value] of Object.entries(filters)) query = query.where(field, '==', value);
      return toObjects(tx ? await tx.get(query) : await query.get());
    },

    async create(id, data, tx) {
      if (tx) tx.create(ref(id), data);
      else await ref(id).create(data);
    },

    async set(id, data, tx) {
      if (tx) tx.set(ref(id), data);
      else await ref(id).set(data);
    },

    async update(id, data, tx) {
      if (tx) tx.update(ref(id), data);
      else await ref(id).update(data);
    },

    async remove(id, tx) {
      if (tx) tx.delete(ref(id));
      else await ref(id).delete();
    },
  };
}

export const runTransaction = (work) => db.runTransaction(work);
export { db };
