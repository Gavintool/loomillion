import {ownerDashboard} from './owner.js';
import {gameAudio} from './audio.js';
import {feedback,escapeText} from './feedback.js';
import {dayKey, newRound, step, total, QUESTION_TIME} from '../lib/game.js';
import {makeRiver} from './river.js';
import {rarity, scores as tierScores, tiers} from '../lib/scoring.js';

let profile = {};
let catalog = [];
let offset = 0;
let pending = false;
const serverTime = () => Date.now() + offset;

// Keep a fallback session in memory only if the browser blocks cookies.
let tabSession = '';
if (location.hash.startsWith('#owner=')) history.replaceState(null,'',location.pathname);

async function api(action, view = '') {
  const headers = {};
  if (tabSession) headers['X-Game-Session'] = tabSession;
  if (action) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api/game?view=' + view, {
    headers,mode:'same-origin',redirect:'error',cache:'no-store',
    ...(action ? {method:'POST',body:JSON.stringify(action)} : {})
  });
  if (!response.headers.get('content-type')?.includes('application/json')) throw Error('Connection lost. Reload the page to reconnect.');
  const data = await response.json();
  if (!response.ok) throw Object.assign(Error(data.error || 'Could not load the game.'), {newSet:data.newSet,loginRequired:data.loginRequired,nameRequired:data.nameRequired});
  return data;
}

function failure(error) {
  if (error.nameRequired) return refresh().then(()=>account(true)).catch(failure);
  if (error.loginRequired) {
    tabSession = '';
    profile = {};
    home();
    account(true);
    return;
  }
  if (error.newSet) {
    home();
    modal('New daily questions', `
      <p>The daily has changed. Start fresh with five new questions.</p>
      <button class="big gold" data-action="daily">Play Daily</button>`);
    refresh().catch(()=>{});
    return;
  }
  const message = document.querySelector('#message');
  if (message) message.textContent = error.message;
  else {
    modal('Couldn’t connect', '<p id="error"></p><button class="big gold" data-action="close">Okay</button>');
    $('#error').textContent = error.message;
  }
}

const $ = (selector) => document.querySelector(selector);
const main = $('main');
const dialog = $('dialog');
const community=feedback({modal,api,dialog});
const icons = {
  check:'M1 7h3v2h2v2h1V9h2V7h2V5h2V3h3v4h-2v2h-2v2h-2v2H8v2H5v-2H3v-2H1z',
  bug:'M4 0h2v2h4V0h2v2h-1v2h2v2h2V4h1v4h-3v1h3v2h-3v1h2v3h-2v-1h-2v1H5v-1H3v1H1v-3h2v-1H0V9h3V8H0V4h1v2h2V4h2V2H4z M5 6v1h6V6z M7 9v4h2V9z',
  calendar:'M3 0h2v2h6V0h2v2h3v14H0V2h3z M2 6v8h12V6z M4 8h3v2H4z M9 8h3v2H9z M4 11h3v2H4z',
  trophy:'M3 1h10v1h3v5h-1v1h-2v1h-2v1H9v2h3v1h1v2H3v-2h1v-1h3v-2H5V9H3V8H1V7H0V2h3z M2 4v2h1v1h1V4z M12 4v3h1V6h1V4z',
  player:'M6 0h4v1h1v1h1v4h-1v1h-1v1H6V7H5V6H4V2h1V1h1z M4 9h8v1h2v2h1v4H1v-4h1v-2h2z',
  help: 'M4 0h8v2h2v2h2v8h-2v2h-2v2H4v-2H2v-2H0V4h2V2h2z M5 3v1H4v2h2V5h4v2H8v1H7v2h2V9h2V8h1V4h-1V3z M7 11v2h2v-2z',
  stats: 'M1 7h3v8H1z M6 2h3v13H6z M11 5h3v10h-3z',
  music: 'M5 3h3V2h4V1h3v10h-1v1h-3v-1h-1V9h1V8h2V5h-3v1H7v8H6v1H2v-1H1v-3h1v-1h3z',
  sound: 'M0 6h3V5h1V4h1V3h1V2h2v12H6v-1H5v-1H4v-1H3v-1H0z M9 5h2v1h1v4h-1v1H9V9h1V7H9z M12 2h2v2h1v2h1v4h-1v2h-1v2h-2v-3h1V9h1V7h-1V5h-1z',
  mute: 'M0 6h3V5h1V4h1V3h1V2h2v12H6v-1H5v-1H4v-1H3v-1H0z M10 5h2v1h2V5h2v2h-2v2h2v2h-2v-1h-2v1h-2V9h2V7h-2z',
  play: 'M2 1h3v1h2v1h2v1h2v1h2v1h2v4h-2v1h-2v1H9v1H7v1H5v1H2z',
  infinity: 'M2 3h4v1h1v1h2V4h1V3h4v1h1v1h1v6h-1v1h-1v1h-4v-1H9v-1H7v1H6v1H2v-1H1v-1H0V5h1V4h1z M2 6v4h1v1h2v-1h1V9h1V7H6V6H5V5H3v1z M14 6h-1V5h-2v1h-1v1H9v2h1v1h1v1h2v-1h1z',
  home: 'M7 1h2v1h2v2h2v2h2v1h1v2h-2v6H9v-5H7v5H2V9H0V7h1V6h2V4h2V2h2z',
  close: 'M2 1h2v2h2v2h1v1h2V5h1V3h2V1h2v1h1v2h-2v2h-2v1h-1v2h1v1h2v2h2v2h-1v1h-2v-2h-2v-2H9v-1H7v1H6v2H4v2H2v-1H1v-2h2v-2h2V9h1V7H5V6H3V4H1V2h1z',
  star: 'M7 0h2v4h2v2h2v1h3v2h-3v1h-2v2H9v4H7v-4H5v-2H3V9H0V7h3V6h2V4h2z',
  pin: 'M5 0h6v1h2v2h1v6h-2v2h-1v2H9v2H7v-2H5v-2H4V9H2V3h1V1h2z M6 4v4h4V4z'
};

