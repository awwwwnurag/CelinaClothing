import fs from 'fs';
import path from 'path';
import admin from 'firebase-admin';

let firestoreInstance = null;
let initializedProjectId = null;

const resolveCredential = () => {
  // 1. JSON string in env var (recommended for cloud deployments)
  if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    try {
      const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
      if (parsed.private_key) {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
      }
      initializedProjectId = parsed.project_id || process.env.FIREBASE_PROJECT_ID || null;
      return admin.credential.cert(parsed);
    } catch (error) {
      throw new Error(`Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON: ${error.message}`);
    }
  }

  // 2. Path to service account JSON file
  if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH) {
    const rawPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
    const resolvedPath = path.isAbsolute(rawPath)
      ? rawPath
      : path.resolve(process.cwd(), rawPath);

    if (!fs.existsSync(resolvedPath)) {
      throw new Error(`Firebase service account file not found at: ${resolvedPath}`);
    }

    const parsed = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
    if (parsed.private_key) {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    initializedProjectId = parsed.project_id || process.env.FIREBASE_PROJECT_ID || null;
    return admin.credential.cert(parsed);
  }

  // 3. Individual Firebase service account env vars
  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    initializedProjectId = process.env.FIREBASE_PROJECT_ID;
    return admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    });
  }

  // 4. Local Firestore Emulator (no credentials needed)
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    initializedProjectId = process.env.FIREBASE_PROJECT_ID || 'demo-celina';
    return null;
  }

  // 5. Application Default Credentials (GOOGLE_APPLICATION_CREDENTIALS / GCP)
  initializedProjectId = process.env.FIREBASE_PROJECT_ID || null;
  return admin.credential.applicationDefault();
};

const initFirebase = () => {
  if (firestoreInstance) {
    return firestoreInstance;
  }

  if (!admin.apps.length) {
    const credential = resolveCredential();
    const appConfig = {};

    if (credential) {
      appConfig.credential = credential;
    }

    if (initializedProjectId || process.env.FIREBASE_PROJECT_ID) {
      appConfig.projectId = initializedProjectId || process.env.FIREBASE_PROJECT_ID;
    }

    admin.initializeApp(appConfig);
  }

  const db = admin.firestore();
  db.settings({ ignoreUndefinedProperties: true });
  firestoreInstance = db;

  if (!initializedProjectId) {
    initializedProjectId = admin.app().options.projectId || 'default';
  }

  return firestoreInstance;
};

export const getDb = () => {
  if (!firestoreInstance) {
    return initFirebase();
  }
  return firestoreInstance;
};

const connectDB = () => {
  try {
    const db = initFirebase();
    const mode = process.env.FIRESTORE_EMULATOR_HOST
      ? `emulator (${process.env.FIRESTORE_EMULATOR_HOST})`
      : `project (${initializedProjectId || 'default'})`;
    console.log(`Firebase Firestore Connected: ${mode}`);
    return db;
  } catch (error) {
    console.error(`Error connecting to Firebase Firestore: ${error.message}`);
    console.error(
      'Set FIREBASE_SERVICE_ACCOUNT_KEY, FIREBASE_SERVICE_ACCOUNT_PATH, ' +
      'or FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY in backend/.env'
    );
    process.exit(1);
  }
};

export { admin };
export default connectDB;
