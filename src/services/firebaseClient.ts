/// <reference types="vite/client" />
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  enableIndexedDbPersistence,
  Firestore,
  collection,
  doc,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';

export interface FirebaseClientConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
}

// Read from environment variables if present
const envConfig: FirebaseClientConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let isOfflinePersistenceEnabled = false;

/**
 * Initializes client-side Firebase with Offline IndexedDB Persistence.
 * Safe & resilient: will not throw or break if config is not yet supplied.
 */
export function getFirebaseClientDb(): Firestore | null {
  if (db) return db;

  const existingApps = getApps();
  if (existingApps.length > 0) {
    app = existingApps[0];
    db = getFirestore(app);
    return db;
  }

  // Check if minimal required configuration is provided
  if (envConfig.apiKey && envConfig.projectId) {
    try {
      app = initializeApp(envConfig);
      db = getFirestore(app);

      // ACTIVAR MODO OFFLINE (Sincronización en segundo plano con IndexedDB)
      if (!isOfflinePersistenceEnabled && typeof window !== 'undefined') {
        enableIndexedDbPersistence(db)
          .then(() => {
            isOfflinePersistenceEnabled = true;
            console.log('⚡ [Firebase Client] Persistencia Offline IndexedDB activada con éxito.');
          })
          .catch((err) => {
            if (err.code === 'failed-precondition') {
              console.warn('⚠️ [Firebase] Múltiples pestañas abiertas; la persistencia offline funciona en una sola pestaña.');
            } else if (err.code === 'unimplemented') {
              console.warn('⚠️ [Firebase] El navegador no soporta persistencia IndexedDB.');
            }
          });
      }

      console.log('🔥 [Firebase Client] Conectado exitosamente a Firebase Cloud Firestore.');
      return db;
    } catch (err) {
      console.warn('⚠️ [Firebase Client] Error al inicializar Firebase client:', err);
      return null;
    }
  }

  return null;
}

/**
 * Guarda o sincroniza un cierre de caja en la colección de Firestore en cliente
 */
export async function syncClosureToClientFirestore(closureData: any): Promise<boolean> {
  const firestoreInstance = getFirebaseClientDb();
  if (!firestoreInstance) return false;

  try {
    const docId = closureData.id || closureData.receiptCode;
    const closureDocRef = doc(collection(firestoreInstance, 'cierres_caja'), docId);

    await setDoc(
      closureDocRef,
      {
        ...closureData,
        fechaGuardadoCliente: serverTimestamp(),
      },
      { merge: true }
    );

    return true;
  } catch (err) {
    console.error('Error al sincronizar con Firestore en cliente:', err);
    return false;
  }
}

export { db };