function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" fill-rule="evenodd"><path d="${icons[name]}"/></svg>`;
}

function tool(action, symbol, label, visible = false) {
  return `<button class="tool" data-action="${action}" aria-label="${label}" title="${label}">${icon(symbol)}${visible ? label : ''}</button>`;
}

const memory = new Map();
function read(key) {
  if (memory.has(key)) return memory.get(key);
  try { return JSON.parse(localStorage.getItem('loomilion.' + key)); }
  catch { return null; }
}

function save(key, value) {
  try { localStorage.setItem('loomilion.' + key, JSON.stringify(value)); }
  catch { memory.set(key, value); }
}

const audio=gameAudio(read,save);
const {chime}=audio;

let river;
let round;
let timer;
let homeDay;
function toolbar() {
  $('#left').innerHTML = round ? tool('home', 'home', 'Home') : tool('help', 'help', 'How to play', true);
  $('#tools').innerHTML = (round ? '' : tool('board','trophy','Daily leaderboard') + tool('stats', 'stats', 'Statistics') + tool('account','player',profile.nickname ? 'My account' : 'Sign in',true))
    + tool('music','music',audio.playingMusic ? 'Pause music' : 'Play music')
    + tool('sound',audio.enabled ? 'sound' : 'mute',audio.enabled ? 'Mute all sound' : 'Enable sound');
}

const ownerButton = `<button class="tool owner-launch" data-action="dashboard">${icon('calendar')}Owner dashboard</button>`;

async function dashboard() {
  if (!profile.admin || round) return;
  dialog.close();
  await ownerDashboard({main,api,modal,dialog,icon,profile,failure});
}

function home() {
  if (main.matches('.owner-page')) {
    dialog.close();
    dialog.replaceChildren();
  }
  clearRiver();
  round = null;
  toolbar();
  homeDay = profile.day || dayKey(Date.now());
  const dailyLabel = dailyTitle();
  main.className = 'home';
  main.innerHTML = `
    <section class="welcome">
      <div class="mascot" aria-hidden="true">
        ${icon('star')}${icon('star')}<img src="/pelican.png" alt="">${icon('star')}${icon('star')}
      </div>
      <h1><img src="/wordmark.svg?v=2" alt="Loomillion"></h1>
      <p class="tagline">The rarer your answer, the higher your score!</p>
      <div class="modes">
        <button class="big gold" data-action="daily">${icon('play')}${dailyLabel}</button>
        <button class="big" data-action="practice">${icon('infinity')}Unlimited</button>
        <button class="help-game" data-action="contribute">${icon('star')} Help improve Loomillion</button>
        ${profile.admin ? ownerButton : ''}
        <div class="home-links">
          <button class="archive-link" data-action="archive">${icon('calendar')}Daily archive</button>
          <button class="archive-link" data-action="reportBug">${icon('bug')}Report a bug</button>
        </div>
      </div>
    </section>
    <footer class="home-footer">
      <p class="credits">Created by <span>Gavin Li</span> &amp; <span>GPT 6.3 Astra</span></p>
      <p class="location">${icon('pin')} Loomis Chaffee <span>·</span> Windsor, CT</p>
    </footer>`;
}

function modal(title, content) {
  dialog.innerHTML = `<div class="heading"><h2 id="heading">${title}</h2>${tool('close','close','Close')}</div>${content}`;
  dialog.scrollTop = 0;
  if (!dialog.open) dialog.showModal();
}

function instructions() {
  modal('How to play', `
    <p>Swim the Farmington River with a Loomis answer your classmates might miss.</p>
    <div class="guide">${tiers.slice(1).map((name,i)=>`<span class="tier t${i+1}">${name} · ${tierScores[i+1]}</span>`).join('')}</div>
    <ol>
      <li>Type one answer per question. You have <b>30 seconds</b> and can retry until you get one right.</li>
      <li>Your first correct answer locks in. Rarer answers earn more, up to <b>100 points</b>. Skip or run out of time for zero.</li>
      <li>Your pelican swims farther for rarer answers. After five questions, scroll below your total to review the accepted answers.</li>
    </ol>
    <p>New rounds start with four questions about everyday Loomis life. The fifth digs into school trivia. Try a campus nickname or an abbreviation.</p>
    <p>Everyone plays the same daily questions. A new set starts at midnight in Windsor or when the host replaces the questions. Daily scores show your username followed by your real name in brackets. Unlimited draws from the other questions.</p>
    <p class="fine">Rarity is an estimate. For names, tiers follow the source order. Faculty answers accept last names. We accept common variations, but some open-ended questions may have other valid answers. This fan game is unofficial.</p>
    <button class="big gold" data-action="close">Got it</button>`);
}

let clockOffset = 0;
async function refresh() {
  profile = await api();
  clockOffset = profile.now - Date.now();
  if (!round && (!main.matches('.owner-page') || !profile.admin || homeDay!==profile.day)) home();
}

function setLabel({day}) {
  return archiveDate.format(Date.parse(day));
}

