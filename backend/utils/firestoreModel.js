import crypto from 'crypto';
import { getDb } from '../config/db.js';

const BATCH_LIMIT = 450;

// Registry of collection models for populate() lookups
const modelRegistry = new Map();

export const generateId = () => crypto.randomBytes(12).toString('hex');

const isPlainObject = (val) =>
  val !== null &&
  typeof val === 'object' &&
  !Array.isArray(val) &&
  !(val instanceof Date) &&
  !(val instanceof RegExp);

const deepClone = (val) => {
  if (val instanceof Date) return val.toISOString();
  if (Array.isArray(val)) return val.map(deepClone);
  if (val && typeof val === 'object' && typeof val.toDate === 'function') {
    return val.toDate().toISOString();
  }
  if (isPlainObject(val)) {
    const copy = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        copy[k] = deepClone(v);
      }
    }
    return copy;
  }
  return val;
};

// Serialize JS values into Firestore-safe structures (strip undefined & convert Date -> ISO string)
export const serializeForFirestore = (value) => {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object' && typeof value.toDate === 'function') {
    return value.toDate().toISOString();
  }
  if (Array.isArray(value)) {
    return value
      .map(serializeForFirestore)
      .filter((item) => item !== undefined);
  }
  if (isPlainObject(value)) {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      const serialized = serializeForFirestore(val);
      if (serialized !== undefined) {
        out[key] = serialized;
      }
    }
    return out;
  }
  return value;
};

// Convert Firestore Timestamps into ISO strings recursively
export const deserializeFromFirestore = (value) => {
  if (value === null || value === undefined) return value;
  if (typeof value === 'object' && typeof value.toDate === 'function') {
    return value.toDate().toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(deserializeFromFirestore);
  }
  if (isPlainObject(value)) {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      out[key] = deserializeFromFirestore(val);
    }
    return out;
  }
  return value;
};

const isValidDocId = (id) =>
  typeof id === 'string' && id.trim().length > 0 && !id.includes('/');

const normalizeIdString = (val) => {
  if (val === null || val === undefined) return val;
  if (typeof val === 'object' && val._id !== undefined) return String(val._id);
  return String(val);
};

// Normalize comparable values (handles Date, ISO date strings, epoch ms)
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

const toComparableNumber = (val) => {
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'number') return val;
  if (typeof val === 'string' && ISO_DATE_RE.test(val)) {
    const parsed = Date.parse(val);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return null;
};

const compareValues = (a, b) => {
  const numA = toComparableNumber(a);
  const numB = toComparableNumber(b);
  if (numA !== null && numB !== null) {
    return numA - numB;
  }
  if (a === undefined || a === null) return b === undefined || b === null ? 0 : -1;
  if (b === undefined || b === null) return 1;
  if (typeof a === 'string' && typeof b === 'string') {
    return a.localeCompare(b);
  }
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
};

const matchesSingleValue = (fieldVal, condVal) => {
  if (condVal instanceof RegExp) {
    if (typeof fieldVal !== 'string') return false;
    return condVal.test(fieldVal);
  }
  if (condVal instanceof Date) {
    const a = toComparableNumber(fieldVal);
    return a !== null && a === condVal.getTime();
  }
  if (fieldVal === condVal) return true;
  if (fieldVal !== undefined && fieldVal !== null && condVal !== undefined && condVal !== null) {
    if (typeof fieldVal === 'object' && typeof fieldVal.toString === 'function' && typeof condVal === 'string') {
      return String(fieldVal) === condVal;
    }
    if (typeof condVal === 'object' && typeof condVal.toString === 'function' && typeof fieldVal === 'string') {
      return fieldVal === String(condVal);
    }
  }
  return false;
};

const isOperatorObject = (val) =>
  isPlainObject(val) && Object.keys(val).some((k) => k.startsWith('$'));

