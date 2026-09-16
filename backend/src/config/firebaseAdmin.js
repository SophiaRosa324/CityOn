function credenciais(cert) {
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
  if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) return null;

  return cert({
    projectId: FIREBASE_PROJECT_ID,
    clientEmail: FIREBASE_CLIENT_EMAIL,
    privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  });
}

function firebaseAuth() {
  // Mantém a API disponível mesmo antes de `npm install` ser executado após
  // uma atualização; o endpoint do Google responderá como indisponível.
  let cert;
  let getApps;
  let initializeApp;
  let getAuth;
  try {
    ({ cert, getApps, initializeApp } = require('firebase-admin/app'));
    ({ getAuth } = require('firebase-admin/auth'));
  } catch {
    return null;
  }

  const credential = credenciais(cert);
  if (!credential) return null;

  const app = getApps()[0] || initializeApp({ credential });
  return getAuth(app);
}

module.exports = { firebaseAuth };
