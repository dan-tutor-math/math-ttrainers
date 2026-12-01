/* Вход в Mathh из банка использует ту же сессию, что и кабинет. */
(function(){
  const cloud = window.CabinetCloud;
  const byId = id => document.getElementById(id);
  const dialog = byId('homeAccountDialog');
  const account = byId('homeAccountBtn');
  const email = byId('homeEmail');
  const password = byId('homePassword');
  const login = byId('homeSignInForm');
  const setup = byId('homeSetPasswordForm');
  const error = byId('homeAccountError');
  const client = cloud?.client();
  let user = null;
  let settingPassword = false;
  let sessionVersion = 0;
  let busy = false;

  function render(){
    account.textContent = user ? 'Аккаунт' : 'Войти';
    login.hidden = !!user;
    setup.hidden = !user || !settingPassword;
    byId('homeSignedIn').hidden = !user || settingPassword;
    byId('homeAccountTitle').textContent = user ? (settingPassword ? 'Задайте пароль' : 'Аккаунт Mathh') : 'Вход в Mathh';
    byId('homeAccountEmail').textContent = user?.email || '';
    byId('homeAccountSubmit').disabled = busy || !client;
    byId('homeAccountOut').disabled = busy;
    byId('homePasswordSave').disabled = busy;
  }
  function updateUser(next){
    if (user?.id !== next?.id){
      settingPassword = false;
      login.reset();
      setup.reset();
      error.textContent = '';
    }
    user = next || null;
    render();
    window.dispatchEvent(new CustomEvent('mathh:home-account', {detail:user}));
  }

  account.addEventListener('click', () => {
    error.textContent = client ? '' : 'Не удалось подключиться к сервису входа. Обновите страницу и попробуйте снова.';
    dialog.showModal();
    (user ? byId('homeAccountClose') : email).focus();
  });
  byId('homeAccountClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    login.reset();
    setup.reset();
    settingPassword = false;
    error.textContent = '';
    render();
    account.focus({preventScroll:true});
  });

  async function submit(action){
    if (busy) return;
    busy = true;
    error.textContent = '';
    render();
    try { await action(); }
    catch (e){
      error.textContent = e.message || 'Не удалось выполнить запрос. Попробуйте ещё раз.';
      if (e.code === 'password_required') password.focus();
    } finally { busy = false; render(); }
  }
  login.addEventListener('submit', event => {
    event.preventDefault();
    const address = email.value.trim();
    const pass = password.value;
    submit(async () => {
      const signed = await cloud.signIn(address, pass);
      updateUser(signed);
      if (dialog.open && !pass && signed?.app_metadata?.mathh_role === 'teacher' && !signed.user_metadata?.has_password){
        settingPassword = true;
        render();
        byId('homeNewPassword').focus();
      } else if (dialog.open) dialog.close();
    });
  });
  setup.addEventListener('submit', event => {
    event.preventDefault();
    const value = byId('homeNewPassword').value;
    if (value.trim().length < 6){ error.textContent = 'Пароль должен быть не короче 6 символов.'; return; }
    if (value !== byId('homeRepeatPassword').value){ error.textContent = 'Пароли не совпадают.'; return; }
    const owner = user?.id;
    submit(async () => {
      const changed = await cloud.setPassword(value);
      if (changed.id !== owner || user?.id !== owner) return;
      updateUser(changed);
      if (dialog.open) dialog.close();
    });
  });
  byId('homeAccountOut').addEventListener('click', () => submit(async () => {
    const result = await client.auth.signOut();
    if (result?.error) throw new Error(cloud.errorText(result.error));
    updateUser(null);
    if (dialog.open) dialog.close();
  }));

  render();
  if (!client) return;
  // Не ждём других методов auth внутри подписки: Supabase ещё держит блокировку.
  client.auth.onAuthStateChange((_event, session) => {
    sessionVersion++;
    updateUser(session?.user);
  });
  const initialVersion = sessionVersion;
  cloud.currentUser().then(saved => {
    if (sessionVersion === initialVersion) updateUser(saved);
  });
})();