export const matchesFilter = (doc, filter = {}) => {
  if (!filter || Object.keys(filter).length === 0) return true;

  for (const [key, condition] of Object.entries(filter)) {
    if (key === '$or') {
      if (!Array.isArray(condition)) continue;
      if (!condition.some((subFilter) => matchesFilter(doc, subFilter))) {
        return false;
      }
      continue;
    }

    if (key === '$and') {
      if (!Array.isArray(condition)) continue;
      if (!condition.every((subFilter) => matchesFilter(doc, subFilter))) {
        return false;
      }
      continue;
    }

    const fieldVal = doc[key];

    if (condition instanceof RegExp) {
      if (Array.isArray(fieldVal)) {
        if (!fieldVal.some((item) => typeof item === 'string' && condition.test(item))) {
          return false;
        }
      } else if (typeof fieldVal !== 'string' || !condition.test(fieldVal)) {
        return false;
      }
      continue;
    }

    if (isOperatorObject(condition)) {
      if ('$exists' in condition) {
        const exists = fieldVal !== undefined && fieldVal !== null;
        if (Boolean(condition.$exists) !== exists) return false;
      }

      if ('$regex' in condition) {
        const flags = condition.$options || '';
        const regex =
          condition.$regex instanceof RegExp
            ? condition.$regex
            : new RegExp(condition.$regex, flags);
        if (Array.isArray(fieldVal)) {
          if (!fieldVal.some((item) => typeof item === 'string' && regex.test(item))) {
            return false;
          }
        } else if (typeof fieldVal !== 'string' || !regex.test(fieldVal)) {
          return false;
        }
      }

      if ('$in' in condition) {
        const targets = Array.isArray(condition.$in) ? condition.$in : [condition.$in];
        if (Array.isArray(fieldVal)) {
          const matched = fieldVal.some((fv) =>
            targets.some((t) => matchesSingleValue(fv, t))
          );
          if (!matched) return false;
        } else {
          const matched = targets.some((t) => matchesSingleValue(fieldVal, t));
          if (!matched) return false;
        }
      }

      if ('$nin' in condition) {
        const targets = Array.isArray(condition.$nin) ? condition.$nin : [condition.$nin];
        if (Array.isArray(fieldVal)) {
          const matched = fieldVal.some((fv) =>
            targets.some((t) => matchesSingleValue(fv, t))
          );
          if (matched) return false;
        } else {
          const matched = targets.some((t) => matchesSingleValue(fieldVal, t));
          if (matched) return false;
        }
      }

      if ('$eq' in condition) {
        if (!matchesSingleValue(fieldVal, condition.$eq)) return false;
      }

      if ('$ne' in condition) {
        if (matchesSingleValue(fieldVal, condition.$ne)) return false;
      }

      if ('$gt' in condition) {
        if (fieldVal === undefined || fieldVal === null) return false;
        if (compareValues(fieldVal, condition.$gt) <= 0) return false;
      }

      if ('$gte' in condition) {
        if (fieldVal === undefined || fieldVal === null) return false;
        if (compareValues(fieldVal, condition.$gte) < 0) return false;
      }

      if ('$lt' in condition) {
        if (fieldVal === undefined || fieldVal === null) return false;
        if (compareValues(fieldVal, condition.$lt) >= 0) return false;
      }

      if ('$lte' in condition) {
        if (fieldVal === undefined || fieldVal === null) return false;
        if (compareValues(fieldVal, condition.$lte) > 0) return false;
      }

      continue;
    }

    if (Array.isArray(fieldVal)) {
      if (!fieldVal.some((fv) => matchesSingleValue(fv, condition))) return false;
    } else if (!matchesSingleValue(fieldVal, condition)) {
      return false;
    }
  }

  return true;
};

