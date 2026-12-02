/**
 * Loads a dataset from the Node.js Express API.
 *
 * In development, Vite proxies /api/* to http://localhost:3001.
 * In production, the client is built and served by Express from /dist.
 *
 * @param {string} route - e.g. '/api/transactions'
 * @returns {Promise<Array<Object>>} Parsed array of row objects
 */
export async function loadDataset(route) {
  const response = await fetch(route);
  if (!response.ok) {
    throw new Error(`API error for ${route}: ${response.status} ${response.statusText}`);
  }
  const json = await response.json();
  if (!json.ok) {
    throw new Error(`Server error for ${route}: ${json.error}`);
  }
  return json.data;
}