const archiveDate = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
async function archive(end) {
  const {entries,earlier,later} = await api(null,'archive'+(end ? '&day='+encodeURIComponent(end) : ''));
  const page = (date,label) => date ? `<button class="set-link" data-action="archive" data-day="${date}">${label}</button>` : '';
  modal('Daily archive', `
    <p class="fine">A new daily opens at midnight Eastern. Play past dailies without changing the leaderboard.</p>
    ${entries.length===1 && entries[0].active ? '<p class="archive-empty">Today’s game will be available to replay after midnight.</p>' : ''}
    <div class="archive-list">${entries.map(({day,set,active,count,score})=>{
      const date = archiveDate.format(Date.parse(day));
      const params = `data-day="${day}" data-set="${set}"`;
      const label = !active ? 'Replay' : score!=null ? 'Results' : profile.day===day && profile.set===set && profile.phase ? 'Resume' : 'Play';
      return `<div class="archive-row">
        <div><strong>${date}</strong>
          <small>${active ? '<b>Live</b> · ' : ''}${count} ${count===1 ? 'player' : 'players'}${score!=null ? ' · You '+score : ''}</small>
        </div>
        <button class="tool" data-action="board" ${params} aria-label="Leaderboard for ${date}">${icon('trophy')}</button>
        <button class="big ${active?'gold':''}" data-action="${active?'daily':'replay'}" ${params}>${label}</button>
      </div>`;
    }).join('')}</div>
    ${earlier||later ? `<nav class="set-picker"><span>${page(earlier,'← Older')}</span><span>${page(later,'Newer →')}</span></nav>` : ''}`);
}

async function board(dayFilter, setFilter) {
  const query = dayFilter ? '&day='+encodeURIComponent(dayFilter)+'&set='+Number(setFilter) : '';
  const {day,rows,count,set,active} = await api(null,'board'+query);
  const current = profile.day === day && profile.set === set;
  modal('Daily leaderboard', `
    <div class="board-date">${active ? '' : 'Archived · '}${day} · ${count} ${count === 1 ? 'player' : 'players'}</div>
    ${count ? `<div class="board">${rows.map(row => `<div class="row rank ${row.mine ? 'picked' : ''}"><b>#${row.rank}</b><span>${escapeText(row.nickname)}${row.realName ? ` <small>[${escapeText(row.realName)}]</small>` : ''}${row.mine ? ' (you)' : ''}</span><b>${row.score} pts</b></div>`).join('')}</div>`
      : active ? '<p>No scores yet. Finish all five questions to take the first spot.</p>' : '<p>No one finished this daily.</p>'}
    <p class="fine">Real names appear in brackets. Ties share a rank.</p>
    <button class="big" data-action="archive" data-day="${day}">${icon('calendar')} Daily archive</button>
    <button class="big gold" data-action="${round ? 'close' : 'daily'}">${round ? 'Back to results' : active && current ? dailyTitle() : 'Open current daily'}</button>`);
}

function dailyTitle() {
  return !profile.phase ? 'Play Daily' : profile.phase === 'complete' ? 'Daily Results' : 'Resume Daily';
}

function usernameField(value='') {
  return `<label for="username">Username</label>
    <input id="username" name="username" value="${escapeText(value)}" maxlength="18" minlength="3" pattern="[A-Za-z][A-Za-z0-9_]{2,17}" autocapitalize="none" spellcheck="false" autocomplete="username" placeholder="RiverRunner" required>`;
}

function nameField(value='') {
  return `<label for="real-name">Real name</label>
    <input id="real-name" name="realName" required maxlength="80" autocomplete="name" aria-describedby="name-visibility" value="${escapeText(value || '')}" placeholder="Alex Lee">
    <p class="fine" id="name-visibility">Both names appear immediately on public leaderboards. Luna may hide inappropriate names.</p>
    <p class="fine">Leaderboard preview<br><strong id="name-preview"></strong></p>`;
}

function previewNames(form) {
  const update=()=>{
    const username=form.elements.username.value.trim() || 'Username';
    const realName=form.elements.realName.value.trim() || 'Real name';
    form.querySelector('#name-preview').textContent=username+' ['+realName+']';
  };
  form.addEventListener('input',update);
  update();
}

function nameEditor(playAfter) {
  const form=$('#profile-name');
  form.innerHTML=usernameField(profile.nickname)+`
    <p class="fine">Use this username to sign in. Start with a letter and use 3–18 letters, numbers or underscores.</p>`+nameField(profile.realName)+`
    <p role="status" class="fine"></p>
    <button class="big" type="submit">${playAfter?'Save & play':'Save changes'}</button>`;
  previewNames(form);
  const feedback=form.querySelector('[role=status]');
  if (profile.nameStatus==='invalid') {
    feedback.className='feedback-error';
    feedback.textContent='Your real name is hidden. Correct it and save. Your scores are still visible.';
  }
  form.onsubmit=async event=>{
    event.preventDefault();
    if (pending) return;
    pending=true;
    const {username,realName}=form.elements;
    const button=form.querySelector('button');
    button.disabled=username.disabled=realName.disabled=true;
    try {
      const result=await api({type:'saveName',username:username.value.trim(),realName:realName.value,showName:true});
      if (read('username')===profile.nickname || read('remember')===true) save('username',result.username);
      Object.assign(profile,result);
      username.value=result.username;
      realName.value=result.realName;
      $('#signed-in-user').textContent=result.username;
      form.dispatchEvent(new Event('input'));
      $('#heading').textContent='My account';
      $('#name-required')?.remove();
      if (result.usernameStatus!=='hidden') $('#hidden-username')?.remove();
      feedback.className='fine';
      feedback.textContent='Changes saved.';
      if (playAfter) queueMicrotask(()=>start('daily'));
    } catch(e) {
      feedback.className='feedback-error';
      feedback.textContent=e.message;
    } finally {pending=button.disabled=username.disabled=realName.disabled=false;}
  };
}

