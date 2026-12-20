import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { connectFirestoreEmulator, getFirestore, provideFirestore } from '@angular/fire/firestore';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { environment } from '../environments/environment';

/** Playwright sets this flag so dev builds talk to the local Firestore emulator. */
const E2E_EMULATOR_FLAG = 'firestoreEmulator';
const E2E_PROJECT_ID = 'demo-carbs-e2e';
const useEmulator = () => isDevMode() && localStorage.getItem(E2E_EMULATOR_FLAG) === 'true';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideFirebaseApp(() =>
      initializeApp(
        useEmulator()
          ? { ...environment.firebaseConfig, projectId: E2E_PROJECT_ID }
          : { ...environment.firebaseConfig },
      ),
    ),
    provideFirestore(() => {
      const firestore = getFirestore();
      if (useEmulator()) connectFirestoreEmulator(firestore, '127.0.0.1', 8080);
      return firestore;
    }),
  ],
};
