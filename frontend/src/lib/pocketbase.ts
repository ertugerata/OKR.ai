import PocketBase from 'pocketbase';

const pbUrl =
  import.meta.env.VITE_POCKETBASE_URL ||
  (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
export const pb = new PocketBase(pbUrl);