function authForm(signup,playAfter) {
  const remember=read('remember')!==false;
  const submitLabel = signup ? 'Create account' : 'Sign in';
  modal(submitLabel, `
    <div class="welcome-player"><img src="/pelican.png" alt="">
      ${signup ? 'Choose a username and password and enter your real name.' :
        'Sign in to play Daily and save your scores.'}
    </div>
    <form id="auth" method="post">
      ${usernameField(signup?'':read('username')||'')}
      ${signup ? '<p class="fine">3–18 letters, numbers or underscores. Start with a letter.</p>' : ''}
      ${signup ? nameField() : ''}
      <label for="password">Password</label>
      <div class="password-field">
        <input id="password" name="password" type="password" minlength="5" maxlength="128" autocomplete="${signup ? 'new-password':'current-password'}" placeholder="${signup ? '5+ characters' : 'Your password'}" required>
        <button type="button" class="set-link" id="show-password">Show</button>
      </div>
      ${signup ? '<p class="fine">Use at least 5 characters. Save your password since there’s no email recovery.</p>' : ''}
      <label class="share-name"><input type="checkbox" id="remember" ${remember?'checked':''}> Keep me signed in for 30 days</label>
      <p role="alert" id="saved"></p>
      <button class="big gold" type="submit">${submitLabel}${playAfter ? ' & play' : ''}</button>
    </form>
    <button class="switch-account set-link" id="switch-account">${signup ? 'Already registered? Sign in' : 'Create a new account'}</button>`);
  const form = $('#auth');
  if (signup) previewNames(form);
  const feedback = $('#saved');
  const password = $('#password');
  const submit = form.querySelector('[type=submit]');
  $('#show-password').onclick = event => {
    password.type = password.type==='password' ? 'text' : 'password';
    event.currentTarget.textContent = password.type==='password' ? 'Show' : 'Hide';
  };
  $('#switch-account').onclick = () => {
    if (!pending) authForm(!signup,playAfter);
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (pending) return;
    const username=$('#username').value.trim();
    const keep=$('#remember').checked;
    pending=true;
    submit.disabled=true;
    submit.textContent=signup ? 'Creating…' : 'Signing in…';
    feedback.textContent='';
    try {
      const enabled = (await api(null,'cookie')).enabled || (await api(null,'cookie')).enabled;
      if (!form.isConnected || !dialog.open) return;
      const result = await api({type:signup?'signup':'login',username,password:password.value,
        remember:keep,tabOnly:!enabled,...(signup ? {realName:$('#real-name').value,showName:true} : {})});
      save('remember',keep);
      save('username',keep?username:'');
      if (keep && window.PasswordCredential && navigator.credentials?.store) {
        try {
          const credential=new PasswordCredential({id:username,password:password.value});
          navigator.credentials.store(credential).catch(()=>{});
        } catch { /* The browser may disable credential storage. */ }
      }
      password.value='';
      tabSession = result.token || '';
      await refresh();
      if (!profile.nickname) throw Error('Could not open your session. Sign in again.');
      if (!form.isConnected || !dialog.open) return;
      dialog.close();
    } catch(error) {
      feedback.textContent=error.message;
      return;
    } finally {
      pending=false;
      submit.disabled=false;
      submit.textContent=submitLabel + (playAfter ? ' & play' : '');
    }
    if (needsName()) return account(playAfter);
    if (playAfter) start('daily');
  };
}

async function signOut() {
  pending=true;
  try {
    await api({type:'logout'});
    tabSession='';
    profile={};
    dialog.close();
    home();
    await refresh();
  } catch(error) { failure(error); }
  finally { pending=false; }
}

function needsName() {
  return profile.nickname && (!profile.realName || profile.nameStatus==='invalid');
}

function account(playAfter = false) {
  if (!profile.nickname) return authForm(false,playAfter);
  const promptName=needsName();
  const title=profile.nameStatus==='invalid'?'Correct your real name':'Enter your real name';
  modal(promptName?title:'My account', `
    <div class="welcome-player"><img src="/pelican.png" alt=""><div>Signed in as <strong id="signed-in-user">${escapeText(profile.nickname)}</strong></div></div>
    ${profile.boardName && profile.usernameStatus==='hidden' ? `<p class="fine" id="hidden-username">You appear as <b>${escapeText(profile.boardName)}</b> on leaderboards. Your username is hidden. Contact the game owner if this seems wrong.</p>` : ''}
    ${promptName?'<p class="fine" id="name-required">Daily requires a public real name.</p>':''}
    <form id="profile-name"></form>
    ${tabSession ? '<p class="fine">Cookies are blocked. Refreshing this tab will sign you out.</p>' : ''}
    ${profile.admin ? `<section class="admin" aria-labelledby="admin-title">
      <h3 id="admin-title">Admin settings</h3>
      ${ownerButton}
      <button class="big" data-action="inbox">Review suggestions</button>
      <button class="big" data-action="bugs">Bug reports</button>
      <button class="big" data-action="usernames">Review usernames</button>
      <div class="admin-set">
        <strong>Everyone</strong>
        <p class="fine">Replace today’s questions and clear today’s scores for everyone.</p>
        <button class="big gold" data-action="confirmReplace">Replace daily questions</button>
      </div>
      <strong>Just me</strong>
      <p class="fine">${profile.phase ? 'Remove your score and progress for today’s game to replay the same questions.' : 'You haven’t started today’s game.'}</p>
      <button class="big" data-action="confirmReset" ${profile.phase ? '' : 'disabled'}>Reset my daily round</button>
    </section>` : ''}
    <button class="big" data-action="logout">Sign out</button>`);
  nameEditor(playAfter);
  if (promptName) $('#real-name').focus();
}

