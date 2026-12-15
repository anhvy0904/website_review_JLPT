// One identity per document. Sign-in/out reloads the app so pending effects
// from the old learner can only write to that learner's namespace.
const namespace = 'jlpt:user:';
let prefix = '';

export function selectLearner(id?: string) {
  prefix = id ? namespace + id + ':' : '';
}

export const learnerStorage = {
  getItem(key: string) {
    return localStorage.getItem(prefix + key);
  },
  setItem(key: string, value: string) {
    localStorage.setItem(prefix + key, value);
  },
  removeItem(key: string) {
    localStorage.removeItem(prefix + key);
  },
  keys() {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (prefix ? key.startsWith(prefix) : !key.startsWith(namespace))) {
        keys.push(key.slice(prefix.length));
      }
    }
    return keys;
  },
};
