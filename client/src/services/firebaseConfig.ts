// ============================================================
//  client/src/services/firebaseConfig.ts
//  Firebase Configuration for GroupConnect Real-Time Multiplayer
//  Uses Firebase Realtime Database (free Spark plan)
// ============================================================

import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getDatabase, type Database } from 'firebase/database';

const firebaseConfig = {
  apiKey: "AIzaSyDGkO8q-rVE8c3A5xW7aQJhIxUXt3zq_vQ",
  authDomain: "groupconnect-live.firebaseapp.com",
  databaseURL: "https://groupconnect-live-default-rtdb.firebaseio.com",
  projectId: "groupconnect-live",
  storageBucket: "groupconnect-live.firebasestorage.app",
  messagingSenderId: "578412367890",
  appId: "1:578412367890:web:a1b2c3d4e5f6a7b8c9d0e1",
};

let _app: FirebaseApp | null = null;
let _db: Database | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (!_app) {
    _app = initializeApp(firebaseConfig);
  }
  return _app;
}

export function getFirebaseDB(): Database {
  if (!_db) {
    _db = getDatabase(getFirebaseApp());
  }
  return _db;
}