async function reviewUsernames() {
  if (!profile.admin) return;
  modal('Review usernames','<p>Loading usernames…</p>');
  const {items}=await api(null,'usernames');
  if (!dialog.open) return;
  modal('Review usernames', `
    <p class="fine">Hide replaces a username with a Pelican alias. Restore shows a flagged real name again. Scores stay visible.</p>
    <div class="contribution"><label for="find-username">Search usernames</label>
      <input id="find-username" type="search" autocomplete="off" placeholder="All players"></div>
    <p class="fine" id="username-result" role="status"></p>
    <div id="username-list"></div>
    <button class="big" data-action="account">Back to account</button>`);
  const search=$('#find-username'), list=$('#username-list'), result=$('#username-result');
  const labels={review:'Visible · Check requested',pending:'Visible · Awaiting check',hidden:'Hidden',approved:'Visible'};
  function renderNames() {
    const query=search.value.trim().toLowerCase();
    const matches=items.filter(item=>item.username.toLowerCase().includes(query));
    list.innerHTML=matches.map(({username,status,needsCorrection})=>`
      <div class="row username-row">
        <div><strong>${escapeText(username)}</strong><div class="fine">${labels[status]}</div>
          ${needsCorrection?`<div class="fine">Real name hidden</div>
            <button class="set-link" data-restore="${escapeText(username)}">Restore real name</button>`:''}
        </div>
        <div>${['approved','hidden'].filter(value=>value!==status).map(value=>
          `<button class="set-link" data-handle="${escapeText(username)}" data-status="${value}">${value==='approved'?'Show':'Hide'}</button>`).join('')}</div>
      </div>`).join('') || '<p>No matching usernames.</p>';
  }
  renderNames();
  search.oninput=renderNames;
  list.onclick=async event=>{
    const button=event.target.closest('[data-handle],[data-restore]');
    if (!button || pending) return;
    const {handle:username,status}=button.dataset;
    pending=true;
    result.textContent='Saving…';
    try {
      if (button.dataset.restore) {
        const handle=button.dataset.restore;
        await api({type:'restoreName',username:handle});
        items.find(item=>item.username===handle).needsCorrection=false;
        renderNames();
        result.textContent=handle+' has been restored.';
        return;
      }
      await api({type:'moderateUsername',username,status});
      items.find(item=>item.username===username).status=status;
      renderNames();
      result.textContent=username+(status==='approved'?' is now visible.':' is now hidden.');
    } catch(error) { result.textContent=error.message; }
    finally { pending=false; }
  };
}

async function openAccount() {
  pending = true;
  try {
    await refresh();
    account();
  } catch (error) { failure(error); }
  finally { pending = false; }
}

function confirmReplace() {
  if (!profile.admin) return;
  modal('Replace questions?', `
    <p>This permanently deletes the questions, progress and scores for <b>${setLabel(profile)}</b> for everyone.</p>
    <p>Everyone starts over with five new questions. Earlier dates stay in the archive.</p>
    <div class="actions">
      <button class="big" data-action="account">Cancel</button>
      <button class="big reset" data-action="replaceDaily">Replace for all</button>
    </div>`);
  $('dialog [data-action="account"]').focus();
}

async function replaceDaily() {
  if (!profile.admin) return;
  pending = true;
  try {
    const {day,set} = await api({type:'replaceDaily',day:profile.day,set:profile.set});
    profile = {...profile,day,set,attempt:null,phase:null,scores:profile.scores.filter(row=>row.day!==day)};
    home();
    modal('New daily is live', `
      <p>Everyone can play the five new questions. Today’s leaderboard is clear.</p>
      <button class="big gold" data-action="daily">Play Daily</button>`);
    $('dialog [data-action="daily"]').focus();
  } catch (error) { failure(error); }
  finally { pending = false; }
}

function confirmReset() {
  if (!profile.admin || !profile.phase) return;
  modal('Reset your daily round?', `
    <p>This permanently removes your progress and leaderboard score for ${setLabel(profile)}. Your earlier scores and everyone else’s rounds stay the same.</p>
    <div class="actions">
      <button class="big" data-action="account">Cancel</button>
      <button class="big reset" data-action="resetDaily">Reset my round</button>
    </div>`);
  $('dialog [data-action="account"]').focus();
}

async function resetDaily() {
  if (!profile.admin || !profile.phase) return;
  pending = true;
  try {
    const {day,set,attempt} = profile;
    await api({type:'resetDaily',day,set,attempt});
    profile.phase = null;
    profile.attempt = null;
    profile.scores = profile.scores.filter(score=>score.day !== day || score.set !== set);
    home();
    modal('Daily round reset', `
      <p>Your score has been cleared. The timer starts when you play.</p>
      <button class="big gold" data-action="daily">Play Daily</button>`);
    $('dialog [data-action="daily"]').focus();
  } catch (error) { failure(error); }
  finally { pending = false; }
}

