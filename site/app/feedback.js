import {tiers,scores} from '../lib/scoring.js';

export function escapeText(value) {
  return String(value).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
}

export function feedback({modal,api,dialog}) {
  const find=selector=>dialog.querySelector(selector);
  let busy=false;
  const note='<p class="fine">Please leave out private information. AI screens for obvious trolling. The game owner reviews suggestions before they can go live.</p>';
  const topics=['life','campus','activity','class','trivia'];

  function invite(questions) {
    modal('Can you help?',`
      <div class="beta-intro"><img src="/pelican.png" alt=""><strong>We’re in beta!</strong></div>
      <p>Our answer lists are still growing. If we missed a Loomis answer you know, would you be willing to share it? Even one helps.</p>
      <button class="big gold" id="send-answer">Suggest an answer</button>
      <button class="big" id="check-answers">Check all five answers</button>
      <button class="switch-account set-link" data-action="close">Maybe later</button>`);
    find('#send-answer').onclick=()=>form(questions);
    find('#check-answers').onclick=()=>{
      dialog.close();
      for (const details of document.querySelectorAll('.review details')) details.open=true;
      document.querySelector('.breakdown').scrollIntoView({block:'start'});
    };
  }

  async function homeForm() {
    modal('Can you help?','<p role="status" id="loading-list">Loading questions…</p>');
    const waiting=find('#loading-list');
    try {
      const list=await api(null,'questions');
      if (waiting.isConnected && dialog.open) form(list,null,true);
    } catch(e) { waiting.textContent=e.message; }
  }

  function form(list,id=null,all=false,custom=false) {
    const selected=list.find(q=>q.id===id);
    modal(custom?'Suggest a question':'Suggest an answer',`
      <p>${custom?'What would be fun to ask other Pelicans?':'Know an answer we missed? Thank you for helping us fill in the gaps.'}</p>
      <form class="contribution">
        ${custom ? `
          <label>New question<input name="question" required minlength="5" maxlength="150" placeholder="Name a…"></label>
          <label>Answers <small>3–20, one per line</small><textarea name="answers" rows="4" maxlength="1800" required></textarea></label>`
        : `${all?'<label>Find a question<input id="filter-questions" type="search" placeholder="Search by keyword"></label>':''}
          <label>Question<select name="target" required></select></label>
          <p class="chosen"></p>
          <label>Missing answer<input name="answer" required maxlength="90" autocomplete="off" placeholder="One answer or nickname"></label>`}
        ${note}
        <p class="feedback-error" role="alert"></p>
        <button type="submit" class="big gold">Send suggestion</button>
      </form>
      <button class="switch-account set-link" id="change-form">${custom?'Suggest a missing answer':'Suggest a new question instead'}</button>`);
    const entry=find('.contribution');
    const fields=entry.elements;
    if (!custom) {
      const select=fields.target;
      const describe=()=>{
        const question=list.find(q=>q.id===select.value)?.question || '';
        find('.chosen').textContent=question.length>31 ? question : '';
      };
      function options(filter='') {
        const matches=list.filter(q=>(q.question+' '+(q.category||'')).toLowerCase().includes(filter.toLowerCase().trim()));
        select.replaceChildren(new Option(matches.length?'Choose a question':'No matches',''));
        for (const q of matches) select.add(new Option(q.question,q.id));
        if (!filter && selected) select.value=selected.id;
        else if (matches.length===1) select.value=matches[0].id;
        describe();
      }
      options();
      select.onchange=describe;
      if (all) find('#filter-questions').oninput=e=>options(e.target.value);
    }
    find('#change-form').onclick=()=>form(list,id,all,!custom);
    entry.onsubmit=async event=>{
      event.preventDefault();
      if (busy) return;
      const target=custom?null:fields.target.value;
      const labels=custom?fields.answers.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean):[fields.answer.value.trim()];
      const button=entry.querySelector('button');
      busy=button.disabled=true;
      const error=find('.feedback-error');
      try {
        await api({type:'suggest',questionId:target,question:fields.question?.value,answers:labels.map(label=>({label}))});
        if (!entry.isConnected || !dialog.open) return;
        modal('Thanks, Pelican!',`<div class="welcome-player"><img src="/pelican.png" alt="">Thanks for helping us improve Loomilion. Suggestions go through review before they’re added.</div>
          <button class="big gold" data-action="close">Done</button>
          <button class="switch-account set-link" id="another">Send another suggestion</button>`);
        find('#another').onclick=()=>form(list,target,all,custom);
      } catch(e) {error.textContent=e.message;}
      finally {busy=button.disabled=false;}
    };
  }

  async function inbox() {
    modal('Suggestions','<p id="loading-review">Loading suggestions…</p>');
    const loading=find('#loading-review');
    let data;
    try {data=await api(null,'inbox');} catch(e) {loading.textContent=e.message;return;}
    if (!loading.isConnected || !dialog.open) return;
    const {items,total,removed}=data;
    modal('Suggestions',`
      <p class="fine">${total} awaiting your review · ${removed} removed by Luna</p>
      ${items.length ? '<p class="fine">Tap a suggestion to edit it and assign points. Only you can publish.</p>' : '<p>You’re all caught up.</p>'}
      <div class="queue">${items.map((row,i)=>`<button data-review="${i}"><small>${row.questionId?'Answer':'New question'} · ${row.state==='pending'?'Awaiting Luna':'Ready for review'}</small>
        <strong>${escapeText(row.question)}</strong><span>${escapeText(row.answers.map(a=>a.label).join(' · '))}</span></button>`).join('')}</div>
      ${total>items.length?'<p class="fine">Showing the oldest 40. More will appear as you review.</p>':''}
      <button class="big" data-action="account">My account</button>`);
    for (const button of dialog.querySelectorAll('[data-review]')) button.onclick=()=>edit(items[Number(button.dataset.review)]);
  }

  function edit(row) {
    const custom=!row.questionId;
    modal('Review suggestion',`
      <form class="contribution">
        ${custom ? `<label>Question<textarea name="question" rows="2" maxlength="150" required>${escapeText(row.question)}</textarea></label>
          <label>Topic<select name="slot">${topics.map(s=>`<option ${s===row.slot?'selected':''}>${s}</option>`).join('')}</select></label>`
          : `<p><b>${escapeText(row.question)}</b></p>`}
        <p>Answer and rarity</p>
        ${row.answers.map(a=>`<div class="review-choice"><input aria-label="Answer" value="${escapeText(a.label)}" maxlength="90" ${custom?'':'required'}>
          <select aria-label="Rarity">${tiers.slice(1).map((name,i)=>`<option value="${scores[i+1]}" ${scores[i+1]===a.points?'selected':''}>${scores[i+1]} · ${name}</option>`).join('')}</select></div>`).join('')}
        ${custom ? '<p class="fine">Clear an answer to omit it. Keep at least three.</p>' : ''}
        <p class="feedback-error" role="alert"></p>
        <button class="big gold" type="submit">Approve & publish</button>
        <button class="big" type="button" id="decline">Decline</button>
      </form><button class="switch-account set-link" id="return-queue">Back to suggestions</button>`);
    const entry=find('form');
    const error=find('.feedback-error');
    const decide=async type=>{
      if (busy) return;
      busy=true;
      const answers=[...entry.querySelectorAll('.review-choice')].map(div=>({
        label:div.querySelector('input').value.trim(),points:Number(div.querySelector('select').value)
      })).filter(a=>a.label);
      try {
        await api({type,id:row.id,answers,slot:entry.elements.slot?.value,question:entry.elements.question?.value});
        if (dialog.open && entry.isConnected) await inbox();
      } catch(e) {error.textContent=e.message;}
      finally {busy=false;}
    };
    entry.onsubmit=e=>{e.preventDefault();decide('publish');};
    find('#decline').onclick=e=>{
      if (e.target.dataset.confirm) return decide('decline');
      e.target.dataset.confirm='yes';
      e.target.textContent='Confirm decline';
    };
    find('#return-queue').onclick=inbox;
  }
  return {invite,homeForm,form,inbox};
}
