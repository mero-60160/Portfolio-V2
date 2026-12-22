// Démo de Mac-Locker : tout se passe dans la page, aucun appareil n'est contacté.
(() => {
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const wireA = document.querySelector('.wire--a');
  const wireB = document.querySelector('.wire--b');
  const state = { linked: false, busy: false, agent: true, locked: false };
  const HOP = 360;

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const now = (options) => new Date().toLocaleTimeString('fr-FR', options);

  function log(text) {
    const li = document.createElement('li');
    const time = document.createElement('time');
    time.textContent = now();
    li.append(time, text);
    $('journal').prepend(li);
    while ($('journal').children.length > 4) $('journal').lastChild.remove();
  }

  async function travel(wire, back = false) {
    const name = back ? 'is-back' : 'is-go';
    wire.classList.add(name);
    await wait(HOP);
    wire.classList.remove(name);
  }

  function render() {
    stage.dataset.link = state.linked ? 'on' : 'off';
    stage.dataset.agent = state.agent ? 'on' : 'off';
    stage.dataset.mac = state.locked ? 'locked' : 'open';
    $('statut').textContent = state.linked ? 'Connecté' : 'Déconnecté';
    $('connect').disabled = state.linked || state.busy;
    $('disconnect').disabled = !state.linked || state.busy;
    $('lock').disabled = !state.linked || state.busy;
    $('verrou').hidden = !state.locked;
    $('bureau').inert = state.locked;
    $('agent').setAttribute('aria-pressed', String(!state.agent));
    $('agent').textContent = state.agent ? "Couper l'agent macOS" : "Relancer l'agent macOS";
  }

  // Une seule action à la fois : les boutons de l'iPhone sont inactifs pendant un envoi.
  async function run(action) {
    if (state.busy) return;
    state.busy = true;
    render();
    await action();
    state.busy = false;
    render();
  }

  $('connect').addEventListener('click', () => run(async () => {
    await travel(wireA);
    state.linked = true;
    log('iPhone connecté');
    $('message').textContent = 'connecté';
    $('aide').textContent = 'Connecté au relais. Touchez LOCK pour verrouiller le Mac.';
  }));

  $('disconnect').addEventListener('click', () => run(async () => {
    state.linked = false;
    log('iPhone déconnecté');
    $('message').textContent = '-';
    $('aide').textContent = 'iPhone déconnecté. Touchez Connect pour recommencer.';
  }));

  $('lock').addEventListener('click', () => run(async () => {
    $('message').textContent = 'LOCK envoyé';
    await travel(wireA);
    log('LOCK reçu de l’iPhone');
    if (!state.agent) {
      await travel(wireA, true);
      log('Mac injoignable, commande refusée');
      $('message').textContent = 'Mac injoignable';
      $('aide').textContent = "L'agent macOS est coupé. Relancez-le, puis touchez LOCK.";
      return;
    }
    await travel(wireB);
    const already = state.locked;
    state.locked = true;
    render();
    log('LOCK transmis au Mac');
    await travel(wireB, true);
    await travel(wireA, true);
    log('Le Mac confirme le verrouillage');
    $('message').textContent = already ? 'déjà verrouillé' : 'Mac verrouillé';
    $('aide').textContent = 'Le Mac est verrouillé. Rouvrez la session sur le Mac pour recommencer.';
  }));

  $('ouvrir').addEventListener('click', () => {
    state.locked = false;
    log('Session rouverte sur le Mac');
    $('aide').textContent = state.linked ? 'Session rouverte. Touchez LOCK pour verrouiller à nouveau.' : 'Session rouverte. Touchez Connect sur l’iPhone.';
    render();
  });

  $('agent').addEventListener('click', () => {
    state.agent = !state.agent;
    log(state.agent ? 'Agent macOS connecté' : 'Agent macOS déconnecté');
    $('aide').textContent = state.agent ? "L'agent macOS est de nouveau en ligne." : "L'agent macOS est coupé : le relais ne peut plus joindre le Mac.";
    render();
  });

  function clock() {
    const time = now({ hour: '2-digit', minute: '2-digit' });
    for (const id of ['heure-tel', 'heure-mac', 'heure-verrou']) $(id).textContent = time;
  }

  clock();
  setInterval(clock, 1000);
  log('Agent macOS connecté');
  render();
})();
