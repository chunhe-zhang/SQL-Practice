// Keep practice usable on standalone mirrors and during a network interruption.
const guest = {
  getItem(key) { return localStorage.getItem(key); },
  setItem(key, value) { localStorage.setItem(key, value); },
  removeItem(key) { localStorage.removeItem(key); }
};
const account = import('/Personal-Website/study/account.js')
  .then(module => module.ready).catch(() => null);
const scoped = await Promise.race([account, new Promise(resolve => setTimeout(resolve, 4500))]);
export const records = scoped || guest;
if (!scoped) account.then(late => {
  if (late) document.dispatchEvent(new Event('study-refresh-needed'));
});
