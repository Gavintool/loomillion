import {escapeText as esc} from './feedback.js';
import {scores,tiers} from '../lib/scoring.js';

const topics={campus:'Campus',life:'Student life',class:'Academics',activity:'Activities',trivia:'Trivia'};
const tabs={tomorrow:'Tomorrow',today:'Today',bank:'Question bank',terra:'Terra',manage:'Manage'};
const date=new Intl.DateTimeFormat('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'});
const options=(entries,selected)=>entries.map(([key,label])=>
  `<option value="${esc(key)}" ${key===selected?'selected':''}>${esc(label)}</option>`).join('');
const scoreSelect=(points=30)=>`<select name="points" aria-label="Rarity">${options(
  scores.slice(1).map((n,i)=>[n,tiers[i+1]+' · '+n]),points)}</select>`;
const row=(points)=>`<div class="create-row"><input aria-label="Choice" name="choice" maxlength="90" required>${scoreSelect(points)}</div>`;

export async function ownerDashboard({main,api,modal,dialog,icon,profile,failure}) {
  let data,tab='tomorrow',selected,query='',topic='',saving=false;
  main.className='owner-page';
  main.innerHTML=`<div class="owner-bar"><div>
    <img src="/pelican.png" alt=""><h1>Owner dashboard</h1>
    <button data-action="exitDashboard">${icon('home')}Back to game</button>
  </div></div>
  <div class="owner-body">
    <nav aria-label="Dashboard">${Object.entries(tabs).map(([key,title])=>`<button data-tab="${key}">${title}</button>`).join('')}</nav>
    <div class="owner-status" role="status">Loading the question bank…</div>
    <div class="owner-content"></div>
  </div>`;
  const root=main.querySelector('.owner-body');
  const status=root.querySelector('.owner-status');
  const content=root.querySelector('.owner-content');
  const question=id=>data.catalog.find(q=>q.id===id);
  const current=()=>question(selected);

  async function reload(message='') {
    try {
      data=await api({type:'ownerDashboard'});
      if (!root.isConnected) return;
      status.textContent=message;
      render();
    } catch(e) {
      if (!root.isConnected) return;
      if (e.loginRequired) return failure(e);
      status.textContent=(message ? message+' ' : '')+e.message;
      content.innerHTML='<button data-action="dashboard">Reload dashboard</button>';
    }
  }

  function render() {
    for(const button of root.querySelectorAll('[data-tab]'))
      button.setAttribute('aria-pressed',String(button.dataset.tab===tab));
    if (tab==='manage') return manage();
    if (tab==='terra') return terra();
    const bank=tab==='bank';
    const daily=data[tab];
    content.innerHTML=`<div class="owner-title">
      <div><h2>${bank?'Question bank':date.format(Date.parse(daily.day))}</h2>
      <p>${bank?`${data.catalog.length} questions across five topics`:tab==='tomorrow'?'Scheduled for midnight Eastern. Swap a question within its topic.':'Live until midnight Eastern.'}</p></div>
      <button class="primary" data-do="create">+ New question</button>
      </div>
      ${bank?`<div class="owner-search"><input type="search" aria-label="Find a question or choice" placeholder="Search questions, choices or aliases" value="${esc(query)}">
        <select aria-label="Filter by topic">${options([['','All topics'],...Object.entries(topics)],topic)}</select></div>`:''}
      <div class="owner-columns"><div class="owner-list"></div><section class="owner-detail" aria-label="Question details"></section></div>`;
    if (bank) {
      content.querySelector('input').oninput=e=>{query=e.target.value; list();};
      content.querySelector('select').onchange=e=>{topic=e.target.value; list();};
    }
    list();
  }

  function list() {
    const all=tab==='bank';
    const needle=query.trim().toLowerCase();
    const entries=all ? data.catalog.filter(q=>(!topic||topic===q.slot) && (!needle ||
      [q.question,...q.answers.flatMap(a=>[a.label,...a.aliases])].some(s=>s.toLowerCase().includes(needle))))
      : data[tab].ids.map(question);
    if (!entries.some(q=>q.id===selected)) selected=entries[0]?.id;
    const box=content.querySelector('.owner-list');
    box.innerHTML=entries.map((q,i)=>`<button data-id="${esc(q.id)}" aria-pressed="${q.id===selected}">
      <span>${all?'':(i+1)+' · '}${topics[q.slot]}${q.paused?' · Paused':''}<small>${q.answers.length} choices</small></span>${esc(q.question)}</button>`).join('') ||
      '<p>No matches. Try another term or topic.</p>';
    box.classList.toggle('long-list',all);
    if (all) box.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    details();
  }

  function details() {
    const q=current(), box=content.querySelector('.owner-detail');
    box.hidden=!q;
    if (!q) return;
    box.innerHTML=`<div class="owner-kicker"><span>${topics[q.slot]}${q.paused?' · Paused':''}</span>
      <button data-do="prompt">Edit question</button>
      ${tab==='tomorrow'?'<button data-do="swap">Swap question</button>':''}</div>
      <h3>${esc(q.question)}</h3>
      <div class="choices-head"><strong>${q.answers.length} accepted choices</strong>
      <button data-do="add" class="primary">+ Add choice</button></div>
      <div class="owner-answers">${q.answers.map((a,i)=>`<button data-edit="${i}" aria-label="Edit ${esc(a.label)}">
        <span>${esc(a.label)}${a.aliases.length?`<small>${esc(a.aliases.join(' · '))}</small>`:''}</span>
        <span class="tier t${scores.indexOf(a.points)}">${a.points} pts</span><b>Edit</b></button>`).join('')}</div>`;
  }

  function terra() {
    content.innerHTML=`<h2>Terra research</h2><p>Verified additions publish automatically at the end of the 4 p.m. Eastern run.</p>
      <section class="owner-history">${data.terra.map(item=>`<article>
      <small>${new Date(item.published).toLocaleDateString('en-US',{timeZone:'America/New_York'})} · <a target="_blank" rel="noopener noreferrer" href="${esc(item.source)}">School source</a></small>
      <h3>${esc(item.question)}</h3><p>${esc(item.answers.map(a=>a.label).join(' · '))}</p>
      <button data-open="${esc(item.questionId)}">Manage choices</button></article>`).join('') ||
      '<article>No Terra publications yet. Earlier drafts are in Review suggestions.</article>'}</section>`;
  }

  function manage() {
    content.innerHTML=`<h2>Manage the game</h2><div class="owner-manage">
      <section><h3>Community</h3><button data-action="inbox">Review suggestions</button>
      <button data-action="bugs">Bug reports</button><button data-action="usernames">Review usernames</button>
      <button data-action="board">Daily leaderboard</button><button data-action="archive">Daily archive</button></section>
      <section><h3>Today’s round</h3><p>Clear only your own progress and score.</p>
      <button data-action="confirmReset" ${profile.phase?'':'disabled'}>Reset my daily round</button>
      <p>Give everyone five new questions. This permanently clears today’s scores and progress for all players.</p>
      <button class="danger" data-action="confirmReplace">Replace daily questions</button></section>
      </div>`;
  }

  function editForm(title,fields,submit,action,message) {
    modal(title,`<form class="owner-form">${fields}
      <p role="alert"></p><button class="big gold" type="submit">${submit}</button></form>`);
    const form=dialog.querySelector('form');
    form.onsubmit=async e=>{
      e.preventDefault();
      if (saving) return;
      saving=true;
      const submitter=form.querySelector('[type=submit]');
      submitter.disabled=true;
      try {
        const input=action(form);
        const result=await api(input);
        if (!root.isConnected) return;
        if (form.isConnected) dialog.close();
        if (input.type==='schedule') selected=input.ids[data.tomorrow.ids.indexOf(selected)];
        if (input.type==='createQuestion') {tab='bank'; query=topic=''; selected=result.id;}
        await reload(message);
      } catch(error) {
        if (!root.isConnected) return;
        if (error.loginRequired) return failure(error);
        form.querySelector('[role=alert]').textContent=error.message;
      } finally {saving=false; submitter.disabled=false;}
    };
    return form;
  }

  function choice(original) {
    const q=current();
    const form=editForm(original?'Edit choice':'Add choice',`
      <p>${esc(q.question)}</p>
      <label>Choice<input name="label" required maxlength="90" value="${esc(original?.label||'')}"></label>
      <label>Rarity and points${scoreSelect(original?.points)}</label>
      <label>Other accepted names, one per line<textarea rows="3" name="aliases">${esc(original?.aliases.join('\n')||'')}</textarea></label>
      <p class="fine">Changes apply to this question in every mode. Completed scores stay the same.</p>
      ${original&&q.answers.length>3?'<button class="set-link danger" type="button" data-remove>Remove choice</button>':''}`,
      original?'Save changes':'Add choice',form=>({
        type:'saveChoice',questionId:q.id,original,label:form.elements.label.value.trim(),
        points:Number(form.elements.points.value),aliases:form.elements.aliases.value.split('\n').map(s=>s.trim()).filter(Boolean)
      }),original?'Choice updated.':'Choice added.');
    const remove=form.querySelector('[data-remove]');
    if (remove) remove.onclick=()=>editForm('Remove choice?',`<p>Remove <b>${esc(original.label)}</b> and its aliases from “${esc(q.question)}” in all modes?</p>`,
      'Remove choice',()=>({type:'saveChoice',questionId:q.id,original,remove:true}),'Choice removed.');
    form.elements.label.focus();
  }

  function editQuestion() {
    const q=current();
    editForm('Edit question',`<label>Question<textarea name="question" rows="3" required minlength="5" maxlength="150">${esc(q.question)}</textarea></label>
      <label>Availability<select name="availability">${options([['active','Active'],['paused','Paused']],q.paused?'paused':'active')}</select></label>
      <p class="fine">Wording changes apply everywhere, including replays. Pausing keeps this question out of new draws. To remove it from tomorrow’s saved lineup, use Swap question.</p>`,
      'Save question',form=>({type:'saveQuestion',questionId:q.id,question:form.elements.question.value,
        revision:q.revision??0,paused:form.elements.availability.value==='paused'}),'Question updated.');
  }

  function swap() {
    const q=current(),{day,ids}=data.tomorrow;
    const eligible=data.catalog.filter(item=>item.slot===q.slot && !item.paused && !ids.includes(item.id) && (!item.availableAfter||item.availableAfter<day));
    editForm('Swap question',`<p>${esc(q.question)}</p>
      <label>Replacement · ${topics[q.slot]}<select name="replacement" required>
      <option value="">Select a question</option>${options(eligible.map(item=>[item.id,item.question]))}</select></label>
      <p class="fine">Only tomorrow’s lineup will change.</p>`,'Save lineup',form=>({
        type:'schedule',day,expectedIds:ids,ids:ids.map(id=>id===q.id?form.elements.replacement.value:id)
      }),'Tomorrow’s lineup saved.');
  }

  function create() {
    const form=editForm('New question',`<label>Question<textarea name="question" rows="2" required minlength="5" maxlength="150"></textarea></label>
      <label>Topic<select name="slot">${options(Object.entries(topics),current()?.slot)}</select></label>
      <p>Choices and rarity</p><div class="create-rows">${[10,30,60].map(row).join('')}</div>
      <button type="button" class="set-link">+ Another choice</button>
      <p class="fine">Publish to Unlimited now. Eligible for Daily starting tomorrow.</p>`,
      'Publish question',form=>({type:'createQuestion',question:form.elements.question.value,slot:form.elements.slot.value,
        answers:[...form.querySelectorAll('.create-row')].map(el=>({label:el.querySelector('input').value,points:Number(el.querySelector('select').value)})).filter(a=>a.label.trim())
      }),'Question published.');
    const more=form.querySelector('[type=button]');
    more.onclick=()=>{
      const rows=form.querySelector('.create-rows');
      rows.insertAdjacentHTML('beforeend',row(30));
      rows.lastElementChild.querySelector('input').required=false;
      rows.lastElementChild.querySelector('input').focus();
      more.disabled=rows.children.length>=20;
    };
  }

  root.onclick=event=>{
    const button=event.target.closest('button');
    if (!button||!data||saving) return;
    const b=button.dataset;
    if (!button.hasAttribute('data-action')) status.textContent='';
    if (b.tab) {tab=b.tab; selected=null; render();}
    if (b.open) {tab='bank'; selected=b.open; query=topic=''; render();}
    if (b.id) {
      selected=b.id;
      for (const option of content.querySelectorAll('[data-id]')) option.setAttribute('aria-pressed',String(option===button));
      details();
      if (matchMedia('(max-width: 760px)').matches) content.querySelector('.owner-detail').scrollIntoView({block:'start'});
    }
    if (b.edit!=null) choice(current().answers[Number(b.edit)]);
    if (b.do==='add') choice();
    if (b.do==='prompt') editQuestion();
    if (b.do==='swap') swap();
    if (b.do==='create') create();
  };
  await reload();
}