const applyProjection = (obj, projection) => {
  if (!projection || !obj) return obj;

  const tokens =
    typeof projection === 'string'
      ? projection.trim().split(/\s+/).filter(Boolean)
      : Object.entries(projection)
          .filter(([, v]) => v !== undefined)
          .map(([k, v]) => (v ? k : `-${k}`));

  if (tokens.length === 0) return obj;

  const excludes = tokens.filter((t) => t.startsWith('-')).map((t) => t.slice(1));
  const includes = tokens.filter((t) => !t.startsWith('-'));

  if (includes.length > 0) {
    const out = {};
    if (!excludes.includes('_id') && obj._id !== undefined) {
      out._id = obj._id;
    }
    for (const rawField of includes) {
      const field = rawField === 'id' ? '_id' : rawField;
      if (obj[field] !== undefined) {
        out[field] = obj[field];
      }
    }
    return out;
  }

  const out = { ...obj };
  for (const field of excludes) {
    delete out[field];
  }
  return out;
};

const applySort = (docs, sortSpec) => {
  if (!sortSpec || Object.keys(sortSpec).length === 0) return docs;

  const entries = Object.entries(sortSpec).map(([field, dir]) => [
    field,
    dir === -1 || dir === 'desc' || dir === 'descending' ? -1 : 1
  ]);

  return [...docs].sort((a, b) => {
    for (const [field, multiplier] of entries) {
      const cmp = compareValues(a[field], b[field]);
      if (cmp !== 0) return cmp * multiplier;
    }
    return 0;
  });
};

const commitInBatches = async (operations) => {
  if (operations.length === 0) return;
  const db = getDb();
  for (let i = 0; i < operations.length; i += BATCH_LIMIT) {
    const batch = db.batch();
    const chunk = operations.slice(i, i + BATCH_LIMIT);
    for (const op of chunk) {
      if (op.type === 'set') {
        batch.set(op.ref, op.data, op.options || {});
      } else if (op.type === 'update') {
        batch.update(op.ref, op.data);
      } else if (op.type === 'delete') {
        batch.delete(op.ref);
      }
    }
    await batch.commit();
  }
};

const buildRawFirestoreQuery = (colRef, filter = {}) => {
  if (!filter || Object.keys(filter).length === 0) return colRef;

  // Skip Firestore pushdown if _id is used directly (handled separately)
  if ('_id' in filter && !isOperatorObject(filter._id) && Object.keys(filter).length === 1) {
    return null;
  }

  let query = colRef;
  let hasClause = false;

  for (const [key, value] of Object.entries(filter)) {
    if (key.startsWith('$') || key === '_id') continue;
    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      query = query.where(key, '==', value);
      hasClause = true;
    }
  }

  return hasClause ? query : colRef;
};

