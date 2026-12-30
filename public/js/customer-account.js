import {
  acceptInvite, getUser, handleAuthCallback, login, logout, onAuthChange,
  requestPasswordRecovery, signup, updateUser
} from '@netlify/identity';

const byId = (id) => document.getElementById(id);
const accountButton = byId('customerAccountButton');
const dialog = byId('customerAccountDialog');
const form = byId('accountForm');
const name = byId('accountName');
const email = byId('accountEmail');
const password = byId('accountPassword');
const submit = byId('accountSubmit');
const alternate = byId('accountAlternate');
const forgot = byId('accountForgot');
const signOut = byId('accountSignOut');
const close = dialog.querySelector('.close-btn');
const status = byId('accountStatus');
const checkoutName = byId('custName');

const screens = {
  login: ['Customer login', 'You can browse and order as a guest.', 'Log in'],
  signup: ['Create your account', 'Save your name for faster checkout.', 'Sign up'],
  recovery: ['Reset your password', 'Enter the email address you use to log in.', 'Send reset link'],
  reset: ['Choose a new password', 'Use at least 8 characters.', 'Save password'],
  invite: ['Accept your invitation', 'Set a password of at least 8 characters.', 'Accept invitation']
};

let screen = 'login';
let user = null;
let busy = false;
let invite = null;
let resetting = false;
let filledName = '';

function fillCheckoutName() {
  if (checkoutName.value && checkoutName.value !== filledName) return;
  filledName = user?.name ?? '';
  checkoutName.value = filledName;
}

function setUser(currentUser) {
  user = currentUser;
  accountButton.textContent = user ? 'Account' : 'Log in';
  fillCheckoutName();
}

function showScreen(next, message = '') {
  screen = next;
  const signedIn = screen === 'account';
  const creating = screen === 'signup';
  const needsEmail = screen === 'login' || creating || screen === 'recovery';
  const needsPassword = !signedIn && screen !== 'recovery';
  const [title, description, action] = signedIn
    ? ['Your account', [user?.name, user?.email].filter(Boolean).join(' · '), '']
    : screens[screen];

  byId('accountTitle').textContent = title;
  byId('accountDescription').textContent = description;
  form.hidden = signedIn;
  byId('accountNameGroup').hidden = !creating;
  name.required = creating;
  byId('accountEmailGroup').hidden = !needsEmail;
  email.required = needsEmail;
  byId('accountPasswordGroup').hidden = !needsPassword;
  password.required = needsPassword;
  password.minLength = screen === 'login' ? 0 : 8;
  password.autocomplete = screen === 'login' ? 'current-password' : 'new-password';
  password.value = '';
  submit.textContent = action;
  forgot.hidden = screen !== 'login';
  alternate.hidden = signedIn || screen === 'reset' || screen === 'invite';
  alternate.textContent = screen === 'login' ? 'Create an account' : 'Back to login';
  signOut.hidden = !signedIn;
  status.textContent = message;
}

function showDialog(next, message = '') {
  showScreen(next, message);
  if (!dialog.open) dialog.showModal();
  const firstField = form.querySelector('.form-group:not([hidden]) input');
  (form.hidden ? byId('accountTitle') : firstField)?.focus();
}

function setBusy(pending) {
  busy = pending;
  for (const control of [submit, alternate, forgot, signOut, close]) {
    control.disabled = pending;
  }
}

function actionError(error) {
  const message = error?.message ?? '';
  if (screen === 'login' && /not confirmed/i.test(message)) {
    return 'Confirm your email before logging in.';
  }
  if (screen === 'login' && ([400, 401].includes(error?.status) || /invalid.grant|invalid.*(login|password|credentials)/i.test(message))) {
    return 'Check your email and password and try again.';
  }
  if (screen === 'signup' && error?.status === 403) {
    return 'Signups are currently closed.';
  }
  if (error?.status === 429) return 'Too many attempts. Please try again in a few minutes.';
  return 'The account request could not be completed. Please try again.';
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;

  const address = email.value.trim();
  const passphrase = password.value;
  setBusy(true);
  status.textContent = 'Please wait…';
  try {
    switch (screen) {
      case 'login':
        setUser(await login(address, passphrase));
        showDialog('account');
        break;
      case 'signup': {
        const fullName = name.value.trim();
        if (!fullName) {
          status.textContent = 'Enter your name.';
          name.focus();
          break;
        }
        await signup(address, passphrase, { full_name: fullName });
        setUser(await getUser());
        if (user) showDialog('account', 'Your account is ready.');
        else showDialog('login', 'Check your email for a link to confirm your account.');
        break;
      }
      case 'recovery':
        await requestPasswordRecovery(address);
        showDialog('login', 'If an account uses that email, check your inbox for a reset link.');
        break;
      case 'reset':
        setUser(await updateUser({ password: passphrase }));
        resetting = false;
        showDialog('account', 'Your password has been updated.');
        break;
      case 'invite':
        setUser(await acceptInvite(invite, passphrase));
        invite = null;
        showDialog('account', 'Your account is ready.');
        break;
    }
  } catch (error) {
    status.textContent = actionError(error);
  } finally {
    setBusy(false);
  }
});

accountButton.addEventListener('click', () => {
  if (resetting) showDialog('reset');
  else if (invite) showDialog('invite');
  else showDialog(user ? 'account' : 'login');
});
alternate.addEventListener('click', () => showDialog(screen === 'login' ? 'signup' : 'login'));
forgot.addEventListener('click', () => showDialog('recovery'));
signOut.addEventListener('click', async () => {
  setBusy(true);
  status.textContent = 'Logging out…';
  try {
    await logout();
    form.reset();
    setUser(null);
    showDialog('login', 'You have logged out.');
  } catch (error) {
    status.textContent = actionError(error);
  } finally {
    setBusy(false);
  }
});

dialog.addEventListener('cancel', (event) => {
  if (busy) event.preventDefault();
});
dialog.addEventListener('close', () => {
  form.reset();
  accountButton.focus();
});
byId('cartBtn').addEventListener('click', fillCheckoutName);

onAuthChange((event, currentUser) => {
  setUser(currentUser);
  if (event === 'logout' && dialog.open && screen === 'account' && !busy) {
    showDialog('login');
  }
});

try {
  const result = await handleAuthCallback();
  setUser(result?.user ?? await getUser());
  if (result?.type === 'recovery') {
    resetting = true;
    showDialog('reset');
  } else if (result?.type === 'invite') {
    invite = result.token;
    showDialog('invite');
  } else if (result?.type === 'confirmation') {
    showDialog('account', 'Email confirmed. You are logged in.');
  }
} catch {
  showDialog('login', 'This account link could not be used. Log in or request a new link.');
} finally {
  accountButton.disabled = false;
}