function stats() {
  const entries = profile.scores || [];
  const scores = entries.map(r=>r.score);
  const mean = Math.round(scores.reduce((a,b) => a+b, 0) / (scores.length || 1));
  modal('Daily stats', `
    <div class="metrics"><div><strong>${entries.length}</strong>Played</div><div><strong>${mean}</strong>Average</div><div><strong>${Math.max(0,...scores)}</strong>Best</div></div>
    ${entries.length ? `<h3>Recent rounds</h3>${entries.slice(0,5).map(({day,set,score}) =>
      `<div class="row"><button class="set-link" data-action="board" data-day="${day}" data-set="${set}">${setLabel({day,set})}</button><b>${score} / 500</b></div>`).join('')}` : '<p>Finish a daily game to record your first score.</p>'}
    <p class="fine">Unlimited games don’t count toward your stats.</p>
    <button class="big gold" data-action="daily">${dailyTitle()}</button>`);
}

function accept(data) {
  offset = data.now - Date.now();
  round = data.round;
  catalog = data.recap ?? [data.question];
  profile.phase = round.phase;
  profile.day = round.day;
  profile.set = round.set ?? 1;
}

async function start(mode,day,set) {
  if (pending) return;
  pending = true;
  try {
    if (mode === 'daily') {
      if (!profile.nickname) {
        await refresh();
        if (!profile.nickname) return account(true);
      }
      if (needsName()) return account(true);
      accept(await api({type:'start'}));
    } else if (mode === 'replay') {
      const data = await api(null,'replay&day='+encodeURIComponent(day)+'&set='+Number(set));
      catalog = data.questions;
      round = {...newRound(catalog,mode,Date.now()),day:data.day,set:data.set,ids:catalog.map(q=>q.id)};
      offset = 0;
    } else {
      catalog = await api(null,'practice');
      round = newRound(catalog, mode, Date.now());
      offset = 0;
    }
    dialog.close();
    clearRiver();
    toolbar();
    render();
  } catch (error) { failure(error); }
  finally { pending = false; }
}

function currentId() {
  return round.ids[round.results.length - (round.phase === 'playing' ? 0 : 1)];
}

async function act(type, text) {
  if (pending) return;
  pending = true;
  const before = round;
  try {
    const action = {type, id: currentId(), text, day:round.day, set:round.set, attempt:round.attempt};
    if (round.mode === 'daily') accept(await api(action));
    else round = step(catalog,round,action,Date.now());
    if (round.phase === 'playing' && before.phase === 'playing' && before.results.length === round.results.length) {
      if (type === 'guess') {
        $('#message').textContent = 'That’s not on the list. Try again!';
        $('#guess').select();
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('#guess').animate([{transform:'translateX(0)'},{transform:'translateX(-6px)'},{transform:'translateX(6px)'},{transform:'translateX(0)'}], {duration:180});
        chime([210,160]);
      }
      return;
    }
    if (round.phase === 'reveal' && !rarity(round.results.at(-1))) chime([330,220]);
    if (round.phase === 'complete') chime([523,659,784,1047]);
    const result = round.results.at(-1);
    const celebrate = before.phase === 'playing' && round.phase === 'reveal'
      && round.results.length === before.results.length + 1
      && result.id === action.id && result.outcome === 'correct';
    render(celebrate);
    if (round.phase==='complete' && before.phase!=='complete' && round.mode!=='replay') {
      const finished=round;
      setTimeout(()=>{
        if (round===finished && !dialog.open && window.scrollY<50 && !pending) {
          community.invite(finished.ids.map(id=>catalog.find(q=>q.id===id)));
        }
      },1250);
    }
  } catch (error) {
    if (type === 'tick') {
      clearInterval(timer);
      $('#time').textContent = '0s';
    }
    failure(error);
  } finally { pending = false; }
}

function countdown() {
  const left = round.deadline - serverTime();
  if (left <= 0) return act('tick');
  $('#time').textContent = Math.ceil(left / 1000);
  $('.dock').style.setProperty('--remaining', Math.min(100,100 * left / QUESTION_TIME) + '%');
  $('.dock').classList.toggle('urgent', left <= 5000);
}

function steps(index,celebrate = false) {
  return round.ids.map((id,i)=>{
    const result = round.results[i];
    const status = i===index && (celebrate || !result) ? 'current' : result ? 't'+rarity(result) : '';
    return `<i class="${status}"></i>`;
  }).join('');
}

function clearRiver() {
  clearInterval(timer);
  river?.destroy();
  river = null;
  document.body.classList.remove('on-river','finished');
  window.scrollTo(0,0);
}

