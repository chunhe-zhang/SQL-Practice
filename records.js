// Guest code is scratch space only. The pre-account records stay unchanged.
const scratch = 'cz-scratch:';
const guest = {
  getItem(key) {
    if (localStorage.getItem('cz-study:legacy-imported')) return null;
    return localStorage.getItem(key);
  },
  setItem() {},
  removeItem() {}
};
const account = import('/Personal-Website/study/account.js?v=3')
  .then(module => module.ready).catch(() => null);
const scoped = await Promise.race([account, new Promise(resolve => setTimeout(resolve, 4500))]);
const storage = scoped || guest;
const bucket = key => key.includes(':mock:') ? sessionStorage : storage;
export const records = {
  getItem: key => bucket(key).getItem(key),
  setItem: (key,value) => bucket(key).setItem(key,value),
  removeItem: key => bucket(key).removeItem(key)
};
export const readOnly = !scoped;
if (!scoped) account.then(late => {
  if (late) document.dispatchEvent(new Event('study-refresh-needed'));
});

export function requestSave() {
  const event = new Event('study-request-save', {cancelable:true});
  if (document.dispatchEvent(event)) {
    window.alert('Account access is unavailable. Copy your work before refreshing the page.');
  }
}

// Restore a draft after the Google popup reloads the page. The signed-in
// user still chooses whether to save it over their existing version.
export function keepDraft(key, field, original) {
  const temp = scratch + key;
  const carry = temp + ':login';
  try {
    const draft = sessionStorage.getItem(readOnly ? temp : carry);
    sessionStorage.removeItem(carry);
    if (draft !== null) {
      const data = JSON.parse(draft);
      if (data.original === original && typeof data.text === 'string') field.value = data.text;
    }
  } catch {}
  if (!readOnly) return;
  let changed = false;
  const remember = () => {
    if (field.updatingExample) return;
    changed = true;
    try { sessionStorage.setItem(temp, JSON.stringify({original, text:field.value})); } catch {}
  };
  field.addEventListener('input', remember);
  document.addEventListener('study-before-login', () => {
    try {
      if (changed || sessionStorage.getItem(temp) !== null) {
        sessionStorage.setItem(carry, JSON.stringify({original, text:field.value}));
        sessionStorage.removeItem(temp);
      }
    } catch {}
  }, {once:true});
}

// Published templates and personal saves have separate lifetimes. Refresh only
// a pristine example, never a private copy or a student's work in progress.
export function publishable(pane, key, base, field, validate, update) {
  pane.studyExample = {
    key, base, validate,
    apply(source) {
      field.updatingExample = true;
      try { update(source); } finally { field.updatingExample = false; }
    }
  };
  pane.dataset.publicExample = '';
}

export function practiceDraft(key, field) {
  if (key.includes(':mock:')) return;
  const baseline = field.value;
  keepDraft(key, field);
  if (readOnly) {
    const save = document.createElement('button');
    save.type = 'button';
    save.textContent = 'Save';
    save.addEventListener('click', requestSave);
    const actions = document.querySelector('.actions:not(#mock-navigation)');
    actions.insertBefore(save, actions.querySelector('#save-status'));
  }
  if (field.value !== baseline) {
    const result = document.querySelector('#status');
    result.classList.remove('passed');
    result.textContent = readOnly ? 'Temporary draft in this tab.' : 'Draft restored. Submit to check and save it.';
  }
}
