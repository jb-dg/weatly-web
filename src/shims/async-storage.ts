const AsyncStorage = {
  async getItem(key: string) {
    return window.localStorage.getItem(key);
  },
  async setItem(key: string, value: string) {
    window.localStorage.setItem(key, value);
  },
  async removeItem(key: string) {
    window.localStorage.removeItem(key);
  },
  async multiRemove(keys: string[]) {
    keys.forEach((key) => window.localStorage.removeItem(key));
  },
};

export default AsyncStorage;