function render(celebrate = false) {
  clearInterval(timer);
  if (round.phase === 'complete') return results();
  if (!river) {
    document.body.classList.add('on-river');
    main.className = 'crossing';
    main.innerHTML = `<canvas aria-hidden="true" id="scene"></canvas><div class="play-ui"></div>`;
    river = makeRiver($('#scene'),audio.checkpoint);
  }
  const question = catalog.find(q => q.id === currentId());
  const index = round.ids.indexOf(question.id);
  const playing = round.phase === 'playing';
  const score = total(round);
  const shown = celebrate ? score-round.results.at(-1).points : score;
  $('.play-ui').innerHTML = `
    <div class="round-score">${icon('trophy')}<span>Score</span> <b>${escapeText(shown)}</b></div>
    <div class="hud">
      <div class="squares" aria-hidden="true">${steps(index,celebrate)}</div>
      <div>${round.mode === 'daily' ? 'Daily' : round.mode === 'replay' ? 'Replay' : 'Unlimited'} · ${index+1} of ${round.ids.length}</div>
    </div>
    ${playing ? `
      <section class="prompt plate">
        <div class="eyebrow">${question.category} <span>·</span> ${question.difficulty}</div>
        <h2 id="question">${escapeText(question.question)}</h2>
      </section>
      <form class="dock" autocomplete="off">
        <div id="message" role="status"></div>
        <div class="clock" aria-label="Seconds left"><span id="time">30</span></div>
        <div class="entry"><input aria-labelledby="question" id="guess" placeholder="Type one answer…" maxlength="100" spellcheck="false" autocorrect="off" autocapitalize="off" enterkeyhint="send" required></div>
        <button class="swim-button" type="submit">Swim</button>
        <button type="button" class="skip" data-action="skip">Skip</button>
      </form>` : reveal(index, celebrate)}
  `;
  river.update(round,$('.callout'),celebrate ? ()=>{
    $('.squares .current').className='t'+rarity(round.results[index]);
    $('.round-score b').textContent=score;
    $('.round-score').classList.add('scored');
  } : null);
  if (playing) {
    $('form').onsubmit = event => {
      event.preventDefault();
      act('guess', $('#guess').value);
    };
    $('#guess').oninput = () => { $('#message').textContent = ''; };
    $('#guess').focus({preventScroll:true});
    timer = setInterval(countdown, 100);
    countdown();
  } else {
    $('[data-action="next"]').focus({preventScroll:true});
  }
}

const rarityDescriptions = {
  Common: "On every tour guide's script.",
  Uncommon: 'Was in the daily bulletin, but nobody reads it anyway.',
  Rare: 'Out of the loop, needed a PER.',
  Legendary: 'You know more than Ms. Soja herself.'
};

function reveal(index, celebrate) {
  const result = round.results[index];
  const level = rarity(result);
  const correct = result.outcome === 'correct';
  const description = rarityDescriptions[tiers[level]];
  const answer = result.label || (result.outcome === 'timeout' ? 'Time’s up!' : 'Skipped');
  return `
    <section class="callout t${level}${correct ? ' correct' : ''}${celebrate ? ' celebrate' : ''}" role="status">
      ${celebrate && result.points > 0 ? `<div class="award">${icon('star')}+${escapeText(result.points)}${icon('star')}</div>` : ''}
      <div class="answer plate">
        ${correct ? `<div class="eyebrow">${icon('check')}Correct!${level ? ` <span>· ${tiers[level]}</span>` : ''}</div>` : ''}
        <h2${answer.length > 36 ? ' class="long-answer"' : ''}>${escapeText(answer)}</h2>
        ${description ? `<p class="rarity-description">${description}</p>` : ''}
      </div>
    </section>
    <div class="dock continue">
      <button class="swim-button" data-action="next">${round.results.length === round.ids.length ? 'See results' : 'Next question'}</button>
    </div>`;
}

function reviewItem(result, index) {
  const q = catalog.find(item=>item.id===result.id);
  const answers = [...q.answers].sort((a,b)=>b.points-a.points);
  const level = rarity(result);
  return `<article class="review plate t${level}">
    <div class="eyebrow">Question ${index+1} · ${level ? tiers[level] : result.outcome==='skip' ? 'Skipped' : 'Time’s up'}</div>
    <h3>${escapeText(q.question)}</h3>
    <div class="your-answer"><span>${escapeText(result.label) || 'No answer'}</span><b>${result.points} pts</b></div>
    <div class="review-tools">
      <details>
        <summary>${answers.length} accepted answers</summary>
        ${answers.length>=12 ? '<input class="find-answer" type="search" placeholder="Find an answer…" aria-label="Filter accepted answers"><p class="no-matches" role="status" hidden>No matches</p>' : ''}
        ${answers.map(a=>{
          const tier = rarity(a);
          const yours = result.label === a.label;
          return `<div class="key-row t${tier}${yours ? ' yours' : ''}">
            <span>${escapeText(a.label)}${yours ? ' <small>✓ You</small>' : ''}</span>
            <span class="key-tier">${tiers[tier]}</span>
            <b>${a.points} pts</b>
          </div>`;
        }).join('')}
      </details>
      <button class="missing" data-action="missing" data-id="${q.id}">+ Suggest a missing answer</button>
    </div>
  </article>`;
}

function roundLabel() {
  if (round.mode === 'practice') return 'Unlimited';
  return (round.mode === 'daily' ? 'Daily · ' : 'Replay · ') + setLabel(round);
}

