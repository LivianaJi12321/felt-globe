// Sign up / log in window and the account menu.
import { $ } from './dom.js';
import { t } from '../i18n.js';
import { signUp, logIn } from '../data/account.js';

export function createAccountDialog({ onSignedIn }) {
  const dialog = $('#account'), form = $('#account-form'), error = $('#account-error');
  const name = $('#account-name'), password = $('#account-password'), submit = $('#account-submit');
  let mode = 'signUp', working = false;

  function render() {
    $('#account-title').textContent = submit.textContent = t(mode);
    $('#account-switch').textContent = t(mode === 'signUp' ? 'haveAccount' : 'needAccount');
    $('#account-rule').hidden = mode !== 'signUp';
    password.autocomplete = mode === 'signUp' ? 'new-password' : 'current-password';
    error.textContent = '';
  }
  $('#account-switch').onclick = () => { mode = mode === 'signUp' ? 'logIn' : 'signUp'; render(); name.focus(); };
  $('#account-show').onchange = e => { password.type = e.target.checked ? 'text' : 'password'; };
  $('#account-guest').onclick = () => dialog.close();
  form.onsubmit = async e => {
    e.preventDefault();
    if (working) return;
    working = submit.disabled = true;
    error.textContent = '';
    try {
      const problem = await (mode === 'signUp' ? signUp : logIn)(name.value, password.value);
      if (problem) { error.textContent = t(problem); return; }
      dialog.close();
      await onSignedIn();
    } catch (err) {
      console.error(err);
      error.textContent = t('saveFailed');
    } finally {
      working = submit.disabled = false;
    }
  };
  dialog.addEventListener('close', () => { form.reset(); password.type = 'password'; });

  return { open(next = 'signUp') { mode = next; render(); dialog.showModal(); name.focus(); } };
}