export const createFirestoreModel = (modelName, collectionName, options = {}) => {
  const {
    defaults = {},
    methods = {},
    beforeSave = null,
    uniqueFields = [],
    compoundUniqueFields = [],
    subdocumentIdFields = [],
    trimFields = [],
    uppercaseFields = [],
    refs = {},
    timestamps = true,
    cacheTtlMs = 0
  } = options;

  const getCol = () => getDb().collection(collectionName);

  // Per-collection in-memory TTL cache (deduplicates concurrent loads & auto-invalidates on writes)
  let cacheDocs = null;
  let cacheExpiresAt = 0;
  let cachePending = null;

  const invalidateCache = () => {
    cacheDocs = null;
    cacheExpiresAt = 0;
  };

  const loadCachedCollection = async () => {
    if (cacheDocs && Date.now() < cacheExpiresAt) {
      return cacheDocs;
    }
    if (cachePending) {
      return cachePending;
    }
    cachePending = (async () => {
      try {
        const snap = await getCol().get();
        const docs = snap.docs.map((d) => {
          const data = deserializeFromFirestore(d.data() || {});
          data._id = d.id;
          return data;
        });
        cacheDocs = docs;
        cacheExpiresAt = Date.now() + cacheTtlMs;
        return docs;
      } finally {
        cachePending = null;
      }
    })();
    return cachePending;
  };

  const normalizeData = (data, { assignSubdocIds = true } = {}) => {
    const normalized = { ...data };

    for (const field of trimFields) {
      if (typeof normalized[field] === 'string') {
        normalized[field] = normalized[field].trim();
      }
    }

    for (const field of uppercaseFields) {
      if (typeof normalized[field] === 'string') {
        normalized[field] = normalized[field].toUpperCase();
      }
    }

    if (assignSubdocIds) {
      for (const field of subdocumentIdFields) {
        if (Array.isArray(normalized[field])) {
          normalized[field] = normalized[field].map((item) => {
            if (!isPlainObject(item)) return item;
            if (!item._id) {
              return { ...item, _id: generateId() };
            }
            return { ...item };
          });
        }
      }
    }

    return normalized;
  };

  const applyDefaults = (data) => {
    const result = {};
    for (const [key, defVal] of Object.entries(defaults)) {
      if (data[key] === undefined) {
        result[key] =
          typeof defVal === 'function' ? defVal() : deepClone(defVal);
      }
    }
    return { ...result, ...deepClone(data) };
  };

  const checkUniqueConstraints = async (docData, currentId) => {
    const col = getCol();

    for (const field of uniqueFields) {
      const val = docData[field];
      if (val === undefined || val === null || val === '') continue;
      const snap = await col.where(field, '==', val).limit(2).get();
      const duplicate = snap.docs.find((d) => d.id !== currentId);
      if (duplicate) {
        const err = new Error(`Duplicate value for unique field "${field}"`);
        err.code = 11000;
        throw err;
      }
    }

    for (const fields of compoundUniqueFields) {
      let query = col;
      let skip = false;
      for (const field of fields) {
        const val = docData[field];
        if (val === undefined || val === null || val === '') {
          skip = true;
          break;
        }
        query = query.where(field, '==', val);
      }
      if (skip) continue;
      const snap = await query.limit(2).get();
      const duplicate = snap.docs.find((d) => d.id !== currentId);
      if (duplicate) {
        const err = new Error(`Duplicate value for unique index (${fields.join(', ')})`);
        err.code = 11000;
        throw err;
      }
    }
  };

  class FirestoreDocument {
    constructor(data = {}, docId = null, isNew = true) {
      const base = isNew ? applyDefaults(data) : deepClone(data);
      const id = docId || (base._id ? String(base._id) : null);

      Object.assign(this, base);
      if (id) {
        this._id = id;
      }

      // Non-enumerable internal tracking metadata
      Object.defineProperty(this, '_isNew', {
        value: isNew,
        writable: true,
        enumerable: false,
        configurable: true
      });
      Object.defineProperty(this, '_original', {
        value: isNew ? {} : deepClone(base),
        writable: true,
        enumerable: false,
        configurable: true
      });

      for (const [name, fn] of Object.entries(methods)) {
        Object.defineProperty(this, name, {
          value: fn.bind(this),
          writable: true,
          enumerable: false,
          configurable: true
        });
      }
    }

    isModified(field) {
      if (this._isNew) return this[field] !== undefined;
      return JSON.stringify(this[field]) !== JSON.stringify(this._original[field]);
    }

    toObject() {
      const out = {};
      for (const [key, val] of Object.entries(this)) {
        if (val !== undefined) {
          out[key] = deepClone(val);
        }
      }
      return out;
    }

    toJSON() {
      return this.toObject();
    }

    async save() {
      const col = getCol();
      const isNew = this._isNew;

      if (beforeSave) {
        await beforeSave(this, {
          isNew,
          isModified: (field) => this.isModified(field)
        });
      }

      const docId = this._id && isValidDocId(String(this._id))
        ? String(this._id)
        : col.doc().id;

      const raw = this.toObject();
      const now = new Date().toISOString();

      if (timestamps) {
        if (isNew || !raw.createdAt) {
          raw.createdAt = raw.createdAt ? deepClone(raw.createdAt) : now;
        }
        raw.updatedAt = now;
      }

      const normalized = normalizeData(raw);
      delete normalized._id;

      await checkUniqueConstraints(normalized, docId);

      const payload = serializeForFirestore(normalized);
      await col.doc(docId).set(payload);
      invalidateCache();

      this._id = docId;
      if (timestamps) {
        this.createdAt = normalized.createdAt;
        this.updatedAt = normalized.updatedAt;
      }
      for (const field of subdocumentIdFields) {
        if (normalized[field] !== undefined) {
          this[field] = normalized[field];
        }
      }
      for (const field of [...trimFields, ...uppercaseFields]) {
        if (normalized[field] !== undefined) {
          this[field] = normalized[field];
        }
      }

      this._isNew = false;
      this._original = deepClone(this.toObject());
      return this;
    }
  }

  const snapToDoc = (snap, isPlain = false) => {
    if (!snap || !snap.exists) return null;
    const data = deserializeFromFirestore(snap.data() || {});
    data._id = snap.id;
    return isPlain ? data : new FirestoreDocument(data, snap.id, false);
  };

  const populateDocs = async (docs, populateSpecs) => {
    if (!docs.length || !populateSpecs.length) return docs;

    for (const { path, select } of populateSpecs) {
      const targetModelName = refs[path];
      const TargetModel = targetModelName ? modelRegistry.get(targetModelName) : null;
      if (!TargetModel) continue;

      const uniqueIds = new Set();
      for (const doc of docs) {
        const refVal = doc[path];
        if (!refVal) continue;
        const refId = normalizeIdString(refVal);
        if (isValidDocId(refId)) uniqueIds.add(refId);
      }

      if (uniqueIds.size === 0) continue;

      const db = getDb();
      const targetCol = db.collection(TargetModel.collectionName);
      const idArray = [...uniqueIds];
      const docMap = new Map();

      // Firestore getAll supports batch fetching references
      for (let i = 0; i < idArray.length; i += 100) {
        const chunk = idArray.slice(i, i + 100).map((id) => targetCol.doc(id));
        const snaps = await db.getAll(...chunk);
        for (const snap of snaps) {
          if (snap.exists) {
            const raw = deserializeFromFirestore(snap.data() || {});
            raw._id = snap.id;
            docMap.set(snap.id, select ? applyProjection(raw, select) : raw);
          }
        }
      }

      for (const doc of docs) {
        const refVal = doc[path];
        if (!refVal) continue;
        const refId = normalizeIdString(refVal);
        doc[path] = docMap.get(refId) || null;
      }
    }

    return docs;
  };

  class QueryBuilder {
    constructor(mode, filterOrId) {
      this._mode = mode; // 'many' | 'one' | 'byId'
      this._filterOrId = filterOrId;
      this._sort = null;
      this._projection = null;
      this._limitVal = null;
      this._skipVal = 0;
      this._populates = [];
      this._lean = false;
      this._bypassCache = false;
    }

    bypassCache() {
      this._bypassCache = true;
      return this;
    }

    sort(sortObj) {
      this._sort = sortObj;
      return this;
    }

    select(projection) {
      this._projection = projection;
      return this;
    }

    limit(n) {
      this._limitVal = Number(n);
      return this;
    }

    skip(n) {
      this._skipVal = Number(n) || 0;
      return this;
    }

    populate(path, select) {
      this._populates.push({ path, select });
      return this;
    }

    lean() {
      this._lean = true;
      return this;
    }

    async exec() {
      const col = getCol();

      if (this._mode === 'byId') {
        const id = normalizeIdString(this._filterOrId);
        if (!isValidDocId(id)) return null;

        let doc = null;
        if (cacheTtlMs > 0 && !this._bypassCache) {
          const allDocs = await loadCachedCollection();
          const hit = allDocs.find((d) => d._id === id);
          if (!hit) return null;
          doc = this._lean ? deepClone(hit) : new FirestoreDocument(deepClone(hit), id, false);
        } else {
          const snap = await col.doc(id).get();
          if (!snap.exists) return null;
          doc = snapToDoc(snap, this._lean);
        }

        if (this._populates.length > 0) {
          await populateDocs([doc], this._populates);
        }
        if (this._projection) {
          const projected = applyProjection(
            this._lean ? doc : doc.toObject(),
            this._projection
          );
          doc = this._lean ? projected : new FirestoreDocument(projected, id, false);
        }
        return doc;
      }

      const filter = this._filterOrId || {};
      let docs = [];

      if (cacheTtlMs > 0 && !this._bypassCache) {
        const allDocs = await loadCachedCollection();
        docs = allDocs
          .filter((doc) => matchesFilter(doc, filter))
          .map((d) => (this._lean ? deepClone(d) : new FirestoreDocument(deepClone(d), d._id, false)));
      } else if (
        '_id' in filter &&
        !isOperatorObject(filter._id) &&
        Object.keys(filter).length === 1
      ) {
        // Fast path for direct _id lookup in findOne({ _id })
        const id = normalizeIdString(filter._id);
        if (isValidDocId(id)) {
          const snap = await col.doc(id).get();
          if (snap.exists) {
            docs = [snapToDoc(snap, this._lean)];
          }
        }
      } else {
        const query = buildRawFirestoreQuery(col, filter) || col;
        const snap = await query.get();
        docs = snap.docs
          .map((d) => snapToDoc(d, this._lean))
          .filter((doc) => matchesFilter(doc, filter));
      }

      if (this._sort) {
        docs = applySort(docs, this._sort);
      }

      if (this._mode === 'one') {
        if (docs.length === 0) return null;
        let doc = docs[0];
        if (this._populates.length > 0) {
          await populateDocs([doc], this._populates);
        }
        if (this._projection) {
          const projected = applyProjection(
            this._lean ? doc : doc.toObject(),
            this._projection
          );
          doc = this._lean ? projected : new FirestoreDocument(projected, doc._id, false);
        }
        return doc;
      }

      if (this._skipVal > 0) {
        docs = docs.slice(this._skipVal);
      }
      if (this._limitVal !== null && this._limitVal >= 0) {
        docs = docs.slice(0, this._limitVal);
      }

      if (this._populates.length > 0) {
        await populateDocs(docs, this._populates);
      }

      if (this._projection) {
        docs = docs.map((doc) => {
          const projected = applyProjection(
            this._lean ? doc : doc.toObject(),
            this._projection
          );
          return this._lean ? projected : new FirestoreDocument(projected, doc._id, false);
        });
      }

      return docs;
    }

    then(resolve, reject) {
      return this.exec().then(resolve, reject);
    }

    catch(reject) {
      return this.exec().catch(reject);
    }

    finally(cb) {
      return this.exec().finally(cb);
    }
  }

  // Static methods attached to the FirestoreDocument class
  FirestoreDocument.modelName = modelName;
  FirestoreDocument.collectionName = collectionName;
  FirestoreDocument.clearCache = invalidateCache;

  FirestoreDocument.find = (filter = {}) => new QueryBuilder('many', filter);
  FirestoreDocument.findOne = (filter = {}) => new QueryBuilder('one', filter);
  FirestoreDocument.findById = (id) => new QueryBuilder('byId', id);

  FirestoreDocument.countDocuments = async (filter = {}) => {
    const docs = await new QueryBuilder('many', filter).lean();
    return docs.length;
  };

  FirestoreDocument.create = async (input) => {
    if (Array.isArray(input)) {
      const created = [];
      for (const item of input) {
        const doc = new FirestoreDocument(item);
        await doc.save();
        created.push(doc);
      }
      return created;
    }
    const doc = new FirestoreDocument(input);
    await doc.save();
    return doc;
  };

  FirestoreDocument.insertMany = async (items = []) => {
    const col = getCol();
    const now = new Date().toISOString();
    const ops = [];
    const createdDocs = [];

    for (const item of items) {
      const doc = new FirestoreDocument(item);
      if (beforeSave) {
        await beforeSave(doc, {
          isNew: true,
          isModified: () => true
        });
      }
      const docId = doc._id && isValidDocId(String(doc._id))
        ? String(doc._id)
        : col.doc().id;
      const raw = doc.toObject();
      if (timestamps) {
        raw.createdAt = raw.createdAt ? deepClone(raw.createdAt) : now;
        raw.updatedAt = raw.updatedAt ? deepClone(raw.updatedAt) : now;
      }
      const normalized = normalizeData(raw);
      delete normalized._id;
      const payload = serializeForFirestore(normalized);

      ops.push({ type: 'set', ref: col.doc(docId), data: payload });
      createdDocs.push(new FirestoreDocument({ ...normalized, _id: docId }, docId, false));
    }

    await commitInBatches(ops);
    invalidateCache();
    return createdDocs;
  };

  FirestoreDocument.findByIdAndUpdate = async (id, update = {}, opts = {}) => {
    const cleanId = normalizeIdString(id);
    if (!isValidDocId(cleanId)) return null;

    const col = getCol();
    const docRef = col.doc(cleanId);
    const snap = await docRef.get();
    if (!snap.exists) return null;

    const existing = deserializeFromFirestore(snap.data() || {});
    const setFields = isPlainObject(update.$set) ? update.$set : update;
    const cleanUpdate = serializeForFirestore({ ...setFields });
    delete cleanUpdate._id;

    if (timestamps) {
      cleanUpdate.updatedAt = new Date().toISOString();
    }

    await docRef.set(cleanUpdate, { merge: true });
    invalidateCache();

    if (opts.new === false) {
      return new FirestoreDocument({ ...existing, _id: cleanId }, cleanId, false);
    }
    return new FirestoreDocument(
      { ...existing, ...cleanUpdate, _id: cleanId },
      cleanId,
      false
    );
  };

  FirestoreDocument.findByIdAndDelete = async (id) => {
    const cleanId = normalizeIdString(id);
    if (!isValidDocId(cleanId)) return null;

    const col = getCol();
    const docRef = col.doc(cleanId);
    const snap = await docRef.get();
    if (!snap.exists) return null;

    const existing = deserializeFromFirestore(snap.data() || {});
    await docRef.delete();
    invalidateCache();
    return new FirestoreDocument({ ...existing, _id: cleanId }, cleanId, false);
  };

  FirestoreDocument.findOneAndDelete = async (filter = {}) => {
    const found = await new QueryBuilder('one', filter).bypassCache().lean();
    if (!found) return null;
    await getCol().doc(found._id).delete();
    invalidateCache();
    return new FirestoreDocument(found, found._id, false);
  };

  FirestoreDocument.updateMany = async (filter = {}, update = {}) => {
    const matched = await new QueryBuilder('many', filter).bypassCache().lean();
    if (matched.length === 0) return { matchedCount: 0, modifiedCount: 0 };

    const col = getCol();
    const setFields = isPlainObject(update.$set) ? update.$set : update;
    const payload = serializeForFirestore({ ...setFields });
    delete payload._id;

    if (timestamps) {
      payload.updatedAt = new Date().toISOString();
    }

    const ops = matched.map((doc) => ({
      type: 'set',
      ref: col.doc(doc._id),
      data: payload,
      options: { merge: true }
    }));

    await commitInBatches(ops);
    invalidateCache();
    return { matchedCount: matched.length, modifiedCount: matched.length };
  };

  FirestoreDocument.deleteMany = async (filter = {}) => {
    const matched = await new QueryBuilder('many', filter).bypassCache().lean();
    if (matched.length === 0) return { deletedCount: 0 };

    const col = getCol();
    const ops = matched.map((doc) => ({
      type: 'delete',
      ref: col.doc(doc._id)
    }));

    await commitInBatches(ops);
    invalidateCache();
    return { deletedCount: matched.length };
  };

  modelRegistry.set(modelName, FirestoreDocument);
  return FirestoreDocument;
};