function results() {
  clearRiver();
  document.body.classList.add('finished');
  main.className = 'recap';
  main.innerHTML = `<section class="finish plate">
    <div class="eyebrow">${roundLabel()}</div>
    <h2>Swim complete!</h2>
    <div class="final-score">${total(round)} <span>/ 500</span></div>
    <div class="squares">${steps(-1)}</div>
    <div class="actions">
      <button class="big" data-action="share">Share</button>
      ${round.mode === 'replay' ? '<button class="big gold" data-action="archive" data-day="'+round.day+'">Archive</button>' :
        `<button class="big gold" data-action="practice">${round.mode === 'daily' ? 'Unlimited' : 'Play again'}</button>`}
    </div>
    ${round.mode === 'practice' ? '' : `<button class="big board-link" data-action="board" data-day="${round.day}" data-set="${round.set}">${icon('trophy')} ${round.mode==='daily'?'Daily':'Original'} leaderboard</button>`}
    <p id="copied" role="status"></p>
  </section>
  <section class="breakdown" aria-label="Round breakdown">
    <h2>Your answers</h2>
    ${round.results.map(reviewItem).join('')}
    <button class="big gold" data-action="home">Back home</button>
    <button class="switch-account set-link" data-action="reportBug">Report a bug</button>
  </section>`;
  for (const input of main.querySelectorAll('.find-answer')) {
    const details = input.closest('details');
    const review = input.closest('.review');
    const index = [...main.querySelectorAll('.review')].indexOf(review);
    const answers = catalog.find(q=>q.id===round.ids[index]).answers;
    const normalize = value => value.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
    const forms = new Map(answers.map(a=>[a.label,[a.label,...a.aliases].map(normalize)]));
    const rows = [...details.querySelectorAll('.key-row')];
    input.oninput = () => {
      const query = normalize(input.value);
      for (const row of rows) {
        const label = row.firstElementChild.firstChild.textContent.trim();
        row.hidden = !forms.get(label).some(form=>form.includes(query));
      }
      details.querySelector('.no-matches').hidden = rows.some(row=>!row.hidden);
    };
  }
  $('[data-action="share"]').focus({preventScroll:true});
}

async function share() {
  const mode = roundLabel();
  const blocks = ['⬛','⬜','🟩','🟦','🟪','🟨'];
  const text = `Loomillion · ${mode}\n${round.results.map(r => blocks[rarity(r)]).join('')} ${total(round)}/500`;
  try {
    await navigator.clipboard.writeText(text);
    if ($('#copied')) $('#copied').textContent = 'Score copied!';
  } catch {
    modal('Share your score', '<textarea readonly aria-label="Score"></textarea>');
    $('textarea').value = text;
    $('textarea').select();
  }
}

document.addEventListener('click', e => {
  const button = e.target.closest('button[data-action]');
  if (!button || pending) return;
  const action = button.dataset.action;
  if (!['sound','music','skip'].includes(action)) chime([520]);
  switch (action) {
    case 'daily': case 'practice': case 'replay': start(action,button.dataset.day,button.dataset.set); break;
    case 'dashboard': dashboard().catch(failure); break;
    case 'exitDashboard': home(); refresh().catch(failure); break;
    case 'contribute': community.homeForm(); break;
    case 'inbox': community.inbox(); break;
    case 'reportBug': community.reportBug(round?.mode); break;
    case 'bugs': if (profile.admin) community.bugs(); break;
    case 'usernames': reviewUsernames().catch(failure); break;
    case 'missing': community.form(round.ids.map(id=>catalog.find(q=>q.id===id)),button.dataset.id); break;
    case 'archive': archive(button.dataset.day).catch(failure); break;
    case 'next': case 'skip': act(action); break;
    case 'help': instructions(); break;
    case 'board': board(button.dataset.day,button.dataset.set).catch(failure); break;
    case 'confirmReplace': confirmReplace(); break;
    case 'replaceDaily': replaceDaily(); break;
    case 'account': openAccount(); break;
    case 'logout': signOut(); break;
    case 'confirmReset': confirmReset(); break;
    case 'resetDaily': resetDaily(); break;
    case 'stats': refresh().then(stats).catch(failure); break;
    case 'share': share(); break;
    case 'sound': audio.toggleSound(); toolbar(); break;
    case 'music': audio.toggleMusic(); toolbar(); break;
    case 'home':
      if (round.phase === 'complete') {home(); refresh().catch(failure);}
      else modal('Leave round?', `<p>${round.mode === 'daily' ? 'Your daily progress is saved. The timer keeps running on an open question.' : 'You’ll lose this practice round.'}</p>
        <div class="actions"><button class="big" data-action="leave">Leave</button><button class="big gold" data-action="close">Keep playing</button></div>`);
      break;
    case 'leave': dialog.close(); home(); refresh().catch(failure); break;
    case 'close': dialog.close(); break;
  }
});

async function checkDay(force = false) {
  if (pending || document.hidden) return;
  if (round) {
    if (round.mode === 'daily' && round.phase !== 'complete' && round.day !== dayKey(serverTime())) {
      failure({newSet:true});
    }
    return;
  }
  if (!force && homeDay === dayKey(Date.now()+clockOffset)) return;
  pending = true;
  try {
    const previousDay = homeDay;
    await refresh();
    if (dialog.open && $('.archive-list') && previousDay !== homeDay) await archive();
  } catch(error) {
    if (!dialog.open) failure(error);
  } finally { pending = false; }
}
setInterval(checkDay, 1000);
document.addEventListener('visibilitychange', () => checkDay(true));

function fitKeyboard() {
  if (window.visualViewport) {
    document.documentElement.style.setProperty('--screen-height',window.visualViewport.height+'px');
    document.documentElement.style.setProperty('--screen-top',window.visualViewport.offsetTop+'px');
  }
}
window.visualViewport?.addEventListener('resize',fitKeyboard);
window.visualViewport?.addEventListener('scroll',fitKeyboard);
fitKeyboard();
home();
refresh().then(()=>{
  if (round || dialog.open) return;
  if (needsName()) return account(new URLSearchParams(location.search).has('daily'));
  if (new URLSearchParams(location.search).has('daily')) {
    history.replaceState(null,'','/');
    if (!profile.nickname) account(true);
    else modal('Daily challenge', `<p>${setLabel(profile)} · Five questions about Loomis</p>
      <button class="big gold" data-action="daily">${dailyTitle()}</button>`);
  }
}).catch(failure);
